// Takes the desktop screenshots of the app that the homepage shows, in every
// theme. Run it with `bash e2e/screenshots.sh` (see there for how and why).
//
// Three pages are made on a throwaway account, through the real interface where
// that is cheap (naming a page, making a page from a note, favorites) and by
// pasting where it is not: what each page contains is data in scenes.js, which
// the app's own paste turns into notes, containers and arrows, the way a copy
// from another page would. Typing every note took minutes and proved nothing
// that the browser test does not. Each page is captured once per theme by
// setting the stored theme preference and reloading, which also exercises the
// theme code the way a visitor would.
//
// To add a view: add an entry to VIEWS (and a scene). To change what is
// captured: edit capture(). Output goes to /output/screenshots (see
// manifest.json there).
const fs = require('fs');
const path = require('path');
const { logIn, register, run } = require('./lib');
const { encodeClipboard } = require('./scene');
const scenes = require('./scenes');

const OUTPUT = (process.env.E2E_OUTPUT_DIR ?? '/output') + '/screenshots';

// Same key as THEME_STORAGE_KEY in apps/client/src/code/theme/theme.ts
const THEME_KEY = 'deepnotes-theme';
const THEMES = (process.env.E2E_THEMES ?? 'dark,light').split(',');

// A common desktop size. Changing it changes every picture on the homepage.
const VIEWPORT = { width: 1440, height: 900 };
const SCALE = 2;
const WEBP_QUALITY = 0.88;

// Each view is a page, and the note that is selected in its picture (with the
// right panel open, which shows that note's properties)
const VIEWS = [
  { name: 'canvas', page: 'a', scene: 'roadmap', select: 'Product roadmap' },
  {
    name: 'notes',
    page: 'c',
    scene: 'research',
    select: 'Interview takeaways',
  },
  { name: 'boards', page: 'b', scene: 'board', select: 'Doing' },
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
  await page.waitForTimeout(600);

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

// Page updates go to the server over a WebSocket and are written to the
// database before the server answers. The page is done saving once the socket
// has been quiet for a moment, after it sent something: no guessing how long a
// note takes, and no sleeping per note.
function watchSaves(page) {
  const state = { sent: 0, lastFrame: Date.now() };

  page.on('websocket', (socket) => {
    // The page's own sync socket, not the one for notifications and the like
    if (!socket.url().includes('/page:')) {
      return;
    }

    socket.on('framesent', () => {
      state.sent++;
      state.lastFrame = Date.now();
    });
    socket.on('framereceived', () => {
      state.lastFrame = Date.now();
    });
  });

  return state;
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
  const saves = watchSaves(page);

  const manifest = [];

  const urls = {};
  const world = page.locator('.display-world');
  const emptySpot = () => page.mouse.click(1000, 800);
  const inWorld = (text) => world.getByText(text, { exact: true }).first();

  async function waitUntilSaved(sentBefore) {
    const deadline = Date.now() + 30000;

    // Something was sent, and then nothing for a moment
    while (saves.sent === sentBefore || Date.now() - saves.lastFrame < 1000) {
      if (Date.now() > deadline) {
        throw new Error('The page did not finish saving');
      }

      await page.waitForTimeout(100);
    }
  }

  // Pastes a scene the way the app receives a paste (a paste event with the
  // text of a copy), then waits until every note shows and is saved
  async function pasteScene(scene, noteTexts) {
    await emptySpot();
    await page.waitForTimeout(200);

    const sentBefore = saves.sent;
    const payload = await encodeClipboard(scene);

    await page.evaluate((text) => {
      const data = new DataTransfer();

      data.setData('text/plain', text);
      document.body.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData: data,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, payload);

    for (const text of noteTexts) {
      try {
        await inWorld(text).waitFor({ timeout: 20000 });
      } catch (error) {
        const failed = await page
          .locator('.q-notification')
          .allInnerTexts()
          .catch(() => []);

        throw new Error(
          `"${text}" did not show after the paste` +
            (failed.length > 0 ? ` (${failed.join(' | ')})` : ''),
        );
      }
    }

    await emptySpot();
    await waitUntilSaved(sentBefore);
  }

  async function openNewPageFrom(from, title) {
    if (page.url() !== urls[from.page]) {
      await page.goto(urls[from.page], { waitUntil: 'networkidle' });
      await world.first().waitFor({ state: 'attached' });
    }

    const before = page.url();

    // "Create new page" on a note makes a page below it and opens it
    await inWorld(from.note).click();
    await page.locator('.new-page-button').first().click();
    await page.waitForURL((url) => url.toString() !== before, {
      timeout: 30000,
    });
    await world.first().waitFor({ state: 'attached' });
    await page.getByLabel('Relative title').fill(title);
  }

  // What each note says first (its first block), as the page shows it
  const blockText = (block) =>
    (block.content ?? []).map((n) => n.text).join('');
  const noteTexts = (scene) =>
    scene.notes.map((note) => blockText(note.head.value.content[0]));

  await check('register and log in', async () => {
    await register(page, account);
    await logIn(page, account);
    await world.first().waitFor({ state: 'attached' });
  });

  await check('build the roadmap page', async () => {
    await dismissTutorial(page);
    await setRightPanel(page, true);

    // Name the page and make it a favorite, so the sidebar has something in it
    await page.getByLabel('Relative title').fill('Product roadmap');
    await page.getByText('Add to favorites').click();

    await pasteScene(scenes.roadmap, noteTexts(scenes.roadmap));

    urls.a = page.url();
  });

  // The next two are made from notes of the first one, which links them
  await check('build the sprint board', async () => {
    await openNewPageFrom({ page: 'a', note: 'Build' }, 'Sprint board');
    await pasteScene(scenes.board, noteTexts(scenes.board));

    urls.b = page.url();
  });

  await check('build the research notes', async () => {
    await openNewPageFrom({ page: 'a', note: 'Research' }, 'Research notes');
    await pasteScene(scenes.research, noteTexts(scenes.research));

    urls.c = page.url();
  });

  for (const theme of THEMES) {
    await check(`switch to the ${theme} theme`, async () => {
      await setTheme(page, theme);
    });

    for (const view of VIEWS) {
      await check(`capture "${view.name}" (${theme})`, async () => {
        // setTheme reloaded whichever page was open: go to the one of the view
        if (page.url() !== urls[view.page]) {
          await page.goto(urls[view.page], { waitUntil: 'networkidle' });
          await world.first().waitFor({ state: 'attached' });
          await page.addStyleTag({ content: STILL_CSS });
          await dismissTutorial(page);
        }

        await setRightPanel(page, true);

        // What was saved is what comes back from the server: all of it
        for (const text of noteTexts(scenes[view.scene])) {
          await inWorld(text).waitFor({ timeout: 30000 });
        }

        // Select nothing, then the note this view is about
        await emptySpot();
        await inWorld(view.select).click();
        await page.waitForTimeout(300);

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
