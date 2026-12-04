// Shared helpers for the browser tests. Each test is a list of named steps; any
// failed step or uncaught page error fails the run.
const fs = require('fs');
const { chromium } = require('playwright');

// E2E_BASE points the test at a deployed copy (staging)
const BASE = process.env.E2E_BASE ?? 'http://localhost:3003';
const OUTPUT_DIR = process.env.E2E_OUTPUT_DIR ?? '/output';
const STATE_FILE = OUTPUT_DIR + '/state.json';

const readState = () => JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
const writeState = (state) =>
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));

async function run(name, test) {
  const browser = await chromium.launch();
  const pageErrors = [];
  const problems = [];
  let current;
  let step = 'start';
  const trace = [];
  const note = (text) => trace.push(`${new Date().toISOString()} ${text}`);

  async function openPage(prepare, contextOptions) {
    const context = await browser.newContext({
      viewport: { width: 1400, height: 900 },
      ...contextOptions,
    });
    await prepare?.(context);
    const page = await context.newPage();

    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (m) => note(`console.${m.type()} ${m.text()}`));
    page.on(
      'framenavigated',
      (f) => f === page.mainFrame() && note(`navigated ${f.url()}`),
    );
    page.on('websocket', (ws) => {
      note(`ws open ${ws.url()}`);
      ws.on('close', () => note(`ws close ${ws.url()}`));
      ws.on('socketerror', (e) => note(`ws error ${ws.url()} ${e}`));
    });
    page.on(
      'console',
      (message) =>
        message.type() === 'error' &&
        problems.push('console: ' + message.text()),
    );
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
    console.log('     url:', current?.url());
    await current
      ?.screenshot({ path: `${OUTPUT_DIR}/${name}-failure.png` })
      .catch(() => {});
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
  const values = [email, 'Browser Tester', password, password];
  for (let i = 0; i < values.length; i++) await inputs.nth(i).fill(values[i]);
  await page.locator('form .q-checkbox').first().click();
  await page.getByRole('button', { name: /create account/i }).click();
  await page.waitForURL(/finish-registration|login/, { timeout: 60000 });
}

async function logIn(page, { email, password }) {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.locator('input[autocomplete=current-password]').fill(password);
  await page.getByRole('button', { name: /^login$/i }).click();
  await page.waitForURL(/\/pages\//, { timeout: 60000 });
}

async function expectNotes(page, notes) {
  for (const note of notes) {
    // Not an exact match: someone's cursor label may be inside the note
    await page.getByText(note).first().waitFor({ timeout: 60000 });
  }
}

async function createNote(page, x, y, text) {
  // The first double click creates the note, the second one starts editing it
  await page.mouse.dblclick(x, y);
  await page.waitForTimeout(1500);
  await page.mouse.dblclick(x, y);
  await page.waitForTimeout(800);
  await page.keyboard.type(text, { delay: 20 });
  // Long enough for the update to be sent and flushed to the database
  await page.waitForTimeout(7000);
}

// Drags from the arrow handle of the note showing `from` toward the note showing
// `to`. Texts are looked up inside the canvas, so the sidebar's page titles
// cannot be mistaken for notes.
async function createArrow(page, from, to) {
  const world = page.locator('.display-world');
  const fromNote = world.getByText(from, { exact: true }).first();

  await fromNote.click();
  await page.waitForTimeout(400);

  const a = await fromNote.boundingBox();
  const b = await world.getByText(to, { exact: true }).first().boundingBox();
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;
  const bx = b.x + b.width / 2;
  const by = b.y + b.height / 2;

  // The four handles sit around the note: use the one facing the target
  const handles = await page.locator('.note-arrow-handle').evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }),
  );
  const facing = (h) => (h.x - ax) * (bx - ax) + (h.y - ay) * (by - ay);
  const handle = handles.sort((h1, h2) => facing(h2) - facing(h1))[0];

  if (handle == null) {
    throw new Error(`No arrow handle on the note "${from}"`);
  }

  await page.mouse.move(handle.x, handle.y);
  await page.mouse.down();
  for (let step = 1; step <= 12; step++) {
    await page.mouse.move(
      handle.x + ((bx - handle.x) * step) / 12,
      handle.y + ((by - handle.y) * step) / 12,
    );
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  await page.waitForTimeout(700);
}

module.exports = {
  BASE,
  createArrow,
  createNote,
  expectNotes,
  logIn,
  readState,
  register,
  run,
  writeState,
};
