// Takes the desktop screenshots of the app that the homepage shows, in every
// theme. Run it with `bash e2e/screenshots.sh` (see there for how and why).
//
// A scene is built through the real interface on a throwaway account, so the
// pictures cannot show anything that the app does not really do. Each scene is
// captured once per theme by setting the stored theme preference and
// reloading, which also exercises the theme code the way a visitor would.
//
// To add a scene: add an entry to SCENES. To change what is captured: edit
// capture(). Output goes to /output/screenshots (see manifest.json there).
const fs = require('fs');
const path = require('path');
const { createNote, expectNotes, logIn, register, run } = require('./lib');

const OUTPUT = '/output/screenshots';

// Same key as THEME_STORAGE_KEY in apps/client/src/code/theme/theme.ts
const THEME_KEY = 'deepnotes-theme';
const THEMES = (process.env.E2E_THEMES ?? 'dark,light').split(',');

// A common desktop size. Changing it changes every picture on the homepage.
const VIEWPORT = { width: 1440, height: 900 };
const SCALE = 2;
const WEBP_QUALITY = 0.88;

// Positions are in page pixels of the VIEWPORT. Keep them away from the
// sidebars (the left one is about 300 px wide, the right one about 300 px).
const SCENES = [
  {
    name: 'canvas',
    notes: [
      { x: 720, y: 330, text: 'DeepNotes' },
      { x: 480, y: 480, text: 'Ideas' },
      { x: 960, y: 480, text: 'Tasks' },
      { x: 720, y: 640, text: 'Research' },
    ],
  },
  {
    // Same page: selecting a note opens its properties in the sidebar
    name: 'notes',
    notes: [],
    select: { x: 720, y: 330 },
  },
];

const account = {
  email: `screenshots-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};

// Transitions and cursors would make two runs differ
const STILL_CSS =
  '*, *::before, *::after { transition: none !important; animation: none !important; caret-color: transparent !important; }' +
  // The homepage shows only neutral and accent colors: the app's rainbow
  // palette, user bubbles and badges are shown without hue
  ' .color-square, .q-badge, .q-avatar, .display-user-avatar, .q-btn.bg-negative { filter: grayscale(1) !important; }';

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
  await page.context().addInitScript(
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

async function capture(page, scene, theme, manifest) {
  // Selection handles and hover states belong to the scene, not to chance
  await page.mouse.move(VIEWPORT.width - 5, VIEWPORT.height - 5);
  await page.waitForTimeout(1500);

  const png = await page.screenshot({ type: 'png' });
  const webp = await toWebp(page, png);
  const file = `${scene.name}-${theme}.webp`;

  fs.writeFileSync(path.join(OUTPUT, file), webp);

  manifest.push({
    file,
    scene: scene.name,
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

  for (const scene of SCENES) {
    await check(`build the "${scene.name}" scene`, async () => {
      for (const note of scene.notes) {
        await createNote(page, note.x, note.y, note.text);
      }

      await expectNotes(
        page,
        scene.notes.map((note) => note.text),
      );
    });

    for (const theme of THEMES) {
      await check(`capture "${scene.name}" (${theme})`, async () => {
        await setTheme(page, theme);

        if (scene.select) {
          await page.mouse.click(scene.select.x, scene.select.y);
          await page.waitForTimeout(800);
        }

        await expectNotes(
          page,
          scene.notes.map((note) => note.text),
        );
        await capture(page, scene, theme, manifest);
      });
    }
  }

  fs.writeFileSync(
    path.join(OUTPUT, 'manifest.json'),
    JSON.stringify({ viewport: VIEWPORT, scale: SCALE, images: manifest }, null, 2),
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
