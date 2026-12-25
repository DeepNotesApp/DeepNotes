// A group shared between two accounts: invitation, live editing, roles and
// removal; then a page moved into a password protected group.
//   node sharing.js register   makes the accounts (run.sh then upgrades them:
//                              sharing is a paid feature)
//   node sharing.js            the rest, with a third account left on the free plan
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
  const reader = { email: `reader-${Date.now()}@example.com`, password };

  run('sharing-register', async ({ openPage, check }) => {
    for (const account of [owner, guest, reader]) {
      await check(`register ${account.email}`, async () => {
        const page = await openPage();
        await register(page, account);
        await page.context().close();
      });
    }

    // run.sh upgrades every "email" of the file, so not this one
    const saved = { owner, guest, freeEmail: reader.email };
    fs.writeFileSync(FILE, JSON.stringify(saved, null, 2));
  });
} else {
  main();
}

function main() {
  const { owner, guest, freeEmail } = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const reader = { email: freeEmail, password };

  const shared = 'Shared by the owner ' + Date.now();
  const reply = 'Answered by the guest ' + Date.now();
  const later = 'Written after the guest left ' + Date.now();
  const moved = 'Moved to the locked group ' + Date.now();

  const world = (page) => page.locator('.display-world');
  const dialog = (page) => page.getByRole('dialog').last();
  const button = (page, name) =>
    page.getByRole('button', { name, exact: true }).first();

  /** Presses a button of the dialog on top. */
  const answer = (page, name) =>
    dialog(page).getByRole('button', { name, exact: true });

  // Gone, not only asked to go: a dialog that is closing still takes the clicks
  async function closeDialog(page) {
    await button(page, 'Close').click();
    await page.getByRole('dialog').first().waitFor({ state: 'detached' });
  }

  async function choose(page, option) {
    await dialog(page).getByRole('combobox').first().click();
    // By its name alone: the roles' descriptions mention each other
    await page
      .getByRole('option')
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
    await answer(page, 'Create page').click();
    await page.waitForURL((url) => url.href !== parent, { timeout: 60000 });
    await ready(page);
  }

  run('sharing', async ({ openPage, check }) => {
    const first = await openPage();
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

    const invite = async (email, name) => {
      await properties(first, 'Group settings');
      await dialog(first).getByText('Join invitations').click();
      await button(first, 'Invite member').click();
      await dialog(first).getByLabel('User ID or Email').fill(email);
      await dialog(first).getByLabel('Display name').fill(name);
      await choose(first, 'Member');
      await answer(first, 'Send invitation').click();
      await first.waitForTimeout(4000);
      await closeDialog(first);
    };

    const accept = async (page, name) => {
      await page.goto(groupPage, { waitUntil: 'networkidle' });
      await button(page, 'Accept invitation').click();
      await dialog(page)
        .getByLabel('Your display name in this group')
        .fill(name);
      await answer(page, 'Accept').click();
    };

    await check('the owner invites the guest', () =>
      invite(guest.email, 'Gus'),
    );

    await check('the guest accepts and reads the page', async () => {
      await logIn(second, guest);
      guestsMainPage = second.url();
      await accept(second, 'Gus');
      await expectNotes(second, [shared]);
      await ready(second);
    });

    await check('each sees what the other writes', async () => {
      await createNote(second, 700, 250, reply);
      await expectNotes(first, [shared, reply]);
    });

    await check('someone on the free plan joins and only reads', async () => {
      const third = await openPage();

      await invite(reader.email, 'Rita');
      await logIn(third, reader);
      await accept(third, 'Rita');
      await expectNotes(third, [shared, reply]);
      await ready(third);
      await third.getByText('editing needs Pro').waitFor({ timeout: 60000 });

      const notes = () => world(third).locator('.note-frame').count();
      const before = await notes();
      await third.mouse.dblclick(700, 650);
      await third.waitForTimeout(2000);

      if ((await notes()) !== before) {
        throw new Error('Someone on the free plan made a note');
      }

      // And leaves without paying
      await button(third, 'Groups and invitations').click();
      await dialog(third).getByText('Groups', { exact: true }).click();
      await dialog(third).getByText('Team', { exact: true }).click();
      await button(third, 'Leave').click();
      await answer(third, 'Leave').click();
      await third.getByText('You left the group').first().waitFor();
      await third.goto(groupPage, { waitUntil: 'networkidle' });
      await third
        .getByText('You do not have permission to access this page')
        .waitFor({ timeout: 60000 });
      await third.context().close();
    });

    const members = async () => {
      await properties(first, 'Group settings');
      await dialog(first).getByText('Members', { exact: true }).click();
      await dialog(first).getByText('Gus').first().click();
    };

    await check('a guest made a viewer can no longer write', async () => {
      await members();
      await button(first, 'Change role').click();
      await choose(first, 'Viewer');
      await answer(first, 'Change role').click();
      await first.waitForTimeout(3000);
      await closeDialog(first);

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
      await answer(first, 'Remove').click();
      // The group's keys are replaced as part of it
      await first.waitForTimeout(10000);
      await closeDialog(first);

      await createNote(first, 450, 650, later);

      await second.goto(guestsMainPage, { waitUntil: 'networkidle' });
      await second.goto(groupPage, { waitUntil: 'networkidle' });
      await second
        .getByText('You do not have permission to access this page')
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
      await answer(first, 'Move page').click();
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
