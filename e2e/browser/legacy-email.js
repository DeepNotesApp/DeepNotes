// A few old accounts derived their keys from the address with its capital
// letters. Run with "register" to create one, then, once its address hash is
// changed in the database, with "login".
const { createNote, expectNotes, logIn, register, run } = require('./lib');

// Listed in EMAIL_CASE_SENSITIVITY_EXCEPTIONS in test.env
const account = {
  email: 'Legacy.Case@Example.com',
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};

/** Makes the app keep the capital letters, as the old client did */
const keepCase = (context) =>
  context.addInitScript((email) => {
    const toLowerCase = String.prototype.toLowerCase;
    String.prototype.toLowerCase = function () {
      return String(this) === email ? email : toLowerCase.call(this);
    };
  }, account.email);

run('legacy-email', async ({ openPage, check }) => {
  if (process.argv[2] === 'register') {
    await check('create an account the old way', async () => {
      await register(await openPage(keepCase), account);
    });
    return;
  }

  const note = 'Legacy note ' + Date.now();
  let first;

  await check('an old case-sensitive account can log in', async () => {
    const page = (first = await openPage());
    await logIn(page, account);
    await page
      .locator('.display-world')
      .first()
      .waitFor({ state: 'attached', timeout: 60000 });
    await page.waitForTimeout(5000);
    await createNote(page, 800, 450, note);
  });

  await check('its notes open in another browser', async () => {
    // Otherwise the first browser's cursor shows up inside the note
    await first.context().close();
    const page = await openPage();
    await logIn(page, account);
    await expectNotes(page, [note]);
  });
});
