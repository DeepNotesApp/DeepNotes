// Logs in with a fresh browser and checks that every note written so far is
// there. With an argument, it then writes one more note.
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

  // The server asks for a snapshot when the page opens: on a slow machine the
  // client needs longer than the fixed wait below, and closing the browser first
  // would drop the request
  const snapshotSaved = process.env.E2E_EXPECT_SNAPSHOT
    ? page
        .waitForResponse(
          (response) => response.url().includes('pages.snapshots.save'),
          { timeout: 60000 },
        )
        .catch(() => undefined)
    : undefined;

  await check(`read ${state.notes.length} notes`, async () => {
    await logIn(page, state.account);
    await page.goto(state.pageUrl, { waitUntil: 'networkidle' });
    await expectNotes(page, state.notes);
    // Time for the client to answer requests that came with the page
    await page.waitForTimeout(7000);
    // Closing the browser would cancel what is still on its way
    await snapshotSaved;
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
