// Changing the password and the email address re-encrypts the account's keys
// through multi-step requests. The notes must stay readable afterwards.
const {
  BASE,
  createNote,
  expectNotes,
  logIn,
  register,
  run,
} = require('./lib');

const account = {
  email: `account-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};
const newPassword = 'Nw9$kQz!eR4&uTy7-battery-staple';
const newEmail = `changed-${Date.now()}@example.com`;
const note = 'Account note ' + Date.now();

run('account', async ({ openPage, check }) => {
  let page;

  async function freshLogIn() {
    await page?.context().close();
    page = await openPage();
    await logIn(page, account);
    await expectNotes(page, [note]);
  }

  await check('set up a second account with a note', async () => {
    page = await openPage();
    await register(page, account);
    await logIn(page, account);
    await page
      .locator('.display-world')
      .first()
      .waitFor({ state: 'attached', timeout: 60000 });
    await page.waitForTimeout(5000);
    await createNote(page, 800, 450, note);
  });

  await check(
    'multi-step requests are refused without signing in',
    async () => {
      const anonymous = await openPage();
      await anonymous.goto(BASE + '/login', { waitUntil: 'networkidle' });
      const result = await anonymous.evaluate(
        () =>
          new Promise((resolve) => {
            const socket = new WebSocket(
              'ws://localhost:3000/trpc/users.account.changePassword',
            );
            let messages = 0;
            socket.onmessage = () => messages++;
            socket.onclose = () => resolve({ messages });
            setTimeout(() => resolve({ messages, stillOpen: true }), 10000);
          }),
      );
      await anonymous.context().close();
      if (result.messages !== 1 || result.stillOpen) {
        throw new Error(JSON.stringify(result));
      }
    },
  );

  await check('who cannot log in finds how to delete the account', async () => {
    const anonymous = await openPage();
    await anonymous.goto(BASE + '/login', { waitUntil: 'networkidle' });
    await anonymous.getByRole('link', { name: 'delete your account' }).click();
    await anonymous.waitForURL(/\/delete-account$/);
    await anonymous.locator('#email').fill(account.email);
    await anonymous.getByRole('button', { name: 'Send me the link' }).click();
    // This stack has no mail
    await anonymous.getByText('does not send emails').waitFor();

    // Opening the link does nothing by itself: mail programs do it too
    let calls = 0;
    anonymous.on('request', (request) => {
      if (request.url().includes('deletionByMail')) calls++;
    });
    await anonymous.goto(
      BASE + '/delete-account/confirm#abcdefghijklmnopqrstu',
      { waitUntil: 'networkidle' },
    );
    if (calls !== 0) throw new Error('The link acted without a click');
    await anonymous.getByRole('button', { name: 'Delete my account' }).click();
    await anonymous.getByText('This link is not valid any more').waitFor();
    if (calls === 0) throw new Error('The button asked nothing');

    await anonymous.goto(BASE + '/delete-account/keep#abcdefghijklmnopqrstu', {
      waitUntil: 'networkidle',
    });
    await anonymous.getByRole('button', { name: 'Keep my account' }).click();
    await anonymous.getByText('This link is not valid any more').waitFor();
    await anonymous.context().close();
  });

  await check('change the password', async () => {
    await page.goto(BASE + '/account/security', { waitUntil: 'networkidle' });
    await page
      .locator('input[autocomplete=current-password]')
      .fill(account.password);
    const newPasswords = page.locator('input[autocomplete=new-password]');
    await newPasswords.nth(0).fill(newPassword);
    await newPasswords.nth(1).fill(newPassword);
    await page.getByRole('button', { name: 'Change password' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Change password' })
      .click();
    await page
      .getByText('Password changed successfully.')
      .waitFor({ timeout: 60000 });
    account.password = newPassword;
  });

  await check('the new password opens the notes', freshLogIn);

  await check('change the email address', async () => {
    await page.goto(BASE + '/account/general', { waitUntil: 'networkidle' });
    await page.getByRole('textbox', { name: 'New email' }).fill(newEmail);
    await page.getByRole('button', { name: 'Change email' }).click();
    await page.getByRole('dialog').getByRole('textbox').fill(account.password);
    await page.getByRole('button', { name: 'Continue' }).click();
    // The test servers return the verification code instead of emailing it
    await page
      .getByText('Email changed successfully.')
      .waitFor({ timeout: 60000 });
    account.email = newEmail;
  });

  await check('the new email address opens the notes', freshLogIn);
});
