// Without "remember session", a new tab gets the session from an open one
// instead of logging the user out of both.
const { createNote, expectNotes, logIn, register, run } = require('./lib');

const account = {
  email: `tabs-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};
const text = 'Tab note ' + Date.now();

const stored = (page) =>
  page.evaluate(() => ({
    inTab: sessionStorage.getItem('userId'),
    inBrowser: localStorage.getItem('userId'),
  }));

run('tabs', async ({ openPage, check }) => {
  const first = await openPage();

  await check('sign in without remembering the session', async () => {
    await register(first, account);
    await logIn(first, account);
    await first
      .locator('.display-world')
      .first()
      .waitFor({ state: 'attached', timeout: 60000 });
    await first.waitForTimeout(5000);
    await createNote(first, 800, 450, text);

    const { inTab, inBrowser } = await stored(first);
    if (inTab == null || inBrowser != null) {
      throw new Error('The session was not kept in the tab alone');
    }
  });

  // A tab of its own, whose sessionStorage starts empty
  const second = await first.context().newPage();

  await check('a new tab gets the session and reads the page', async () => {
    await second.goto(first.url(), { waitUntil: 'networkidle' });
    await expectNotes(second, [text]);

    if ((await stored(second)).inTab !== (await stored(first)).inTab) {
      throw new Error('The new tab does not have the same session');
    }
  });

  await check('both tabs stay signed in after reloading', async () => {
    for (const page of [first, second]) {
      await page.reload({ waitUntil: 'networkidle' });
      await expectNotes(page, [text]);
    }
  });
});
