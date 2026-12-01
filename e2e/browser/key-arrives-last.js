// The first load of a page must work even when the page's key is the last value
// to arrive from the realtime server.
const { expectNotes, logIn, readState, run } = require('./lib');

const KEY_FIELD = 'encrypted-symmetric-keyring';
const DATA_NOTIFICATION = 1;

function reader(buffer) {
  let position = 0;
  const uint = () => {
    let value = 0;
    let factor = 1;
    for (;;) {
      const byte = buffer[position++];
      value += (byte & 0x7f) * factor;
      if (byte < 0x80) return value;
      factor *= 128;
    }
  };
  const bytes = () => {
    const length = uint();
    position += length;
    return buffer.subarray(position - length, position);
  };
  return { uint, bytes, position: () => position };
}

function writeUint(value) {
  const out = [];
  while (value > 0x7f) {
    out.push(0x80 | value % 128);
    value = Math.floor(value / 128);
  }
  out.push(value);
  return Buffer.from(out);
}

const notification = (entries) =>
  Buffer.concat([
    writeUint(DATA_NOTIFICATION),
    writeUint(entries.length),
    ...entries.map((entry) => entry.raw),
  ]);

/** Holds back every page key, and delivers it alone a bit later */
async function delayPageKeys(context, delayed) {
  await context.routeWebSocket(/localhost:3001/, (socket) => {
    const server = socket.connectToServer();

    server.onMessage((message) => {
      const buffer = Buffer.from(message);
      const read = reader(buffer);

      if (read.uint() !== DATA_NOTIFICATION) return socket.send(message);

      const entries = [];
      for (let count = read.uint(); count > 0; count--) {
        const start = read.position();
        const [prefix, , field] = [
          read.bytes(),
          read.bytes(),
          read.bytes(),
        ].map(String);
        read.bytes();
        entries.push({
          isPageKey: prefix === 'page' && field === KEY_FIELD,
          raw: buffer.subarray(start, read.position()),
        });
      }

      const keys = entries.filter((entry) => entry.isPageKey);
      if (keys.length === 0) return socket.send(message);

      const others = entries.filter((entry) => !entry.isPageKey);
      if (others.length > 0) socket.send(notification(others));

      delayed.push(keys.length);
      setTimeout(() => socket.send(notification(keys)), 3000);
    });
  });
}

run('key-arrives-last', async ({ openPage, check }) => {
  const state = readState();
  const delayed = [];
  const page = await openPage((context) => delayPageKeys(context, delayed));

  await check('a page loads when its key arrives last', async () => {
    await logIn(page, state.account);
    await expectNotes(page, state.notes);
    if (delayed.length === 0) throw new Error('no page key was delayed');
  });
});
