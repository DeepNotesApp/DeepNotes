// Temporary: records every focus change while notes are made on a phone
const { chromium, webkit, devices } = require('playwright');
const { logIn, register } = require('./lib');

function instrument() {
  Object.defineProperty(navigator, 'platform', { get: () => 'iPhone' });
  window.__log = [];
  const t0 = () => Math.round(performance.now());
  const name = (el) =>
    !el || !el.tagName
      ? String(el)
      : `${el.tagName}.${String(el.className).split(' ').slice(0, 3).join('.')}` +
        (el.getAttribute('contenteditable') != null
          ? `[ce=${el.getAttribute('contenteditable')}]`
          : '');
  const log = (text) => window.__log.push(`${t0()} ${text}`);

  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (...args) {
    const style = getComputedStyle(this);
    const before = `connected=${this.isConnected} visibility=${style.visibility} display=${style.display} rects=${this.getClientRects().length} event=${window.event?.type}`;
    focus.apply(this, args);
    log(
      `focus() ${name(this)} ${before} -> active=${name(document.activeElement)}`,
    );
  };
  const blur = HTMLElement.prototype.blur;
  HTMLElement.prototype.blur = function () {
    log(`blur() ${name(this)} ${new Error().stack.split('\n')[2]?.trim()}`);
    blur.apply(this);
  };
  const remove = Element.prototype.remove;
  Element.prototype.remove = function () {
    if (this.tagName === 'INPUT')
      log(`remove stand-in, active=${name(document.activeElement)}`);
    remove.apply(this);
  };
  for (const type of ['focusin', 'focusout', 'click'])
    document.addEventListener(type, (e) => log(`${type} ${name(e.target)}`), true);
}

const account = {
  email: `diag-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};

async function doubleTap(page, x, y, label) {
  await page.evaluate(() => (window.__log = []));
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(60);
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(2500);
  const result = await page.evaluate(() => ({
    log: window.__log,
    notes: document.querySelectorAll('.note-frame').length,
    active: `${document.activeElement?.tagName} ${document.activeElement?.className}`,
  }));
  console.log(`=== ${label}: notes=${result.notes} active=${result.active}`);
  for (const line of result.log) console.log('   ', line);
}

(async () => {
  for (const [engine, type] of [['webkit', webkit], ['chromium', chromium]]) {
    console.log(`######## ${engine}`);
    const browser = await type.launch();
    try {
      const context = await browser.newContext(devices['iPhone 15']);
      await context.addInitScript(instrument);
      const page = await context.newPage();
      page.on('pageerror', (e) => console.log('pageerror', e.message));
      const user = { ...account, email: engine + account.email };
      await register(page, user);
      await logIn(page, user);
      await page.locator('.display-world').first().waitFor({ state: 'attached', timeout: 60000 });
      await page.waitForTimeout(5000);
      await doubleTap(page, 200, 200, 'first note on the empty page');
      await doubleTap(page, 200, 400, 'second note');
      await doubleTap(page, 100, 300, 'third note');
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForTimeout(5000);
      await doubleTap(page, 250, 500, 'first note after a reload');
      await doubleTap(page, 250, 150, 'second note after a reload');
      await page.screenshot({ path: `/output/diag-${engine}.png` });
    } catch (error) {
      console.log('FAILED', error.message.slice(0, 600));
    }
    await browser.close();
  }
})();
