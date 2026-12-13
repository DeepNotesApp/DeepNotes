// A page is opened whenever it may be shown, which can happen many times: what
// it loaded must be kept
import { describe, expect, it, vi } from 'vitest';

import { createRealPage } from './support/real-page';

/** A page whose content arrives when `open` runs. */
function unloadedPage() {
  const context = createRealPage({ unloaded: true });
  const { page } = context;

  const setup = vi.fn(async () => page.collab.reset());
  page.collab.setup = setup;

  // There are no views here to say that a note is shown
  const observed = vi.spyOn(page.elems, 'setup');

  return { ...context, setup, observed };
}

describe('opening a page', () => {
  it('loads it once, and keeps the undo history when opened again', async () => {
    const { page, addNotes, setup, observed } = unloadedPage();

    await page.open();
    addNotes(1);
    for (const note of page.root.react.notes) note.react.loaded = true;

    page.close('password');
    expect(page.status).toBe('password');

    await page.open();

    expect(page.status).toBe('success');
    expect(setup).toHaveBeenCalledOnce();
    expect(observed).toHaveBeenCalledOnce();
    expect(page.undoRedo.undoManager?.undoStack.length).toBeGreaterThan(0);
  });

  it('shows an error when it cannot be loaded, instead of spinning', async () => {
    const { page } = unloadedPage();
    page.collab.setup = async () => {
      throw new Error('The page could not be read.');
    };

    await page.open();

    expect(page.status).toBe('error');
    expect(page.loading).toBe(false);
    expect(page.errorMessage).toBeTruthy();

    await page.open();

    expect(page.status).toBe('error');
  });

  it('stays closed when it is closed while loading', async () => {
    const { page } = unloadedPage();
    let arrive = () => {};
    page.collab.setup = () =>
      new Promise<void>((resolve) => {
        arrive = () => {
          page.collab.reset();
          resolve();
        };
      });

    const opening = page.open();
    page.close('unauthorized');
    arrive();
    await opening;

    expect(page.status).toBe('unauthorized');
  });
});
