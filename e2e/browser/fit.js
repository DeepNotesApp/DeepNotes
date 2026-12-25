// Fit to screen frames the page below the floating toolbar, and the screenshot
// frames it with the same margin on every side, wherever the camera is. Both
// are measured on what is drawn: the screen, and the downloaded picture.
const fs = require('fs');
const { devices } = require('playwright');
const { createNote, logIn, register, run } = require('./lib');

const account = {
  email: `fit-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};

// The gaps around the notes: below the toolbar, from the canvas's sides, and
// from its bottom or, on a phone, where they reach across it, the controls
function gaps(page, { aboveControls = false } = {}) {
  return page.evaluate((aboveControls) => {
    const world = [...document.querySelectorAll('.display-world')].find(
      (elem) => getComputedStyle(elem).visibility === 'visible',
    );
    const canvas = world.getBoundingClientRect();
    const toolbar = document
      .querySelector('.format-toolbar .pill')
      .getBoundingClientRect();
    const floor = aboveControls
      ? document.querySelector('.canvas-controls').getBoundingClientRect().top
      : canvas.bottom;
    const notes = [...world.querySelectorAll('.note-frame')].map((note) =>
      note.getBoundingClientRect(),
    );

    return {
      top: Math.min(...notes.map((r) => r.top)) - toolbar.bottom,
      bottom: floor - Math.max(...notes.map((r) => r.bottom)),
      left: Math.min(...notes.map((r) => r.left)) - canvas.left,
      right: canvas.right - Math.max(...notes.map((r) => r.right)),
    };
  }, aboveControls);
}

function near(actual, expected, tolerance, what) {
  if (!(Math.abs(actual - expected) <= tolerance)) {
    throw new Error(`${what}: ${actual} instead of about ${expected}`);
  }
}

function checkCentered({ top, bottom, left, right }) {
  const all = JSON.stringify({ top, bottom, left, right });

  near(top, bottom, 3, `The notes are not centered below the toolbar ${all}`);
  near(left, right, 3, `The notes are not centered across ${all}`);
}

// Takes a screenshot as a user does, and returns the margins in the picture
// around everything that is not the canvas's own color
async function screenshotMargins(page, name) {
  await page.getByLabel('Take screenshot').click();

  const download = page.waitForEvent('download', { timeout: 60000 });
  await page.getByRole('button', { name: 'Download', exact: true }).click();

  const file = `${process.env.E2E_OUTPUT_DIR ?? '/output'}/${name}.png`;
  await (await download).saveAs(file);

  return page.evaluate(async (base64) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + base64;
    await image.decode();

    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;

    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);

    const { data } = context.getImageData(0, 0, image.width, image.height);
    const box = { left: image.width, top: image.height, right: 0, bottom: 0 };

    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const i = (y * image.width + x) * 4;

        if ([0, 1, 2, 3].some((c) => Math.abs(data[i + c] - data[c]) > 3)) {
          box.left = Math.min(box.left, x);
          box.top = Math.min(box.top, y);
          box.right = Math.max(box.right, x + 1);
          box.bottom = Math.max(box.bottom, y + 1);
        }
      }
    }

    return {
      left: box.left,
      top: box.top,
      right: image.width - box.right,
      bottom: image.height - box.bottom,
    };
  }, fs.readFileSync(file).toString('base64'));
}

// The dialog's default margin, at its default scale
function checkMargins(margins) {
  for (const side of ['left', 'top', 'right', 'bottom']) {
    near(
      margins[side],
      100,
      3,
      `The ${side} margin of the screenshot ${JSON.stringify(margins)}`,
    );
  }
}

run('fit', async ({ openPage, check }) => {
  const page = await openPage(undefined, { acceptDownloads: true });
  const world = page.locator('.display-world');

  async function opened() {
    await world.first().waitFor({ state: 'attached', timeout: 60000 });
    await page.getByText('Lower note').first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(1500);
  }

  async function fit() {
    await page.getByLabel('Fit to screen').click();
    await page.waitForTimeout(500);
  }

  await check('make two notes far apart', async () => {
    await register(page, account);
    await logIn(page, account);
    await world.first().waitFor({ state: 'attached', timeout: 60000 });
    await page.waitForTimeout(5000);

    await createNote(page, 500, 150, 'Upper note');
    await createNote(page, 900, 780, 'Lower note');
    // Empty canvas, between the sidebars: with a note selected, fit to screen
    // would frame only that one
    await page.mouse.click(1000, 450);
    await page.locator('.note-arrow-handle').first().waitFor({
      state: 'detached',
    });
  });

  await check('fit to screen centers below the toolbar', async () => {
    await fit();
    checkCentered(await gaps(page));
  });

  await check('so does opening the page', async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await opened();
    checkCentered(await gaps(page));
  });

  await check('a window too short for the notes zooms them out', async () => {
    await page.setViewportSize({ width: 1400, height: 500 });
    await page.waitForTimeout(500);
    await fit();

    const result = await gaps(page);
    checkCentered(result);
    near(result.top, 60, 3, 'The margin below the toolbar');
  });

  // Without the grid, anything but the canvas's color in a picture is a note
  await page.addStyleTag({ content: '.display-grid { display: none }' });

  await check('the screenshot is centered after fit to screen', async () => {
    checkMargins(await screenshotMargins(page, 'fit-zoomed-out'));
  });

  await check('and after panning the notes half out of sight', async () => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /%$/ }).click();
    await page.mouse.move(700, 450);
    await page.mouse.wheel(900, 600);
    await page.waitForTimeout(500);

    checkMargins(await screenshotMargins(page, 'fit-panned'));
  });

  const phone = await openPage(undefined, {
    ...devices['iPhone 15'],
    acceptDownloads: true,
  });

  // What the phone shows, to look at when something fails
  const picture = (name) =>
    phone.screenshot({
      path: `${process.env.E2E_OUTPUT_DIR ?? '/output'}/${name}.png`,
    });

  async function fitPhone() {
    await phone.getByLabel('Fit to screen').tap();
    await phone.waitForTimeout(500);
  }

  await check('a phone centers the page between the bars', async () => {
    await logIn(phone, account);
    await phone
      .locator('.display-world')
      .first()
      .waitFor({ state: 'attached', timeout: 60000 });
    await phone.getByText('Lower note').first().waitFor({ timeout: 60000 });
    await phone.waitForTimeout(3000);
    await picture('phone-opened');
    await fitPhone();
    await picture('phone-fit-wide');
    checkCentered(await gaps(phone, { aboveControls: true }));
  });

  await check('a phone fits tall content between the bars', async () => {
    await phone.setViewportSize({ width: 393, height: 340 });
    await phone.waitForTimeout(500);
    await fitPhone();
    await picture('phone-fit-short');

    const result = await gaps(phone, { aboveControls: true });
    checkCentered(result);
  });

  await check('the screenshot taken on a phone is centered', async () => {
    await picture('phone-before-screenshot');
    await phone.addStyleTag({ content: '.display-grid { display: none }' });
    checkMargins(await screenshotMargins(phone, 'phone-download'));
  });
});
