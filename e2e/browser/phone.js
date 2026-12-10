// A new note takes the focus within the double tap that makes it. iOS opens
// the on-screen keyboard only then: a focus after any timer gets none. Chromium
// shows no keyboard, so this checks that rule itself, posing as an iPhone (the
// text editor focuses differently there).
const { devices } = require('playwright');
const { logIn, register, run } = require('./lib');

const account = {
  email: `phone-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};

function poseAsIPhone(context) {
  return context.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', { get: () => 'iPhone' });

    // Registered before the app's own listeners, so this timer is ahead of
    // any that the tap starts
    window.addEventListener(
      'click',
      () => {
        window.timerRan = false;
        setTimeout(() => (window.timerRan = true));
      },
      true,
    );
    window.addEventListener(
      'focusin',
      (event) => {
        if (event.target.matches?.('.note-frame .ProseMirror')) {
          window.noteFocus ??= window.timerRan ? 'late' : 'within the tap';
        }
      },
      true,
    );
  });
}

async function makeNote(page, x, y) {
  await page.evaluate(() => (window.noteFocus = undefined));
  await page.touchscreen.tap(x, y);
  await page.touchscreen.tap(x, y);

  const focus = await page
    .waitForFunction(() => window.noteFocus)
    .then((handle) => handle.jsonValue());

  if (focus !== 'within the tap') {
    throw new Error(`The new note was focused ${focus}`);
  }
}

async function openedPage(page) {
  await page
    .locator('.display-world')
    .first()
    .waitFor({ state: 'attached', timeout: 60000 });
  await page.waitForTimeout(3000);
}

run('phone', async ({ openPage, check }) => {
  const page = await openPage(poseAsIPhone, devices['iPhone 15']);

  await check('register and open a page on a phone', async () => {
    await register(page, account);
    await logIn(page, account);
    await openedPage(page);
  });

  await check('double taps make notes ready to type in', async () => {
    await makeNote(page, 200, 200);
    await makeNote(page, 200, 400);
  });

  await check('so does the first one after a reload', async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await openedPage(page);
    // Beside the notes, which fit to screen has put in the middle
    await makeNote(page, 80, 500);
  });
});
