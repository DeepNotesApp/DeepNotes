// What is typed while the server cannot be reached survives a reload, is kept
// encrypted meanwhile, and reaches the server afterwards.
const { createNote, expectNotes, logIn, register, run } = require('./lib');

const account = {
  email: `offline-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};
const online = 'Written online ' + Date.now();
const offline = 'Written offline ' + Date.now();

/** The bytes of everything kept for later, as text */
const kept = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const opening = indexedDB.open('deepnotes-pending-edits');

        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const reading = opening.result
            .transaction('edits')
            .objectStore('edits')
            .getAll();

          reading.onsuccess = () => {
            opening.result.close();
            resolve(
              reading.result.map((edit) => new TextDecoder().decode(edit.data)),
            );
          };
        };
      }),
  );

async function until(page, what, condition) {
  const deadline = Date.now() + 30000;

  while (!(await condition())) {
    if (Date.now() > deadline) {
      throw new Error(`Timed out waiting until ${what}`);
    }

    await page.waitForTimeout(200);
  }
}

run('offline', async ({ openPage, check }) => {
  let reachable = true;
  const sockets = [];

  // A page's socket that opens and then carries nothing, like a lost network
  const page = await openPage((context) =>
    context.routeWebSocket(/\/page:/, (socket) => {
      if (reachable) {
        socket.connectToServer();
        sockets.push(socket);
      }
    }),
  );
  // Leaving with unsent changes asks first
  page.on('dialog', (dialog) => dialog.accept());

  await check('write a note while connected', async () => {
    await register(page, account);
    await logIn(page, account);
    await page
      .locator('.display-world')
      .first()
      .waitFor({ state: 'attached', timeout: 60000 });
    await page.waitForTimeout(5000);
    await createNote(page, 700, 450, online);
  });

  await check('write another without a connection', async () => {
    reachable = false;
    await Promise.all(sockets.splice(0).map((socket) => socket.close()));
    await page.waitForTimeout(3000);

    await page.mouse.dblclick(700, 250);
    await page.waitForTimeout(800);
    await page.keyboard.type(offline, { delay: 20 });
    await page
      .locator('.save-status')
      .filter({ hasText: /Offline|Saving/ })
      .waitFor({ timeout: 30000 });
    // All of it: the last keystrokes are stored a moment after they are typed,
    // and a reload before that would lose them. So until what is kept rests.
    await until(page, 'the change is kept', async () => {
      const before = await kept(page);
      await page.waitForTimeout(1000);

      return (
        before.length > 0 &&
        JSON.stringify(await kept(page)) === JSON.stringify(before)
      );
    });
  });

  await check('what is kept cannot be read', async () => {
    if ((await kept(page)).some((text) => text.includes('Written offline'))) {
      throw new Error('A change was kept in the clear');
    }
  });

  await check('it is there after a reload, and gets sent', async () => {
    reachable = true;
    await page.reload({ waitUntil: 'networkidle' });
    await expectNotes(page, [online, offline]);
    await until(page, 'the server has it', async () => {
      return (await kept(page)).length === 0;
    });
  });

  await check('another browser reads both', async () => {
    const other = await openPage();
    await logIn(other, account);
    await expectNotes(other, [online, offline]);
  });
});
