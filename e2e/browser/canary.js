// The daily check of the live site, as a person would use it: sign in, write a note, reload, then
// read the note from a second, fresh browser (a real pull and decrypt), and delete it.
//
//   CANARY_EMAIL=... CANARY_PASSWORD=... E2E_BASE=https://deepnotes.app \
//   E2E_OUTPUT_DIR=/some/dir node e2e/browser/canary.js
//
// - It signs in; it never signs up. A live sign-up needs the bot check (Turnstile) and a mailbox for
//   the verification link, and getting around either on production would be a hole. Registration
//   is exercised on every build by basic.js.
// - The identity is a dedicated account, flagged `is_canary` (manager command `mark-canary`), so
//   no count includes it. Never use a real person's account: the check writes and deletes notes.
// - It only ever deletes the notes it wrote (their text starts with "canary-"), also the ones a
//   failed earlier run left behind.
// - It touches nothing else: no settings, no billing, no other pages.
// - Exit codes: 0 all steps passed; 1 a step failed (the workflow tells the monitor); 2 it was
//   misconfigured and did nothing (the workflow does not tell the monitor, which then stays quiet
//   instead of reporting an outage that is not one).
const email = process.env.CANARY_EMAIL;
const password = process.env.CANARY_PASSWORD;
const BASE = process.env.E2E_BASE ?? 'http://localhost:3003';

// Decided before anything is loaded, so a misconfiguration is exit 2 and never a crash (exit 1)
if (!email || !password) {
  console.error(
    'CANARY_EMAIL and CANARY_PASSWORD are not set: nothing was checked.',
  );
  process.exit(2);
}

// The password goes to whatever BASE is: only ever our own sites
const host = new URL(BASE).hostname;

if (
  host !== 'deepnotes.app' &&
  !host.endsWith('.deepnotes.app') &&
  host !== 'localhost'
) {
  console.error(
    `E2E_BASE is ${BASE}, which is not a DeepNotes site: nothing was checked.`,
  );
  process.exit(2);
}

const {
  createNote,
  expectNotes,
  logIn,
  run,
  waitUntilSaved,
} = require('./lib');

const PREFIX = 'canary-';
const note = `${PREFIX}${new Date()
  .toISOString()
  .slice(0, 16)
  .replace(/[-:T]/g, '')}-${Math.random().toString(36).slice(2, 8)}`;

const world = (page) => page.locator('.display-world');

/** Deletes the notes this check wrote before, if any are left. At most 5 per run. */
async function deleteLeftovers(page) {
  for (let i = 0; i < 5; i++) {
    const leftover = world(page)
      .getByText(new RegExp(`^${PREFIX}`))
      .first();

    if ((await leftover.count()) === 0) {
      return;
    }

    await leftover.click();
    await page.waitForTimeout(400);

    const sentBefore = page.saves.sent;

    await page.keyboard.press('Delete');
    await waitUntilSaved(page, sentBefore);
  }
}

async function openMainPage(page) {
  await logIn(page, { email, password });
  await world(page).first().waitFor({ state: 'attached', timeout: 60000 });
  // The page's own connection and the first pull
  await page.waitForTimeout(5000);
}

run('canary', async ({ openPage, check }) => {
  const first = await openPage();

  await check('the public pages answer', async () => {
    await first.goto(BASE + '/', { waitUntil: 'networkidle' });
    await first
      .getByRole('link', { name: /get started|start for free/i })
      .first()
      .waitFor();
    await first.goto(BASE + '/compare', { waitUntil: 'networkidle' });
    await first.getByRole('heading', { level: 1 }).first().waitFor();
  });

  await check('sign in and open the main page', () => openMainPage(first));

  await check('clear what an earlier run left', () => deleteLeftovers(first));

  await check('write a note', async () => {
    await createNote(first, 800, 450, note);
    await expectNotes(first, [note]);
  });

  await check('the note survives a reload', async () => {
    await first.reload({ waitUntil: 'networkidle' });
    await expectNotes(first, [note]);
  });

  // A fresh browser: no storage, no keys, nothing cached. It has to pull and decrypt
  const second = await openPage();

  await check('a second browser signs in and reads the note', async () => {
    await openMainPage(second);
    await expectNotes(second, [note]);
  });

  await check('the note is deleted, and stays deleted', async () => {
    await deleteLeftovers(second);
    await second.reload({ waitUntil: 'networkidle' });
    await second.waitForTimeout(3000);

    if ((await world(second).getByText(note, { exact: true }).count()) !== 0) {
      throw new Error('The note is still there after it was deleted');
    }
  });
});
