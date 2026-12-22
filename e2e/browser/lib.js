// Shared helpers for the browser tests. Each test is a list of named steps; any
// failed step or uncaught page error fails the run.
const fs = require('fs');
const { chromium } = require('playwright');

// E2E_BASE points the test at a deployed copy (staging)
const BASE = process.env.E2E_BASE ?? 'http://localhost:3003';
const OUTPUT_DIR = process.env.E2E_OUTPUT_DIR ?? '/output';
const STATE_FILE = OUTPUT_DIR + '/state.json';

// How the script begins that Cloudflare adds to each page of the live site
// (JavaScript Detections). The policy blocks it, as expected: see
// docs/ground-truth/delivery.md
const CLOUDFLARE_SCRIPT = '(function(){function c(){var b=a.content';

const readState = () => JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
const writeState = (state) =>
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

async function run(name, test) {
  const browser = await chromium.launch();
  const pageErrors = [];
  const problems = [];
  let current;
  const pages = [];
  let step = 'start';
  const trace = [];
  const note = (text) => trace.push(`${new Date().toISOString()} ${text}`);

  async function openPage(prepare, contextOptions) {
    const context = await browser.newContext({
      viewport: { width: 1400, height: 900 },
      ...contextOptions,
    });
    await prepare?.(context);
    // The app must work under its own Content-Security-Policy
    await context.exposeFunction(
      'reportPolicyViolation',
      (directive, blocked, sample) => {
        if (sample !== CLOUDFLARE_SCRIPT) {
          pageErrors.push(
            `Content Security Policy: ${directive} blocked ${blocked} ${sample}`,
          );
        }
      },
    );
    await context.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (event) =>
        window.reportPolicyViolation(
          event.violatedDirective,
          event.blockedURI,
          event.sample,
        ),
      );
    });
    const page = await context.newPage();

    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (m) => note(`console.${m.type()} ${m.text()}`));
    page.on(
      'framenavigated',
      (f) => f === page.mainFrame() && note(`navigated ${f.url()}`),
    );
    watchSaves(page);
    page.on('websocket', (ws) => {
      note(`ws open ${ws.url()}`);
      ws.on('close', () => note(`ws close ${ws.url()}`));
      ws.on('socketerror', (e) => note(`ws error ${ws.url()} ${e}`));
    });
    page.on('console', (message) => {
      if (message.type() === 'error') {
        problems.push('console: ' + message.text());
      }
    });
    page.on('requestfailed', (request) =>
      problems.push(
        `request failed: ${request.url()} ${request.failure()?.errorText}`,
      ),
    );
    page.on(
      'response',
      (response) =>
        response.status() >= 400 &&
        problems.push(`http ${response.status()} ${response.url()}`),
    );

    current = page;
    pages.push(page);
    return page;
  }

  async function check(title, action) {
    step = title;
    await action();
    console.log('ok  ', title);
  }

  try {
    await test({ openPage, check });

    if (pageErrors.length > 0) {
      step = 'no uncaught page errors';
      throw new Error(pageErrors.join(' | '));
    }
  } catch (error) {
    console.log('FAIL', step, '-', error.message.split('\n')[0]);
    // What it was waiting for
    console.log(error.message.split('\n').slice(1, 8).join('\n'));
    console.log('     url:', current?.url());
    // Every page still open: the one that failed need not be the last opened
    for (const [index, page] of pages.entries()) {
      const suffix = index === 0 ? '' : `-${index + 1}`;

      await page
        .screenshot({ path: `${OUTPUT_DIR}/${name}-failure${suffix}.png` })
        .catch(() => {});
    }
    process.exitCode = 1;
    fs.writeFileSync(`${OUTPUT_DIR}/${name}-trace.log`, trace.join('\n'));
  }

  const counts = new Map();
  for (const problem of problems.concat(
    pageErrors.map((e) => 'page error: ' + e),
  )) {
    const key = problem.slice(0, 240);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (counts.size > 0) {
    console.log('--- browser messages');
    for (const [key, count] of [...counts].slice(0, 30))
      console.log(`  ${count}x ${key}`);
  }

  await browser.close();
}

async function register(page, { email, password }) {
  await page.goto(BASE + '/register', { waitUntil: 'networkidle' });
  const inputs = page.locator('form input:not([type=checkbox])');
  const values = [email, password, password];
  for (let i = 0; i < values.length; i++) await inputs.nth(i).fill(values[i]);
  await page.getByRole('checkbox', { name: /agree/i }).check();
  await page.getByRole('button', { name: /create account/i }).click();
  await page.waitForURL(/finish-registration|login/, { timeout: 60000 });
}

async function logIn(page, { email, password }) {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.locator('input[autocomplete=current-password]').fill(password);
  await page.getByRole('button', { name: /^log in$/i }).click();
  await page.waitForURL(/\/pages\//, { timeout: 60000 });
}

async function expectNotes(page, notes) {
  for (const note of notes) {
    // Not an exact match: someone's cursor label may be inside the note
    await page.getByText(note).first().waitFor({ timeout: 60000 });
  }
}

// Page updates go to the server over the page's own WebSocket, and the server
// writes them to the database before it answers. So a page is done saving when
// something was sent and the socket then stayed quiet for a moment: no
// guessing how long a note takes. Every page opened by run() is watched.
function watchSaves(page) {
  const saves = { sent: 0, lastFrame: Date.now() };

  page.saves = saves;
  page.on('websocket', (socket) => {
    // Not the other sockets (notifications and the like)
    if (!socket.url().includes('/page:')) {
      return;
    }

    socket.on('framesent', () => {
      saves.sent++;
      saves.lastFrame = Date.now();
    });
    socket.on('framereceived', () => {
      saves.lastFrame = Date.now();
    });
  });
}

// `sentBefore` is page.saves.sent from before the change was made
async function waitUntilSaved(page, sentBefore, quietMs = 1000) {
  const deadline = Date.now() + 30000;

  while (
    page.saves.sent === sentBefore ||
    Date.now() - page.saves.lastFrame < quietMs
  ) {
    if (Date.now() > deadline) {
      throw new Error('The page did not finish saving');
    }

    await page.waitForTimeout(100);
  }
}

async function createNote(page, x, y, text) {
  const sentBefore = page.saves.sent;

  // One double click makes the note and leaves it ready to type in
  await page.mouse.dblclick(x, y);
  await page.waitForFunction(() =>
    document.activeElement?.matches(
      '.note-frame .ProseMirror[contenteditable="true"]',
    ),
  );
  await page.keyboard.type(text, { delay: 20 });
  // Until the update was sent and the server wrote it to the database
  await waitUntilSaved(page, sentBefore);
}

// Drags from the arrow handle of the note showing `from` toward a point of the
// screen, and lets go there (with Ctrl held if `ctrl`). Texts are looked up
// inside the canvas, so the sidebar's page titles cannot be mistaken for notes.
async function dragArrowTo(page, from, target, { ctrl = false } = {}) {
  const world = page.locator('.display-world');
  const fromNote = world.getByText(from, { exact: true }).first();

  await fromNote.click();
  await page.waitForTimeout(400);

  const a = await fromNote.boundingBox();
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;

  // The four handles sit around the note: use the one facing the target
  const handles = await page.locator('.note-arrow-handle').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }),
  );
  const facing = (h) =>
    (h.x - ax) * (target.x - ax) + (h.y - ay) * (target.y - ay);
  const handle = handles.sort((h1, h2) => facing(h2) - facing(h1))[0];

  if (handle == null) {
    throw new Error(`No arrow handle on the note "${from}"`);
  }

  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  for (let step = 1; step <= 12; step++) {
    await page.mouse.move(
      handle.x + ((target.x - handle.x) * step) / 12,
      handle.y + ((target.y - handle.y) * step) / 12,
    );
    await page.waitForTimeout(30);
  }
  if (ctrl) {
    await page.keyboard.down('Control');
  }
  await page.mouse.up();
  if (ctrl) {
    await page.keyboard.up('Control');
  }
  await page.waitForTimeout(700);
}

// An arrow from the note showing `from` to the one showing `to`
async function createArrow(page, from, to) {
  const b = await page
    .locator('.display-world')
    .getByText(to, { exact: true })
    .first()
    .boundingBox();

  await dragArrowTo(page, from, {
    x: b.x + b.width / 2,
    y: b.y + b.height / 2,
  });
}

module.exports = {
  BASE,
  createArrow,
  createNote,
  dragArrowTo,
  expectNotes,
  logIn,
  readState,
  register,
  run,
  waitUntilSaved,
  writeState,
};
