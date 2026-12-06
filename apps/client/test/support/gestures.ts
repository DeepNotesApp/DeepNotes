/**
 * Scenarios of what the pointer does on a real page: dragging notes, making
 * arrows. Like `scenarios.ts`, they run on any version of the canvas: the few
 * places where versions differ in how a gesture ends are the adapters at the
 * top (`drop`, `endOn`, `endInNewNote`), written as what the views do.
 *
 * `listenPointerEvents` must be mocked to call `listen` (see the spec).
 */
import { Vec2 } from '@stdlib/misc';

import { createRealPage } from './real-page';
import type { Step } from './scenarios';
import { attempt, holderOf, place, recorder } from './scenarios';

/** What the mocked `listenPointerEvents` was last given. */
export const pointer: { options?: any } = {};

const ev = (x: number, y: number, init: object = {}) =>
  ({ clientX: x, clientY: y, pointerType: 'mouse', ...init }) as PointerEvent;

/** A drawn page: the containers have the screen rects put in `rects`. */
function drawnPage(options: { role?: string } = {}) {
  const rects: Record<string, [number, number, number, number]> = {
    '.display-page': [0, 0, 800, 600],
  };
  const rectOf = (selector: string) => {
    const r = rects[selector];

    return r == null
      ? null
      : ({
          getBoundingClientRect: () =>
            ({ left: r[0], top: r[1], right: r[2], bottom: r[3] }) as DOMRect,
        } as unknown as HTMLElement);
  };
  const r = createRealPage({
    ...options,
    dom: {
      query: (selector: string) => rectOf(selector) as any,
      queryAll: (selector: string) =>
        [rectOf(selector)].filter((e) => e) as any,
    },
  });

  return { r, rects };
}

/** The drop onto a note, whichever way the version offers it. */
async function drop(page: any, parent: any, index?: number) {
  if (page.dragging.drop != null) {
    await page.dragging.drop(parent, index);
  } else {
    await page.dropping.perform(parent, index);
  }
}

/** The end of an arrow on a note, as the link zones do it. */
function endOn(page: any, note: any, anchor: any) {
  const creation = page.arrowCreation;

  if (creation.aim != null) {
    creation.aim({ note, anchor });
  } else {
    const fake = creation.fakeArrow.react;

    fake.collab[`${fake.looseEndpoint}Anchor`] = anchor;
    fake.collab[fake.looseEndpoint] = note.id;
  }

  return creation.finish({ note, anchor });
}

/** The end of an arrow with Ctrl on a region, as the views do it. */
async function endInNewNote(page: any, region: any, worldPos: Vec2) {
  const creation = page.arrowCreation;

  if (creation.finishInNewNote != null) {
    await creation.finishInNewNote({ region, worldPos });
  } else {
    creation.active = false;

    const note = await page.creation.create({ region, worldPos, edit: false });

    if (note != null) {
      creation.finish({ note, anchor: null });
      page.selection.set(note);
    }
  }
}

function fakeArrow(page: any) {
  const react = page.arrowCreation.fakeArrow.react;

  return {
    active: page.arrowCreation.active,
    source: react.collab.source ? 'a note' : '',
    target: react.collab.target ? 'a note' : '',
    sourceAnchor: react.collab.sourceAnchor,
    targetAnchor: react.collab.targetAnchor,
  };
}

function dragState(page: any) {
  return {
    active: page.dragging.active,
    dropRegionId: page.dragging.dropRegionId ?? null,
    dropIndex: page.dragging.dropIndex ?? null,
  };
}

export const gestures: Record<string, () => Promise<Step[]>> = {
  async 'dragging into a container and out of it'() {
    const { r, rects } = drawnPage();
    const rec = recorder(r);
    const [holder, a, b] = place(r, [
      { x: 0, y: 0 },
      { x: 300, y: 200 },
      { x: 320, y: 220 },
    ]);

    rects[`#note-${holder.id} .note-container-frame`] = [500, 300, 700, 500];
    holderOf(holder);

    r.page.selection.set(a, b);
    r.page.undoRedo.resetCapturing();
    r.page.dragging.start({ note: a, event: ev(0, 0) });
    await pointer.options.dragStart();
    pointer.options.dragUpdate(ev(30, 40));
    rec.record('dragged a and b by 30,40');
    rec.steps.push({ step: 'dragging', state: dragState(r.page) });

    await attempt(rec, 'drop into the holder', () => drop(r.page, holder));
    rec.steps.push({
      step: 'a stamped as moved',
      state: r.page.collab.store.notes[a.id]?.movedAt != null,
    });
    rec.steps.push({
      step: 'dragging after the drop',
      state: dragState(r.page),
    });

    r.page.undoRedo.undo();
    rec.record('undo the drop');
    r.page.undoRedo.redo();
    rec.record('redo the drop');

    // Out of the container
    r.page.selection.set(a);
    r.page.activeRegion.id = holder.id;
    r.page.dragging.start({ note: a, event: ev(0, 0) });
    await attempt(rec, 'drag start inside the holder', () =>
      pointer.options.dragStart(),
    );
    pointer.options.dragUpdate(ev(-20, 5));
    rec.record('dragged out');
    pointer.options.dragEnd?.(ev(-20, 5));
    rec.steps.push({
      step: 'dragging after the end',
      state: dragState(r.page),
    });

    return rec.steps;
  },

  async 'dragging: edge cases'() {
    const { r } = drawnPage();
    const rec = recorder(r);
    const [holder, a, b] = place(r, [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
      { x: 150, y: 120 },
    ]);

    holderOf(holder);

    // A container that is not drawn
    r.page.selection.set(a);
    r.page.dragging.start({ note: a, event: ev(0, 0) });
    await pointer.options.dragStart();
    await attempt(rec, 'drop on a container that is not drawn', () =>
      drop(r.page, holder),
    );

    // Nothing selected
    r.page.selection.clear();
    await attempt(rec, 'drop with nothing selected', () =>
      drop(r.page, holder),
    );

    // Deleted while being dragged
    r.page.selection.set(b);
    r.page.dragging.start({ note: b, event: ev(0, 0) });
    await pointer.options.dragStart();
    r.page.deleting.perform();
    rec.record('b deleted mid-drag');
    await attempt(rec, 'drop after that', () => drop(r.page, holder));

    // Index of the drop
    const [c, d] = place(r, [
      { x: 1, y: 1 },
      { x: 2, y: 2 },
    ]);

    r.page.selection.set(c);
    await attempt(rec, 'move c into the holder', () =>
      r.page.selection.moveToRegion(holder),
    );
    r.page.selection.set(d);
    r.page.dragging.start({ note: d, event: ev(0, 0) });
    await pointer.options.dragStart();
    await attempt(rec, 'drop at index 0', () => drop(r.page, holder, 0));

    return rec.steps;
  },

  async 'dragging with Ctrl clones; a read-only page does not drag'() {
    const { r } = drawnPage();
    const rec = recorder(r);
    const [a] = place(r, [{ x: 10, y: 10 }]);

    r.page.selection.set(a);
    r.page.dragging.start({ note: a, event: ev(0, 0, { ctrlKey: true }) });
    await pointer.options.dragStart();
    pointer.options.dragUpdate(ev(50, 50));
    rec.record('ctrl-dragged a');
    pointer.options.dragEnd?.(ev(50, 50));
    rec.record('ended');

    const ro = drawnPage({ role: 'reader' });
    const [b] = place(ro.r, [{ x: 0, y: 0 }]);

    pointer.options = undefined;
    ro.r.page.dragging.start({ note: b, event: ev(0, 0) });
    rec.steps.push({
      step: 'read-only drag listened',
      state: pointer.options != null,
    });

    return rec.steps;
  },

  async 'arrow creation'() {
    const { r, rects } = drawnPage();
    const rec = recorder(r);
    const [a, b, holder] = place(r, [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 400, y: 0 },
    ]);
    const arrows = () => Object.keys(r.page.collab.store.arrows).length;

    rects[`#note-${holder.id} .note-container-frame`] = [500, 300, 700, 500];
    holderOf(holder);

    // To another note, by its link zone
    r.page.arrowCreation.start({
      anchorNote: a,
      looseEndpoint: 'target',
      event: ev(400, 300),
    });
    rec.steps.push({ step: 'started', state: fakeArrow(r.page) });
    endOn(r.page, b, { x: 0.5, y: 0 });
    rec.record('ended on b');
    rec.steps.push({ step: 'arrows', state: arrows() });

    // To its own note
    r.page.arrowCreation.start({
      anchorNote: a,
      looseEndpoint: 'target',
      event: ev(400, 300),
    });
    endOn(r.page, a, null);
    rec.steps.push({ step: 'ended on its own note: arrows', state: arrows() });

    // From the target end
    r.page.arrowCreation.start({
      anchorNote: b,
      looseEndpoint: 'source',
      event: ev(400, 300),
      anchor: { x: 0, y: 0.5 },
    });
    rec.steps.push({
      step: 'started from the target',
      state: fakeArrow(r.page),
    });
    endOn(r.page, a, null);
    rec.record('ended');

    // Released on nothing
    r.page.arrowCreation.start({
      anchorNote: a,
      looseEndpoint: 'target',
      event: ev(400, 300),
    });
    pointer.options.up();
    rec.steps.push({ step: 'released on nothing', state: fakeArrow(r.page) });

    // Ctrl on the page: a new note
    r.page.arrowCreation.start({
      anchorNote: a,
      looseEndpoint: 'target',
      event: ev(400, 300),
    });
    await attempt(rec, 'ctrl on the page', () =>
      endInNewNote(r.page, r.page.root, new Vec2(77, 88)),
    );
    rec.steps.push({ step: 'after', state: fakeArrow(r.page) });

    // Ctrl in a drawn container
    r.page.arrowCreation.start({
      anchorNote: a,
      looseEndpoint: 'target',
      event: ev(400, 300),
    });
    await attempt(rec, 'ctrl in a drawn container', () =>
      endInNewNote(r.page, holder, new Vec2(5, 6)),
    );

    // Read-only
    const ro = drawnPage({ role: 'reader' });
    const [c] = place(ro.r, [{ x: 0, y: 0 }]);

    ro.r.page.arrowCreation.start({
      anchorNote: c,
      looseEndpoint: 'target',
      event: ev(0, 0),
    });
    rec.steps.push({
      step: 'read-only start',
      state: ro.r.page.arrowCreation.active,
    });

    return rec.steps;
  },
};
