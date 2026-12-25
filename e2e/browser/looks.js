// Photographs the interface, to compare a branch with another: every public
// page, the app's menus, panels and dialogs, on a desktop and on a phone. It
// checks nothing: a view it cannot reach is reported and the rest goes on.
//   E2E_LOOKS=1 bash e2e/run.sh      (pictures in e2e/output/looks)
const fs = require('fs');
const { devices } = require('playwright');
const {
  createArrow,
  createNote,
  logIn,
  register,
  run,
  BASE,
} = require('./lib');

const OUTPUT = (process.env.E2E_OUTPUT_DIR ?? '/output') + '/looks';
const account = {
  email: `looks-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};

run('looks', async ({ openPage }) => {
  fs.mkdirSync(OUTPUT, { recursive: true });
  let page;
  let prefix = '';

  async function look(name, action, { fullPage = false, reset = true } = {}) {
    try {
      page.setDefaultTimeout(5000);
      await action?.();
      await page.waitForTimeout(500);
      await page.screenshot({
        path: `${OUTPUT}/${prefix}${name}.png`,
        fullPage,
        animations: 'disabled',
      });
      console.log('ok  ', prefix + name);
    } catch (error) {
      console.log('MISS', prefix + name, error.message.split('\n')[0]);
      await page
        .screenshot({ path: `${OUTPUT}/${prefix}${name}-MISS.png` })
        .catch(() => {});
    }
    if (reset) {
      await page.keyboard.press('Escape').catch(() => {});
      await page.waitForTimeout(350);
    }
    page.setDefaultTimeout(60000);
  }

  const button = (name) =>
    page.getByRole('button', { name, exact: true }).first();
  const visit = (path) => page.goto(BASE + path, { waitUntil: 'networkidle' });
  const dialog = () => page.getByRole('dialog').last();
  const closeDialogs = async () => {
    for (let i = 0; i < 3 && (await page.getByRole('dialog').count()); i++) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
    }
  };

  async function publicPages() {
    for (const path of [
      '/',
      '/pricing',
      '/compare',
      '/limits',
      '/download',
      '/whitepaper',
      '/articles/comparing-obsidian',
      '/privacy-policy',
      '/login',
      '/register',
      '/nothing-here',
    ]) {
      const name = path.slice(1).replaceAll('/', '-') || 'home';
      await look(name, () => visit(path));
      await look(`${name}-scrolled`, () =>
        page.evaluate(() => window.scrollTo(0, 900)),
      );
    }
  }

  // Public pages, on a desktop, light and dark

  for (const colorScheme of ['light', 'dark']) {
    page = await openPage(undefined, { colorScheme });
    prefix = `${colorScheme}-`;
    await publicPages();
    await look('plan-tooltip', async () => {
      await visit('/pricing');
      await page.locator('.features .help').first().hover();
    });
    await page.context().close();
  }

  // Every control, side by side

  page = await openPage(undefined, {
    colorScheme: 'light',
    viewport: { width: 1600, height: 2000 },
  });
  prefix = 'kit-';
  await look('controls', () => visit('/ui-kit.html'));
  await page.context().close();

  // On a phone

  page = await openPage(undefined, {
    ...devices['iPhone 15'],
    colorScheme: 'light',
  });
  prefix = 'phone-';
  await publicPages();
  await look('menu', async () => {
    await visit('/');
    await page.locator('.home-header button').last().click();
  });
  await look('contents', async () => {
    await visit('/whitepaper');
    await page.locator('.home-header button').first().click();
  });
  await page.context().close();

  // The app

  page = await openPage(undefined, { colorScheme: 'dark' });
  prefix = 'app-';
  await register(page, account);
  await logIn(page, account);
  await page.locator('.display-world').first().waitFor({ state: 'attached' });
  await page.waitForTimeout(3000);
  await look('page');
  await createNote(page, 560, 350, 'First note');
  await page.keyboard.press('Escape');
  await createNote(page, 800, 600, 'Second note');
  await page.keyboard.press('Escape');
  await createArrow(page, 'First note', 'Second note').catch(() => {});

  const world = page.locator('.display-world');
  const empty = () => page.mouse.click(420, 750);
  const panel = async () => {
    if (!(await page.locator('.right-sidebar').isVisible())) {
      await button('Properties').click();
    }
  };

  await look('arrow-panel', panel, { reset: false });
  await look('select-open', () => page.getByRole('combobox').first().click());
  await look(
    'note-panel',
    async () => {
      await world.getByText('First note').first().click();
    },
    { reset: false },
  );
  await look(
    'note-panel-below',
    () =>
      page
        .locator('.right-sidebar .content')
        .evaluate((e) => (e.scrollTop = 9999)),
    { reset: false },
  );
  await look('export-menu', () => button('Export').click());
  await look('color-menu', () => page.locator('.color-picker').click());
  await look('new-page-menu', () => button('More options').click());
  await look('combobox', () => page.getByLabel('Width').first().click());
  await empty();
  await look('page-panel', undefined, { reset: false });
  await look(
    'page-panel-below',
    () =>
      page
        .locator('.right-sidebar .content')
        .evaluate((e) => (e.scrollTop = 9999)),
    { reset: false },
  );
  await look('account-menu', () => button('Account').click());
  await look('notifications', () => button('Notifications').click());
  await look('tooltip', () => button('Undo').hover());
  await look('sidebar-closed', () => button('Sidebar').click(), {
    reset: false,
  });
  await button('Sidebar').click();
  await look('section-menu', () =>
    page.locator('.section-menu').first().click(),
  );
  await look('page-menu', async () => {
    await page.locator('.page-options').first().hover({ force: true });
    await page.locator('.page-options').first().click({ force: true });
  });

  // Dialogs

  for (const [name, open] of [
    ['screenshot-dialog', () => button('Take screenshot').click()],
    [
      'feedback-dialog',
      async () => {
        await button('Account').click();
        await page.getByText('Give feedback').click();
      },
    ],
    ['group-settings', () => button('Group settings').click()],
  ]) {
    await look(name, open, { reset: false });
    if (name === 'group-settings') {
      await look(
        'group-pages',
        () => dialog().getByText('Pages', { exact: true }).click(),
        { reset: false },
      );
    }
    await closeDialogs();
  }

  await look(
    'pages-settings',
    () => page.getByText('Groups and invitations').click(),
    { reset: false },
  );
  for (const tab of ['Groups', 'Join invitations', 'Join requests']) {
    await look(
      `pages-settings-${tab}`,
      () => dialog().getByText(tab, { exact: true }).click(),
      { reset: false },
    );
  }
  await closeDialogs();

  await world.getByText('First note').first().click();
  await look('link-dialog', () => page.keyboard.press('Control+KeyK'), {
    reset: false,
  });
  await look('new-page-dialog', () => button('New page').click(), {
    reset: false,
  });
  await look(
    'new-page-group-options',
    () => dialog().getByRole('combobox').first().click(),
    { reset: false },
  );
  await look(
    'new-page-new-group',
    () => page.getByRole('option').first().click(),
    { reset: false },
  );
  await closeDialogs();

  await look('move-page', async () => {
    await empty();
    await button('Move page').click();
  });
  await closeDialogs();
  await look('delete-page', () => button('Delete page').click());
  await closeDialogs();

  // Editing

  await look(
    'editing',
    async () => {
      await world.getByText('First note').first().dblclick();
    },
    { reset: false },
  );
  await look('image-dialog', () => page.keyboard.press('Alt+Shift+KeyI'), {
    reset: false,
  });
  await closeDialogs();
  await look('video-dialog', () => page.keyboard.press('Alt+Shift+KeyY'), {
    reset: false,
  });
  await closeDialogs();
  await look(
    'table',
    async () => {
      await world.getByText('First note').first().dblclick();
      await page.keyboard.press('Alt+Shift+KeyT');
    },
    { reset: false },
  );
  await look(
    'table-menu',
    () => page.locator('.ProseMirror td').first().click({ button: 'right' }),
    { reset: false },
  );
  await look('table-submenu', () =>
    page.getByText('Column', { exact: true }).hover(),
  );
  await look('math', async () => {
    await world.getByText('Second note').first().dblclick();
    await page.keyboard.press('Control+KeyM');
    await page.waitForTimeout(500);
    await page.locator('.inline-math').first().click();
  });
  await look('narrow', async () => {
    await page.setViewportSize({ width: 900, height: 700 });
    await page.waitForTimeout(500);
  });
  await look('toolbar-menu', () =>
    page.locator('.format-toolbar .pill button').last().click(),
  );
  await page.setViewportSize({ width: 1400, height: 900 });

  // The account

  await look('account', () => visit('/account/general'), { reset: false });
  await look('account-delete', () => button('Delete account').click(), {
    reset: false,
  });
  await closeDialogs();
  await look('security', () => visit('/account/security'), { reset: false });
  await look(
    'password-error',
    async () => {
      await page
        .locator('input[autocomplete=current-password]')
        .first()
        .fill('x');
      await page
        .locator('input[autocomplete=new-password]')
        .first()
        .fill('abc');
      await page.locator('input[autocomplete=new-password]').nth(1).fill('abc');
      await button('Change password').click();
    },
    { reset: false },
  );
  await look('two-factor', async () => {
    await page
      .getByRole('button', { name: /two-factor|enable/i })
      .first()
      .click();
  });
  await closeDialogs();
  await look('billing', () => visit('/account/billing'));

  await page.context().close();

  // The app on a phone

  page = await openPage(undefined, {
    ...devices['iPhone 15'],
    colorScheme: 'light',
  });
  prefix = 'phone-app-';
  await logIn(page, account);
  await page.waitForTimeout(4000);
  await look('page', undefined, { reset: false });
  await look('left', () => button('Sidebar').click(), { reset: false });
  await look(
    'settings',
    () => page.getByText('Groups and invitations').click(),
    { reset: false },
  );
  await closeDialogs();
  await look('left-closed', () => page.mouse.click(380, 400), { reset: false });
  await look('right', () => button('Properties').click(), { reset: false });
  await look('group-settings', () => button('Group settings').click(), {
    reset: false,
  });
  await closeDialogs();
  await look('account', () => visit('/account/general'), { reset: false });
});
