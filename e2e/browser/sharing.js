// A group shared between two accounts: invitation, live editing, roles and
// removal; then a page moved into a password protected group.
//   node sharing.js register   makes the accounts (run.sh then upgrades them:
//                              sharing is a paid feature)
//   node sharing.js            the rest
const fs = require('fs');
const {
  BASE,
  createNote,
  expectNotes,
  logIn,
  register,
  run,
  waitUntilSaved,
} = require('./lib');

const FILE = '/output/sharing.json';
const password = 'Vq7#mZt!pL2&xRw9-correct-horse';
const groupPassword = 'Gr7#pQz!mN2&vLw5-battery-staple';

if (process.argv[2] === 'register') {
  const owner = { email: `owner-${Date.now()}@example.com`, password };
  const guest = { email: `guest-${Date.now()}@example.com`, password };

  run('sharing-register', async ({ openPage, check }) => {
    for (const account of [owner, guest]) {
      await check(`register ${account.email}`, async () => {
        const page = await openPage();
        await register(page, account);
        await page.context().close();
      });
    }

    fs.writeFileSync(FILE, JSON.stringify({ owner, guest }, null, 2));
  });
} else {
  main();
}

function main() {
  const { owner, guest } = JSON.parse(fs.readFileSync(FILE, 'utf8'));

  const shared = 'Shared by the owner ' + Date.now();
  const reply = 'Answered by the guest ' + Date.now();
  const later = 'Written after the guest left ' + Date.now();
  const moved = 'Moved to the locked group ' + Date.now();

  const world = (page) => page.locator('.display-world');
  const dialog = (page) => page.locator('.q-dialog').last();
  const button = (page, name) =>
    page.getByRole('button', { name, exact: true }).first();

  async function choose(page, option) {
    await dialog(page).locator('.q-select').first().click();
    // By its name alone: the roles' descriptions mention each other
    await page
      .locator('.q-menu .q-item')
      .filter({ has: page.getByText(option, { exact: true }) })
      .click();
  }

  async function ready(page) {
    await world(page).waitFor({ state: 'attached', timeout: 60000 });
    await page.waitForTimeout(3000);
  }

  async function properties(page, action) {
    // With nothing selected, the sidebar shows the page's own properties
    await page.mouse.click(1000, 750);
    await page.waitForTimeout(500);

    if (!(await button(page, action).isVisible())) {
      await button(page, 'Properties').click();
    }

    await button(page, action).click();
  }

  /** From the note saying `text`: a new page, linked from it, and opened. */
  async function newPageFrom(page, text, fill) {
    const parent = page.url();

    await world(page).getByText(text).first().click();
    await page.waitForTimeout(500);
    await page.keyboard.press('Control+KeyK');
    await button(page, 'New page').click();
    await fill();
    await dialog(page).getByRole('button', { name: 'Ok' }).click();
    await page.waitForURL((url) => url.href !== parent, { timeout: 60000 });
    await ready(page);
  }

  // TEMPORARY: which realtime subscription is never answered
  const { unpack } = require('msgpackr');
  const asked = new Map();
  const answered = new Set();
  const trace = (socket) => {
    if (!socket.url().startsWith('ws://localhost:3001')) return;
    const reader = (bytes) => {
      let at = 0;
      const uint = () => {
        let value = 0;
        let factor = 1;
        for (;;) {
          const byte = bytes[at++];
          value += (byte & 127) * factor;
          factor *= 128;
          if (byte < 128) return value;
        }
      };
      const array = () => {
        const length = uint();
        return bytes.subarray(at, (at += length));
      };
      return { uint, array, text: () => Buffer.from(array()).toString() };
    };
    socket.on('framesent', ({ payload }) => {
      const read = reader(Buffer.from(payload));
      read.uint();
      read.uint();
      for (let left = read.uint(); left > 0; left--) {
        const type = read.uint();
        const [prefix, suffix, field] = unpack(read.array());
        if (type === 2) asked.set(`${prefix}:${suffix}>${field}`, Date.now());
        if (type === 3) asked.delete(`${prefix}:${suffix}>${field}`);
      }
    });
    socket.on('framereceived', ({ payload }) => {
      const read = reader(Buffer.from(payload));
      if (read.uint() !== 1) return;
      for (let left = read.uint(); left > 0; left--) {
        answered.add(`${read.text()}:${read.text()}>${read.text()}`);
        read.array();
      }
    });
  };

  run('sharing', async ({ openPage, check }) => {
    const first = await openPage((context) =>
      context.on('page', (page) => page.on('websocket', trace)),
    );
    process.on('beforeExit', () => {});
    const report = () =>
      console.log(
        'UNANSWERED',
        JSON.stringify([...asked.keys()].filter((key) => !answered.has(key))),
      );
    const second = await openPage();
    let groupPage;
    let guestsMainPage;

    await check('the owner makes a group with a page', async () => {
      await logIn(first, owner);
      await ready(first);
      await createNote(first, 700, 450, 'Way in');

      await newPageFrom(first, 'Way in', async () => {
        await dialog(first).getByLabel('Page title').fill('Shared page');
        await choose(first, '(New group)');
        await dialog(first).getByLabel('Group name').fill('Team');
        await dialog(first)
          .getByLabel('Your display name in this group')
          .fill('Olga');
      });

      await createNote(first, 700, 450, shared);
      groupPage = first.url();
    });

    await check('the owner invites the guest', async () => {
      await properties(first, 'Group settings');
      await first.waitForTimeout(8000);
      report();
      await dialog(first).getByText('Join invitations').click();
      await button(first, 'Invite new member').click();
      await dialog(first).getByLabel('User ID or Email').fill(guest.email);
      await dialog(first).getByLabel('Display name').fill('Gus');
      await choose(first, 'Member');
      await dialog(first).getByRole('button', { name: 'Ok' }).click();
      await first.waitForTimeout(4000);
      await button(first, 'Close').click();
    });

    await check('the guest accepts and reads the page', async () => {
      await logIn(second, guest);
      guestsMainPage = second.url();
      await second.goto(groupPage, { waitUntil: 'networkidle' });
      await button(second, 'Accept invitation').click();
      await dialog(second).getByRole('button', { name: 'Ok' }).click();
      await expectNotes(second, [shared]);
      await ready(second);
    });

    await check('each sees what the other writes', async () => {
      await createNote(second, 700, 250, reply);
      await expectNotes(first, [shared, reply]);
    });

    const members = async () => {
      await properties(first, 'Group settings');
      await dialog(first).getByText('Members', { exact: true }).click();
      await dialog(first).locator('.q-item').filter({ hasText: 'Gus' }).click();
    };

    await check('a guest made a viewer can no longer write', async () => {
      await members();
      await button(first, 'Change role').click();
      await choose(first, 'Viewer');
      await dialog(first).getByRole('button', { name: 'Ok' }).click();
      await first.waitForTimeout(3000);
      await button(first, 'Close').click();

      // The rooms look at permissions again every few seconds
      await second.waitForTimeout(8000);

      const notes = () => world(second).locator('.note-frame').count();
      const before = await notes();
      await second.mouse.dblclick(700, 650);
      await second.waitForTimeout(2000);

      if ((await notes()) !== before) {
        throw new Error('A viewer made a note');
      }
    });

    await check('a removed guest can no longer read the page', async () => {
      await members();
      await button(first, 'Remove').click();
      await button(first, 'Yes').click();
      // The group's keys are replaced as part of it
      await first.waitForTimeout(10000);
      await button(first, 'Close').click();

      await createNote(first, 450, 650, later);

      await second.goto(guestsMainPage, { waitUntil: 'networkidle' });
      await second.goto(groupPage, { waitUntil: 'networkidle' });
      await second
        .getByText('You do not have permission to access this page.')
        .waitFor({ timeout: 60000 });

      if ((await second.getByText(later).count()) !== 0) {
        throw new Error('What was written afterwards reached the guest');
      }
    });

    await check('the owner reads all of it under the new keys', async () => {
      await first.reload({ waitUntil: 'networkidle' });
      await expectNotes(first, [shared, reply, later]);
      await ready(first);
    });

    await check('a page moves into a password protected group', async () => {
      await newPageFrom(first, shared, async () => {
        await dialog(first).getByLabel('Page title').fill('To be moved');
      });
      await createNote(first, 700, 450, moved);

      const sent = first.saves.sent;
      await properties(first, 'Move page');
      await choose(first, '(New group)');
      await dialog(first).getByLabel('Group name').fill('Locked');
      await dialog(first).getByLabel('Password protected').click();
      await dialog(first).getByLabel('Group password').fill(groupPassword);
      await dialog(first)
        .getByLabel('Your display name in this group')
        .fill('Olga');
      await dialog(first).getByRole('button', { name: 'Ok' }).click();
      await first
        .getByText('Page moved successfully.')
        .waitFor({ timeout: 60000 });
      await waitUntilSaved(first, sent).catch(() => {});
    });

    await check('the moved page asks for the password', async () => {
      await first.reload({ waitUntil: 'networkidle' });
      await first.getByPlaceholder('Password').fill(groupPassword);
      await button(first, 'Enter').click();
      await expectNotes(first, [moved]);
    });
  });
}
