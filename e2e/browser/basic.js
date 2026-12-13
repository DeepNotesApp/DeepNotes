// Register, log in, write notes, and read them back after a reload and from a
// second browser.
const {
  BASE,
  createArrow,
  createNote,
  dragArrowTo,
  expectNotes,
  logIn,
  run,
  waitUntilSaved,
  writeState,
} = require('./lib');

const account = {
  email: `browser-${Date.now()}@example.com`,
  password: 'Vq7#mZt!pL2&xRw9-correct-horse',
};
const notes = ['First note ' + Date.now(), 'Second note ' + Date.now()];

run('basic', async ({ openPage, check }) => {
  let page = await openPage();

  await check(
    'old download links explain that only the web app remains',
    async () => {
      await page.goto(BASE + '/download', { waitUntil: 'networkidle' });
      await page.getByText('DeepNotes is now web only').waitFor();
    },
  );

  await check('pricing page renders', async () => {
    await page.goto(BASE + '/pricing', { waitUntil: 'networkidle' });
    await page.getByText('Pricing Plans').waitFor();
    await page.getByText('US$5', { exact: true }).waitFor();
  });

  await check('register', async () => {
    await page.goto(BASE + '/register', { waitUntil: 'networkidle' });
    const inputs = page.locator('form input:not([type=checkbox])');
    const values = [account.email, account.password, account.password];
    for (let i = 0; i < values.length; i++) await inputs.nth(i).fill(values[i]);
    await page.getByRole('checkbox', { name: /agree/i }).check();
    await page.getByRole('button', { name: /create account/i }).click();
    await page.waitForURL(/finish-registration|login/, { timeout: 60000 });
  });

  await check('log in and open the first page', async () => {
    await logIn(page, account);
    await page
      .locator('.display-world')
      .first()
      .waitFor({ state: 'attached', timeout: 60000 });
    await page.waitForTimeout(5000);
  });

  await check('write a note', async () => {
    await createNote(page, 800, 450, notes[0]);
    await expectNotes(page, [notes[0]]);
  });

  await check('the note survives a reload', async () => {
    await page.reload({ waitUntil: 'networkidle' });
    await expectNotes(page, [notes[0]]);
  });

  await check('write a second note on the reopened page', async () => {
    await createNote(page, 450, 250, notes[1]);
    await page.reload({ waitUntil: 'networkidle' });
    await expectNotes(page, notes);
  });

  const world = () => page.locator('.display-world');
  const countOf = async (locator) => locator.count();

  await check(
    'an arrow joins the two notes and survives a reload',
    async () => {
      const sentBefore = page.saves.sent;
      await createArrow(page, notes[0], notes[1]);
      await waitUntilSaved(page, sentBefore);
      await world()
        .locator('.display-arrow')
        .first()
        .waitFor({ state: 'attached' });

      await page.reload({ waitUntil: 'networkidle' });
      await expectNotes(page, notes);
      await world()
        .locator('.display-arrow')
        .first()
        .waitFor({ state: 'attached' });
    },
  );

  await check(
    'deleting a note takes its arrow with it, and undo brings both back',
    async () => {
      await world().getByText(notes[0], { exact: true }).first().click();
      await page.waitForTimeout(400);

      let sentBefore = page.saves.sent;
      await page.keyboard.press('Delete');
      await waitUntilSaved(page, sentBefore);

      await page.waitForFunction(
        (text) =>
          !document.querySelector('.display-world')?.textContent.includes(text),
        notes[0],
        { timeout: 15000 },
      );
      if ((await countOf(world().locator('.display-arrow'))) !== 0) {
        throw new Error('The arrow stayed after its note was deleted');
      }

      sentBefore = page.saves.sent;
      await page.keyboard.press('Control+KeyZ');
      await waitUntilSaved(page, sentBefore);

      await expectNotes(page, notes);
      await world()
        .locator('.display-arrow')
        .first()
        .waitFor({ state: 'attached' });
    },
  );

  const centerOf = async (text) => {
    const box = await world()
      .getByText(text, { exact: true })
      .first()
      .boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  await check(
    'dragging a note moves it, and the new place survives a reload',
    async () => {
      // Where the second note is from the first, before and after the drag
      const offset = async () => {
        const [a, b] = [await centerOf(notes[0]), await centerOf(notes[1])];
        return { x: b.x - a.x, y: b.y - a.y };
      };

      await world().getByText(notes[1], { exact: true }).first().click();
      await page.waitForTimeout(400);

      const before = await offset();
      const from = await centerOf(notes[1]);
      const sentBefore = page.saves.sent;

      // Only sideways, so the vertical offset is left to read the zoom from
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x + 100, from.y, { steps: 10 });
      await page.mouse.move(from.x + 200, from.y, { steps: 10 });
      await page.mouse.up();
      await waitUntilSaved(page, sentBefore);

      const dragged = await offset();
      if (Math.abs(dragged.x - before.x - 200) > 30) {
        throw new Error(
          `The note moved ${dragged.x - before.x}px instead of about 200px`,
        );
      }

      // The page is fitted to the screen again on load, so the zoom may differ:
      // what must hold is that both axes scaled by the same factor
      await page.reload({ waitUntil: 'networkidle' });
      await expectNotes(page, notes);
      await page.waitForTimeout(1500);

      const reloaded = await offset();
      const ratioX = reloaded.x / dragged.x;
      const ratioY = reloaded.y / dragged.y;

      if (Math.abs(ratioX / ratioY - 1) > 0.1) {
        throw new Error(
          `The note went back after the reload: ${JSON.stringify({
            before,
            dragged,
            reloaded,
          })}`,
        );
      }
    },
  );

  await check(
    'undoing a drag puts the note back, and redo moves it again',
    async () => {
      // Where the second note is from the first: unchanged by the zoom's scale
      const offsetX = async () =>
        (await centerOf(notes[1])).x - (await centerOf(notes[0])).x;

      await world().getByText(notes[1], { exact: true }).first().click();
      await page.waitForTimeout(400);

      const before = await offsetX();
      const from = await centerOf(notes[1]);
      let sentBefore = page.saves.sent;

      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x + 60, from.y, { steps: 6 });
      await page.mouse.move(from.x + 120, from.y, { steps: 6 });
      await page.mouse.up();
      await waitUntilSaved(page, sentBefore);

      const moved = await offsetX();
      if (Math.abs(moved - before - 120) > 30) {
        throw new Error(
          `The note moved ${moved - before}px instead of about 120px`,
        );
      }

      sentBefore = page.saves.sent;
      await page.keyboard.press('Control+KeyZ');
      await waitUntilSaved(page, sentBefore);

      const undone = await offsetX();
      if (Math.abs(undone - before) > 5) {
        throw new Error(
          `Undo left the note ${undone - before}px from where it was`,
        );
      }

      sentBefore = page.saves.sent;
      await page.keyboard.press('Control+KeyY');
      await waitUntilSaved(page, sentBefore);

      const redone = await offsetX();
      if (Math.abs(redone - moved) > 5) {
        throw new Error(
          `Redo left the note ${redone - moved}px from where it was moved`,
        );
      }
    },
  );

  await check('duplicating a note with Ctrl+D survives a reload', async () => {
    const copies = () => world().getByText(notes[1], { exact: true }).count();

    await world().getByText(notes[1], { exact: true }).first().click();
    await page.waitForTimeout(400);

    const sentBefore = page.saves.sent;
    await page.keyboard.press('Control+KeyD');
    await waitUntilSaved(page, sentBefore);

    if ((await copies()) !== 2) {
      throw new Error(`Expected 2 notes saying "${notes[1]}"`);
    }

    await page.reload({ waitUntil: 'networkidle' });
    await expectNotes(page, notes);
    await page.waitForTimeout(1500);

    if ((await copies()) !== 2) {
      throw new Error('The copy did not survive the reload');
    }

    // Take the copy away again: the notes are read back from a second browser
    // below, and a clone has the same text
    const undoneBefore = page.saves.sent;
    await world().getByText(notes[1], { exact: true }).last().click();
    await page.waitForTimeout(400);
    await page.keyboard.press('Delete');
    await waitUntilSaved(page, undoneBefore);

    if ((await copies()) !== 1) {
      throw new Error('Deleting the copy left a wrong number of notes');
    }
  });

  await check(
    'an arrow let go on the empty canvas with Ctrl makes a new note joined to it',
    async () => {
      const text = 'Ctrl note ' + Date.now();
      const count = (selector) => countOf(world().locator(selector));
      const before = {
        arrows: await count('.display-arrow'),
        notes: await count('.note-frame'),
      };

      // Below both notes, where nothing is
      const box = await world()
        .getByText(notes[1], { exact: true })
        .first()
        .boundingBox();
      const viewport = page.viewportSize();
      const empty = {
        x: box.x + box.width / 2,
        y: Math.min(box.y + box.height + 220, (viewport?.height ?? 800) - 80),
      };

      const sentBefore = page.saves.sent;
      await dragArrowTo(page, notes[1], empty, { ctrl: true });
      await page.waitForTimeout(800);

      // The new note is being edited
      await page.keyboard.type(text, { delay: 20 });
      await waitUntilSaved(page, sentBefore);

      if ((await count('.note-frame')) !== before.notes + 1) {
        throw new Error('Letting go with Ctrl did not make exactly one note');
      }
      if ((await count('.display-arrow')) !== before.arrows + 1) {
        throw new Error('The new note was not joined by an arrow');
      }

      await page.reload({ waitUntil: 'networkidle' });
      await expectNotes(page, [...notes, text]);
      if ((await count('.display-arrow')) !== before.arrows + 1) {
        throw new Error('The arrow to the new note did not survive a reload');
      }

      // Take it away again: the next checks read the page as it was
      await world().getByText(text, { exact: true }).first().click();
      await page.waitForTimeout(400);
      const deleteSent = page.saves.sent;
      await page.keyboard.press('Delete');
      await waitUntilSaved(page, deleteSent);
    },
  );

  const pageUrl = page.url();
  await page.context().close();
  page = await openPage();

  await check('a second browser logs in and reads both notes', async () => {
    await logIn(page, account);
    await expectNotes(page, notes);
  });

  await check('wrong passwords are rejected', async () => {
    const other = await openPage();
    await other.goto(BASE + '/login', { waitUntil: 'networkidle' });
    await other.getByRole('textbox', { name: 'Email' }).fill(account.email);
    await other
      .locator('input[autocomplete=current-password]')
      .fill(account.password + 'x');
    await other.getByRole('button', { name: /^log in$/i }).click();
    await other
      .getByText(/incorrect email or password/i)
      .first()
      .waitFor({ timeout: 60000 });
  });

  writeState({ account, notes, pageUrl });
});
