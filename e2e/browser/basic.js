// Register, log in, write notes, and read them back after a reload and from a
// second browser.
const {
  BASE,
  createArrow,
  createNote,
  expectNotes,
  logIn,
  run,
  waitUntilSaved,
  writeState,
} = require('./lib');

const account = {
  email: `browser-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};
const notes = ['First note ' + Date.now(), 'Second note ' + Date.now()];

run('basic', async ({ openPage, check }) => {
  let page = await openPage();

  await check(
    'old download links explain that only the web app remains',
    async () => {
      await page.goto(BASE + '/download', { waitUntil: 'networkidle' });
      await page.getByText('DeepNotes is now web only').waitFor();
    },
  );

  await check('pricing page renders', async () => {
    await page.goto(BASE + '/pricing', { waitUntil: 'networkidle' });
    await page.getByText('Pricing Plans').waitFor();
    await page.getByText('$5', { exact: true }).waitFor();
  });

  await check('register', async () => {
    await page.goto(BASE + '/register', { waitUntil: 'networkidle' });
    const inputs = page.locator('form input:not([type=checkbox])');
    const values = [account.email, account.password, account.password];
    for (let i = 0; i < values.length; i++) await inputs.nth(i).fill(values[i]);
    await page.locator('form .q-checkbox').first().click();
    await page.getByRole('button', { name: /create account/i }).click();
    await page.waitForURL(/finish-registration|login/, { timeout: 60000 });
  });

  await check('log in and open the first page', async () => {
    await logIn(page, account);
    await page
      .locator('.display-world')
      .first()
      .waitFor({ state: 'attached', timeout: 60000 });
    await page.waitForTimeout(5000);
  });

  await check('write a note', async () => {
    await createNote(page, 800, 450, notes[0]);
    await expectNotes(page, [notes[0]]);
  });

  await check('the note survives a reload', async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await expectNotes(page, [notes[0]]);
  });

  await check('write a second note on the reopened page', async () => {
    await createNote(page, 450, 250, notes[1]);
    await page.reload({ waitUntil: 'networkidle' });
    await expectNotes(page, notes);
  });

  const world = () => page.locator('.display-world');
  const countOf = async (locator) => locator.count();

  await check(
    'an arrow joins the two notes and survives a reload',
    async () => {
      const sentBefore = page.saves.sent;
      await createArrow(page, notes[0], notes[1]);
      await waitUntilSaved(page, sentBefore);
      await world()
        .locator('.display-arrow')
        .first()
        .waitFor({ state: 'attached' });

      await page.reload({ waitUntil: 'networkidle' });
      await expectNotes(page, notes);
      await world()
        .locator('.display-arrow')
        .first()
        .waitFor({ state: 'attached' });
    },
  );

  await check(
    'deleting a note takes its arrow with it, and undo brings both back',
    async () => {
      await world().getByText(notes[0], { exact: true }).first().click();
      await page.waitForTimeout(400);

      let sentBefore = page.saves.sent;
      await page.keyboard.press('Delete');
      await waitUntilSaved(page, sentBefore);

      await page.waitForFunction(
        (text) =>
          !document.querySelector('.display-world')?.textContent.includes(text),
        notes[0],
        { timeout: 15000 },
      );
      if ((await countOf(world().locator('.display-arrow'))) !== 0) {
        throw new Error('The arrow stayed after its note was deleted');
      }

      sentBefore = page.saves.sent;
      await page.keyboard.press('Control+KeyZ');
      await waitUntilSaved(page, sentBefore);

      await expectNotes(page, notes);
      await world()
        .locator('.display-arrow')
        .first()
        .waitFor({ state: 'attached' });
    },
  );

  const pageUrl = page.url();
  await page.context().close();
  page = await openPage();

  await check('a second browser logs in and reads both notes', async () => {
    await logIn(page, account);
    await expectNotes(page, notes);
  });

  await check('wrong passwords are rejected', async () => {
    const other = await openPage();
    await other.goto(BASE + '/login', { waitUntil: 'networkidle' });
    await other.getByRole('textbox', { name: 'Email' }).fill(account.email);
    await other
      .locator('input[autocomplete=current-password]')
      .fill(account.password + 'x');
    await other.getByRole('button', { name: /^login$/i }).click();
    await other
      .getByText(/incorrect email or password/i)
      .first()
      .waitFor({ timeout: 60000 });
  });

  writeState({ account, notes, pageUrl });
});
