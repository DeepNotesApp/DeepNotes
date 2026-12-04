// Takes the desktop screenshots of the app that the homepage shows, in every
// theme. Run it with `bash e2e/screenshots.sh` (see there for how and why).
//
// A scene is built through the real interface on a throwaway account, so the
// pictures cannot show anything that the app does not really do. Each scene is
// captured once per theme by setting the stored theme preference and
// reloading, which also exercises the theme code the way a visitor would.
//
// To add a view: add an entry to VIEWS. To change what is captured: edit
// capture(). Output goes to /output/screenshots (see manifest.json there).
const fs = require('fs');
const path = require('path');
const {
  createArrow,
  createNote,
  expectNotes,
  logIn,
  register,
  run,
} = require('./lib');

const OUTPUT = (process.env.E2E_OUTPUT_DIR ?? '/output') + '/screenshots';

// Same key as THEME_STORAGE_KEY in apps/client/src/code/theme/theme.ts
const THEME_KEY = 'deepnotes-theme';
const THEMES = (process.env.E2E_THEMES ?? 'dark,light').split(',');

// A common desktop size. Changing it changes every picture on the homepage.
const VIEWPORT = { width: 1440, height: 900 };
const SCALE = 2;
const WEBP_QUALITY = 0.88;

// One page is built through the real interface, then photographed in several
// views. Positions are in page pixels of the VIEWPORT, with the right panel
// closed (the canvas then spans from the left sidebar's edge to the right).
const PAGE_TITLE = 'Product roadmap';
const NOTES = [
  { x: 840, y: 300, text: 'Product roadmap' },
  { x: 520, y: 470, text: 'Research' },
  { x: 840, y: 520, text: 'Design' },
  { x: 1160, y: 470, text: 'Build' },
  { x: 840, y: 700, text: 'Launch' },
];
const ARROWS = [
  ['Product roadmap', 'Research'],
  ['Product roadmap', 'Design'],
  ['Product roadmap', 'Build'],
  ['Design', 'Launch'],
];

const VIEWS = [
  // The canvas alone
  { name: 'canvas', rightPanel: false },
  // A selected note, with its properties on the right
  { name: 'notes', rightPanel: true, select: 'Product roadmap' },
];

const account = {
  email: `screenshots-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};

// Transitions and cursors would make two runs differ
const STILL_CSS =
  '*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }';

async function toWebp(page, png) {
  // The browser already knows how to encode WebP: no extra dependency
  const base64 = await page.evaluate(
    async ({ data, quality }) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();

      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext('2d').drawImage(image, 0, 0);

      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, 'image/webp', quality),
      );

      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.readAsDataURL(blob);
      });
    },
    { data: png.toString('base64'), quality: WEBP_QUALITY },
  );

  return Buffer.from(base64, 'base64');
}

// The app removes the global localStorage once it has booted, so the choice is
// stored by a script that runs before the page's own scripts on every load.
async function setTheme(page, theme) {
  await page
    .context()
    .addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      [THEME_KEY, theme],
    );
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('.display-world').first().waitFor({ state: 'attached' });

  const isDark = await page.evaluate(() =>
    document.documentElement.classList.contains('dark'),
  );

  if (isDark !== (theme === 'dark')) {
    throw new Error(`The page did not switch to the ${theme} theme`);
  }

  await page.addStyleTag({ content: STILL_CSS });
  await dismissTutorial(page);
}

// The first visit shows a chain of tooltips, each with a "Next" link
async function dismissTutorial(page) {
  const next = page.getByText('Next', { exact: true });

  for (let step = 0; step < 15 && (await next.count()) > 0; step++) {
    await next.first().click();
    await page.waitForTimeout(200);
  }
}

// The panel's toggle in the top bar shows whether it is open
async function setRightPanel(page, open) {
  const toggle = page.getByLabel('Properties');
  const isOpen = await toggle.evaluate((el) => el.classList.contains('active'));

  if (isOpen !== open) {
    await toggle.click();
    await page.waitForTimeout(500);
  }
}

async function capture(page, view, theme, manifest) {
  // Selection handles and hover states belong to the scene, not to chance
  await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5);
  await page.waitForTimeout(1500);

  const png = await page.screenshot({ type: 'png' });
  const webp = await toWebp(page, png);
  const file = `${view.name}-${theme}.webp`;

  fs.writeFileSync(path.join(OUTPUT, file), webp);

  manifest.push({
    file,
    scene: view.name,
    theme,
    width: VIEWPORT.width * SCALE,
    height: VIEWPORT.height * SCALE,
    bytes: webp.length,
  });

  console.log(`ok   ${file} (${Math.round(webp.length / 1024)} KB)`);
}

run('screenshots', async ({ openPage, check }) => {
  fs.mkdirSync(OUTPUT, { recursive: true });

  const page = await openPage(undefined, {
    viewport: VIEWPORT,
    deviceScaleFactor: SCALE,
    // Not the machine's: the pictures must look the same everywhere
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'dark',
  });

  await check('register and log in', async () => {
    await register(page, account);
    await logIn(page, account);
    await page.locator('.display-world').first().waitFor({ state: 'attached' });
    await page.waitForTimeout(5000);
  });

  const manifest = [];

  await check('build the page', async () => {
    await dismissTutorial(page);

    // Name the page and make it a favorite, so the sidebar has something in it
    await page.getByLabel('Relative title').fill(PAGE_TITLE);
    await page.waitForTimeout(800);
    await page.getByText('Add to favorites').click();
    await page.waitForTimeout(800);

    await setRightPanel(page, false);

    for (const note of NOTES) {
      await createNote(page, note.x, note.y, note.text);
    }

    for (const [from, to] of ARROWS) {
      await createArrow(page, from, to);
    }

    await page.mouse.click(VIEWPORT.width - 40, 140);
    await expectNotes(
      page,
      NOTES.map((note) => note.text),
    );
  });

  for (const theme of THEMES) {
    await check(`switch to the ${theme} theme`, async () => {
      await setTheme(page, theme);
    });

    for (const view of VIEWS) {
      await check(`capture "${view.name}" (${theme})`, async () => {
        await setRightPanel(page, view.rightPanel);

        // Select nothing, or the note this view is about
        await page.mouse.click(VIEWPORT.width - 40, 140);

        if (view.select) {
          await page
            .locator('.display-world')
            .getByText(view.select, { exact: true })
            .first()
            .click();
          await page.waitForTimeout(800);
        }

        await capture(page, view, theme, manifest);
      });
    }
  }

  fs.writeFileSync(
    path.join(OUTPUT, 'manifest.json'),
    JSON.stringify(
      { viewport: VIEWPORT, scale: SCALE, images: manifest },
      null,
      2,
    ),
  );

  // Never let a huge file reach the homepage
  await check('every picture is small enough', async () => {
    const tooBig = manifest.filter((image) => image.bytes > 400 * 1024);

    if (tooBig.length > 0) {
      throw new Error(
        'over 400 KB: ' + tooBig.map((image) => image.file).join(', '),
      );
    }
  });
});
