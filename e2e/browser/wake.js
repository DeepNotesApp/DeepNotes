// An app that slept past its access token (a phone in a pocket) reconnects as
// the same user: titles stay readable and edits are still saved.
const { createNote, expectNotes, logIn, register, run } = require('./lib');

const account = {
  email: `wake-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};
const before = 'Before sleeping ' + Date.now();
const after = 'After waking ' + Date.now();

const accessToken = async (page) =>
  (await page.context().cookies()).find(({ name }) => name === 'accessToken')
    ?.value;

run('wake', async ({ openPage, check }) => {
  const page = await openPage();

  await check('sign in and write a note', async () => {
    await register(page, account);
    await logIn(page, account);
    await page
      .locator('.display-world')
      .first()
      .waitFor({ state: 'attached', timeout: 60000 });
    await page.waitForTimeout(5000);
    await createNote(page, 600, 450, before);
  });

  await check('the app reconnects as the same user', async () => {
    // What a long sleep leaves behind: no access token, and sockets to replace
    await page.context().clearCookies({ name: 'accessToken' });
    await page.evaluate(() =>
      sessionStorage.setItem('accessTokenExpiration', '0'),
    );

    const sockets = [];
    page.on('websocket', (socket) => sockets.push(socket.url()));

    // Handled like a return after a long absence
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForTimeout(5000);

    if ((await accessToken(page)) == null) {
      throw new Error('The tokens were not refreshed');
    }
    if (!sockets.some((url) => url.includes('/page:'))) {
      throw new Error('The page did not reconnect');
    }

    const text = await page.locator('body').innerText();
    const lost = text.match(/\[(Page |Unknown page|Encrypted page)[^\n]*/);
    if (lost != null) {
      throw new Error(`A title was lost: ${lost[0]}`);
    }

    await expectNotes(page, [before]);
  });

  await check('what is written afterwards is saved', async () => {
    await createNote(page, 1000, 450, after);
    await page.reload({ waitUntil: 'networkidle' });
    await expectNotes(page, [before, after]);
  });
});
