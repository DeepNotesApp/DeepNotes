/**
 * The data of notes and arrows as it is copied, pasted, cloned and kept as a
 * default: the schemas (zod) and the check of a tree of them. It knows nothing
 * of a page; `Serialization` is what reads one into it and back.
 */

import { once } from 'lodash';
import { z } from 'src/shared/utils/zod';

import { IArrowCollab } from './arrows/arrow-collab';
import { INoteCollab } from './notes/note-collab';
import { IVec2 } from './vec2-schema';

// Region

export const ISerialRegion = once(() =>
  z.object({
    noteIdxs: z.number().array().default([]),
    arrowIdxs: z.number().array().default([]),
  }),
);

export type ISerialRegionOutput = z.output<ReturnType<typeof ISerialRegion>>;

// Note

const ISerialTextSection = (enabled: boolean) =>
  z.object({
    enabled: z.boolean().default(enabled),
    value: z.any().default({
      type: 'doc',
      content: [{ type: 'paragraph', content: [] }],
    }),
    wrap: z.boolean().default(true),
    height: z
      .object({
        expanded: z.string().default('Auto'),
        collapsed: z.string().default('Auto'),
      })
      .prefault({}),
  });

export const ISerialNote = once(() =>
  INoteCollab()
    .omit({
      regionId: true,

      zIndex: true,

      noteIds: true,
      arrowIds: true,

      nextZIndex: true,
    })
    .extend({
      head: ISerialTextSection(true).prefault({}),
      body: ISerialTextSection(false).prefault({}),
    })
    .merge(ISerialRegion()),
);
export type ISerialNoteOutput = z.output<ReturnType<typeof ISerialNote>>;

export const ISerialNoteDefault = once(() => ISerialNote().parse({}));

// Arrow

export const ISerialArrow = once(() =>
  IArrowCollab()
    .omit({
      regionId: true,
    })
    .extend({
      source: z.number().or(IVec2()).optional(),
      target: z.number().or(IVec2()).optional(),

      label: z.any().default({
        type: 'doc',
        content: [{ type: 'paragraph', content: [] }],
      }),
    }),
);
export type ISerialArrowInput = z.input<ReturnType<typeof ISerialArrow>>;
export type ISerialArrowOutput = z.output<ReturnType<typeof ISerialArrow>>;

export const ISerialArrowDefault = once(() => ISerialArrow().parse({}));

// Object

export const ISerialObject = once(() =>
  z.object({
    root: ISerialRegion().prefault({}),
    notes: ISerialNote().array().default([]),
    arrows: ISerialArrow().array().default([]),
  }),
);
export type ISerialObjectInput = z.input<ReturnType<typeof ISerialObject>>;
export type ISerialObjectOutput = z.output<ReturnType<typeof ISerialObject>>;

/**
 * The note and the arrow a new account starts with, which the user can later
 * replace with their own. Until the account's own are loaded, these are used.
 */
export const INITIAL_DEFAULT_NOTE: ISerialObjectInput = {
  root: { noteIdxs: [0] },
  notes: [{ anchor: { y: 0 } }],
};
export const INITIAL_DEFAULT_ARROW: ISerialArrowInput = { color: 'blue' };

/**
 * Refuses a serialized object that does not describe a tree of notes: indexes
 * out of range, a note or arrow placed twice (which includes a note inside
 * itself), or an arrow to a note that is not placed. Deserializing writes to
 * the page as it goes, so this must run first: a pasted clipboard can be
 * anything.
 */
export function validateSerialObject(serialObj: ISerialObjectOutput) {
  const placedNotes = new Set<number>();
  const placedArrows = new Set<number>();

  const place = (
    kind: 'note' | 'arrow',
    index: number,
    placed: Set<number>,
    length: number,
  ) => {
    if (!Number.isInteger(index) || index < 0 || index >= length) {
      throw new Error(`Invalid ${kind} index: ${index}`);
    }

    if (placed.has(index)) {
      throw new Error(`The ${kind} ${index} is placed more than once`);
    }

    placed.add(index);
  };

  const visit = (region: ISerialRegionOutput) => {
    for (const index of region.arrowIdxs) {
      place('arrow', index, placedArrows, serialObj.arrows.length);
    }

    for (const index of region.noteIdxs) {
      place('note', index, placedNotes, serialObj.notes.length);

      visit(serialObj.notes[index]);
    }
  };

  visit(serialObj.root);

  for (const index of placedArrows) {
    for (const end of ['source', 'target'] as const) {
      const note = serialObj.arrows[index][end];

      // (Free ends are positions, not notes)
      if (typeof note === 'number' && !placedNotes.has(note)) {
        throw new Error(`The arrow ${index} points to a missing note`);
      }
    }
  }
}
