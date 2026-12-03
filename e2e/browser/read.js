// Logs in with a fresh browser and checks that every note written so far is
// there. With an argument, it then writes one more note.
const fs = require('fs');
const {
  createNote,
  expectNotes,
  logIn,
  readState,
  run,
  writeState,
} = require('./lib');

const newNote = process.argv[2];

run('read', async ({ openPage, check }) => {
  const state = readState();
  const page = await openPage();

  // The server asks for a snapshot when the page opens, and the client sends it
  // over the collab connection. Closing the browser first would drop it, so
  // run.sh says (with a file) when the database has it.
  const snapshotFile = '/output/snapshot-saved';
  const waitForSnapshot = async () => {
    for (let i = 0; i < 120 && !fs.existsSync(snapshotFile); i++) {
      await page.waitForTimeout(500);
    }
  };

  await check(`read ${state.notes.length} notes`, async () => {
    await logIn(page, state.account);
    await page.goto(state.pageUrl, { waitUntil: 'networkidle' });
    await expectNotes(page, state.notes);
    // Time for the client to answer requests that came with the page
    await page.waitForTimeout(7000);
    if (process.env.E2E_EXPECT_SNAPSHOT) await waitForSnapshot();
    await page.waitForLoadState('networkidle');
  });

  if (newNote == null) return;

  const note = `${newNote} ${Date.now()}`;

  await check(`write "${newNote}" and read it back`, async () => {
    await createNote(page, 950, 650, note);
    await page.reload({ waitUntil: 'networkidle' });
    await expectNotes(page, [...state.notes, note]);
  });

  writeState({ ...state, notes: [...state.notes, note] });
});
