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
const CANVAS_SHIFT_X = 30;
const WEBP_QUALITY = 0.88;

// Three pages are built through the real interface, the way someone would use
// the app: a product roadmap, a sprint board (notes nested in containers) and
// research notes (formatted text). Each is photographed with the right panel
// open and one note selected. Positions are in page pixels of the VIEWPORT;
// the canvas is the area between the sidebars (x from 300 to 1140), and the
// positions below were laid out around x = 690, so CANVAS_SHIFT_X moves them to
// the real center (720).
//
// A step is text to type, or { key } to press (Control+b is bold, "## " at the
// start of a line makes a heading, "- " a list, "[ ] " a task, ``code`` and
// ==highlight== work as in Markdown).
const BOLD = { key: 'Control+b' };
const ITALIC = { key: 'Control+i' };
const ENTER = { key: 'Enter' };

const PAGES = {
  // The first page, kept as a favorite. Its notes lead to the other two pages.
  a: {
    title: 'Product roadmap',
    favorite: true,
    notes: [
      { x: 690, y: 200, steps: ['# ', 'Product roadmap'] },
      {
        x: 400,
        y: 420,
        steps: [
          '## ',
          'Research',
          ENTER,
          '- ',
          'Interview 12 users',
          ENTER,
          'Review competitors',
        ],
      },
      {
        x: 690,
        y: 440,
        steps: [
          '## ',
          'Design',
          ENTER,
          'Wireframes and ',
          BOLD,
          'prototypes',
          BOLD,
          ' for ',
          ITALIC,
          'onboarding',
          ITALIC,
        ],
      },
      {
        x: 990,
        y: 420,
        steps: [
          '## ',
          'Build',
          ENTER,
          '[ ] ',
          'API',
          ENTER,
          'Web app',
          ENTER,
          'Mobile app',
        ],
      },
      {
        x: 690,
        y: 700,
        steps: ['## ', 'Launch', ENTER, 'Target: ', BOLD, 'June 12', BOLD],
      },
    ],
    arrows: [
      ['Product roadmap', 'Research'],
      ['Product roadmap', 'Design'],
      ['Product roadmap', 'Build'],
      ['Design', 'Launch'],
    ],
    select: 'Product roadmap',
  },

  // Made from the note "Build" of page A
  b: {
    title: 'Sprint board',
    from: { page: 'a', note: 'Build' },
    // A heading note, like the other pages have, above the columns
    heading: { x: 690, y: 190, steps: ['# ', 'Sprint board'] },
    // Columns are containers, each holding a note written inside it
    // Cards are written on the free canvas, then dragged into their column
    // (a note written inside a container takes plain text only, no lists).
    // Four columns of four or five cards fill the canvas evenly.
    columns: [
      {
        x: 360,
        y: 310,
        title: 'To do',
        cards: [
          { find: 'Write onboarding copy', steps: ['Write onboarding copy'] },
          { find: 'Set up analytics', steps: ['Set up analytics'] },
          { find: 'Plan the beta', steps: ['Plan the ', BOLD, 'beta', BOLD] },
          { find: 'Audit permissions', steps: ['Audit permissions'] },
          { find: 'Update docs', steps: ['Update docs'] },
        ],
      },
      {
        x: 580,
        y: 310,
        title: 'Doing',
        color: 8, // blue
        cards: [
          { find: 'Design pricing page', steps: ['Design pricing page'] },
          {
            find: 'Fix signup',
            steps: ['Fix ', ITALIC, 'signup', ITALIC, ' bug'],
          },
          { find: 'Mobile layout', steps: ['Mobile layout'] },
          { find: 'Email templates', steps: ['Email templates'] },
        ],
      },
      {
        x: 800,
        y: 310,
        title: 'Review',
        color: 4, // yellow
        cards: [
          { find: 'Search bar', steps: ['Search bar'] },
          { find: 'Import from Notion', steps: ['Import from Notion'] },
          { find: 'Keyboard shortcuts', steps: ['Keyboard shortcuts'] },
        ],
      },
      {
        x: 1020,
        y: 310,
        title: 'Done',
        color: 5, // green
        cards: [
          { find: 'Landing page', steps: ['Landing page'] },
          { find: 'Dark mode', steps: ['Dark mode'] },
          { find: 'Stripe checkout', steps: ['Stripe checkout'] },
          { find: 'Onboarding tour', steps: ['Onboarding tour'] },
        ],
      },
    ],
    select: 'Doing',
  },

  // Made from the note "Research" of page A
  c: {
    title: 'Research notes',
    from: { page: 'a', note: 'Research' },
    notes: [
      { x: 690, y: 200, steps: ['# ', 'Interview takeaways'] },
      {
        x: 420,
        y: 430,
        steps: [
          '## ',
          'Pain points',
          ENTER,
          '- ',
          BOLD,
          'Onboarding',
          BOLD,
          ' feels long',
          ENTER,
          'Notes get lost in long lists',
        ],
      },
      {
        x: 960,
        y: 430,
        steps: [
          '## ',
          'Quote',
          ENTER,
          ITALIC,
          '"I never know where I saved it"',
          ITALIC,
          ENTER,
          'Wants ==one place== for everything',
        ],
      },
      {
        x: 690,
        y: 680,
        steps: [
          '## ',
          'Next steps',
          ENTER,
          '[ ] ',
          'Prototype a search bar',
          ENTER,
          'Goal: `time to find` under 10s',
        ],
      },
    ],
    arrows: [
      ['Interview takeaways', 'Pain points'],
      ['Interview takeaways', 'Quote'],
      ['Pain points', 'Next steps'],
    ],
    select: 'Interview takeaways',
  },
};

const VIEWS = [
  { name: 'canvas', page: 'a' },
  { name: 'notes', page: 'c' },
  { name: 'boards', page: 'b' },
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

  const urls = {};
  const world = page.locator('.display-world');
  const emptySpot = () => page.mouse.click(1000, 780);

  async function writeNote(layoutX, y, steps) {
    const x = layoutX + CANVAS_SHIFT_X;

    // The first double click creates the note, the second one starts editing
    await page.mouse.dblclick(x, y);
    await page.waitForTimeout(1500);
    await page.mouse.dblclick(x, y);
    await page.waitForTimeout(800);

    for (const step of steps) {
      if (typeof step === 'string') {
        await page.keyboard.type(step, { delay: 20 });
      } else {
        await page.keyboard.press(step.key);
      }
    }

    // Long enough for the update to be sent and flushed to the database
    await page.waitForTimeout(7000);
    await emptySpot();
    await page.waitForTimeout(500);
  }

  async function openNewPageFrom(spec) {
    if (page.url() !== urls[spec.from.page]) {
      await page.goto(urls[spec.from.page], { waitUntil: 'networkidle' });
      await world.first().waitFor({ state: 'attached' });
      await page.waitForTimeout(1500);
    }

    const before = page.url();

    // "Create new page" on a note makes a page below it and opens it
    await world.getByText(spec.from.note, { exact: true }).first().click();
    await page.waitForTimeout(800);
    await page.locator('.new-page-button').first().click();
    await page.waitForURL((url) => url.toString() !== before, {
      timeout: 30000,
    });
    await world.first().waitFor({ state: 'attached' });
    await page.waitForTimeout(1500);
    await page.getByLabel('Relative title').fill(spec.title);
    await page.waitForTimeout(800);
  }

  async function buildNotesAndArrows(spec) {
    for (const note of spec.notes) {
      await writeNote(note.x, note.y, note.steps);
    }

    for (const [from, to] of spec.arrows) {
      await createArrow(page, from, to);
    }

    await emptySpot();
  }

  await check('build the roadmap page', async () => {
    await dismissTutorial(page);
    await setRightPanel(page, true);

    // Name the page and make it a favorite, so the sidebar has something in it
    await page.getByLabel('Relative title').fill(PAGES.a.title);
    await page.waitForTimeout(800);
    await page.getByText('Add to favorites').click();
    await page.waitForTimeout(800);

    await buildNotesAndArrows(PAGES.a);
    await expectNotes(
      page,
      PAGES.a.notes.map((note) => note.steps[1]),
    );

    urls.a = page.url();
  });

  await check('build the sprint board', async () => {
    await openNewPageFrom(PAGES.b);

    // Drags a note by its text and drops it on a point of the canvas
    async function dragTo(text, toX, toY) {
      const box = await world.getByText(text).first().boundingBox();
      const fromX = box.x + box.width / 2;
      const fromY = box.y + box.height / 2;

      await page.mouse.move(fromX, fromY);
      await page.mouse.down();
      await page.waitForTimeout(200);

      for (let step = 1; step <= 20; step++) {
        await page.mouse.move(
          fromX + ((toX - fromX) * step) / 20,
          fromY + ((toY - fromY) * step) / 20,
        );
        await page.waitForTimeout(40);
      }

      await page.waitForTimeout(300);
      await page.mouse.up();
      await page.waitForTimeout(1000);
      await emptySpot();
      await page.waitForTimeout(400);
    }

    await writeNote(
      PAGES.b.heading.x,
      PAGES.b.heading.y,
      PAGES.b.heading.steps,
    );

    for (const column of PAGES.b.columns) {
      await createNote(page, column.x + CANVAS_SHIFT_X, column.y, column.title);
      await emptySpot();

      // Make the note a container
      const title = world.getByText(column.title, { exact: true }).first();
      await title.click();
      await page.waitForTimeout(500);
      await page.locator('.container-checkbox').click();
      await page.waitForTimeout(1000);

      if (column.color != null) {
        await page.locator('.color-picker').first().click();
        await page.locator('.q-menu .color-square').nth(column.color).click();
        await page.waitForTimeout(500);
      }

      await emptySpot();

      let previous;

      for (const card of column.cards) {
        await writeNote(column.x, 680, card.steps);

        // The first card goes into the empty column's body, the next ones just
        // below the card before them
        const header = await title.boundingBox();
        const before =
          previous && (await world.getByText(previous).first().boundingBox());

        await dragTo(
          card.find,
          column.x + CANVAS_SHIFT_X,
          before ? before.y + before.height - 4 : header.y + 70,
        );

        previous = card.find;
      }
    }

    // Exact texts inside the canvas: common words like "Review" also appear
    // in hidden parts of the app, and the page's own title says "Sprint board"
    for (const text of [
      'Sprint board',
      ...PAGES.b.columns.map((column) => column.title),
    ]) {
      await world
        .getByText(text, { exact: true })
        .first()
        .waitFor({ timeout: 60000 });
    }

    urls.b = page.url();
  });

  await check('build the research notes', async () => {
    await openNewPageFrom(PAGES.c);
    await buildNotesAndArrows(PAGES.c);
    await expectNotes(page, ['Interview takeaways', 'Pain points', 'Quote']);

    urls.c = page.url();
  });

  for (const theme of THEMES) {
    await check(`switch to the ${theme} theme`, async () => {
      await setTheme(page, theme);
    });

    for (const view of VIEWS) {
      await check(`capture "${view.name}" (${theme})`, async () => {
        const spec = PAGES[view.page];

        // setTheme reloaded whichever page was open: go to the one of the view
        if (page.url() !== urls[view.page]) {
          await page.goto(urls[view.page], { waitUntil: 'networkidle' });
          await world.first().waitFor({ state: 'attached' });
          await page.addStyleTag({ content: STILL_CSS });
          await dismissTutorial(page);
        }

        await setRightPanel(page, true);

        // Select nothing, then the note this view is about
        await emptySpot();
        await world.getByText(spec.select, { exact: true }).first().click();
        await page.waitForTimeout(800);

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
