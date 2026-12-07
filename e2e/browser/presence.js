// Two browsers on one page: each shows the other's cursor, and once nobody
// does anything, neither keeps sending presence (two editors answering each
// other forever would).
const { createNote, expectNotes, logIn, register, run } = require('./lib');

const account = {
  email: `presence-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};
const text = 'Shared note ' + Date.now();

const QUIET_SECONDS = 6;
// The awareness renews itself every 15 seconds, so at most one in the window,
// plus one for a late timer
const MAX_QUIET_FRAMES = 2;

run('presence', async ({ openPage, check }) => {
  const first = await openPage();
  let second;

  const edit = async (page) => {
    await page.locator('.display-world').getByText(text).first().dblclick();
    await page.waitForTimeout(800);
  };

  const seesOtherCursor = (page) =>
    page
      .locator('.collaboration-cursor__caret')
      .first()
      .waitFor({ state: 'attached', timeout: 30000 });

  await check('two browsers open the same page', async () => {
    await register(first, account);
    await logIn(first, account);
    await first
      .locator('.display-world')
      .first()
      .waitFor({ state: 'attached', timeout: 60000 });
    await first.waitForTimeout(5000);
    await createNote(first, 800, 450, text);

    second = await openPage();
    await logIn(second, account);
    await second.goto(first.url(), { waitUntil: 'networkidle' });
    await expectNotes(second, [text]);
  });

  await check('each sees the cursor of the other', async () => {
    await edit(first);
    await edit(second);
    await first.keyboard.press('Home');
    await second.keyboard.press('End');
    await seesOtherCursor(first);
    await seesOtherCursor(second);
  });

  await check('what each types reaches the other', async () => {
    await first.keyboard.press('End');
    await first.keyboard.type(' one', { delay: 30 });
    // Typing before all of it arrives can put one word inside the other
    await expectNotes(second, [`${text} one`]);
    await second.keyboard.press('End');
    await second.keyboard.type(' two', { delay: 30 });
    await expectNotes(first, [`${text} one two`]);
    await expectNotes(second, [`${text} one two`]);
  });

  await check('presence goes quiet when nobody does anything', async () => {
    await first.waitForTimeout(3000);
    const before = [first.saves.sent, second.saves.sent];
    await first.waitForTimeout(QUIET_SECONDS * 1000);
    const sent = [first, second].map((page, i) => page.saves.sent - before[i]);

    if (sent.some((count) => count > MAX_QUIET_FRAMES)) {
      throw new Error(
        `Idle browsers sent ${sent.join(' and ')} frames in ${QUIET_SECONDS}s`,
      );
    }
  });
});
