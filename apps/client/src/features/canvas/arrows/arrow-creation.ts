import type { IVec2, Vec2 } from '@stdlib/misc';
import { listenPointerEvents, required } from '@stdlib/misc';
import { cloneDeep } from 'lodash';
import { nanoid } from 'nanoid';
import { makeSlim } from 'src/features/canvas/slim';
import type { PagesEnv } from 'src/features/pages/pages-env';
import { reactive } from 'vue';
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProsemirrorJSON,
} from 'y-prosemirror';

import { roundTimeToMinutes } from '../notes/date';
import type { PageNote } from '../notes/note';
import type { Page } from '../page';
import type { PageHost } from '../page-host';
import type { PageRegion } from '../regions/region';
import { ISerialArrow } from '../serial-format';
import type { PageArrow } from './arrow';
import type { IArrowCollabInput } from './arrow-collab';
import { IArrowCollabDefault } from './arrow-collab';
import { IArrowCollab } from './arrow-collab';

type ArrowArgs = Omit<
  ConstructorParameters<typeof PageArrow>[0],
  'page' | 'env'
>;

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<
  Page,
  'arrows' | 'collab' | 'creation' | 'pos' | 'readOnly' | 'selection'
>;

/** What this needs from the app around the page. */
type Env = Pick<PagesEnv, 'tiptap'>;

export class PageArrowCreation {
  readonly page: PageDeps;
  readonly env: Env;
  readonly defaults: Pick<PageHost, 'defaultArrow'>;

  private readonly react = reactive({
    active: false,
  });

  /** The note the arrow being made is held from */
  private _anchorNote?: PageNote;

  readonly fakeArrow: PageArrow;

  constructor(input: {
    page: PageDeps;
    env: Env;
    defaults: Pick<PageHost, 'defaultArrow'>;
    createArrow: (args: ArrowArgs) => PageArrow;
  }) {
    this.page = input.page;
    this.env = input.env;
    this.defaults = input.defaults;

    this.fakeArrow = input.createArrow({
      id: '',
      collab: reactive(IArrowCollab().parse({})),
    });
  }

  get active() {
    return this.react.active;
  }

  /** Gives up the arrow being made. */
  cancel() {
    this.react.active = false;
  }

  start(input: {
    anchorNote: PageNote;
    looseEndpoint: 'source' | 'target';
    anchor?: IVec2 | null;
    event: PointerEvent;
    baseArrow?: PageArrow;
  }) {
    if (this.page.readOnly) {
      return;
    }

    this.react.active = true;

    this._anchorNote = input.anchorNote;

    const serialArrow =
      input.baseArrow?.react.collab != null
        ? ISerialArrow().parse({
            ...input.baseArrow.react.collab,

            source: undefined,
            target: undefined,

            label: yXmlFragmentToProsemirrorJSON(
              input.baseArrow.react.collab.label,
            ),
          })
        : ISerialArrow().parse(this.defaults.defaultArrow);

    const fixedEndpoint =
      input.looseEndpoint === 'source' ? 'target' : 'source';

    const arrowCollab = IArrowCollab().parse({
      ...serialArrow,

      regionId: input.anchorNote.react.region.id,

      source: '',
      target: '',

      [fixedEndpoint]: input.anchorNote.id,

      [`${input.looseEndpoint}Anchor`]: null,
    } as IArrowCollabInput);

    if (input.anchor != null) {
      arrowCollab[`${fixedEndpoint}Anchor`] = input.anchor;
    }

    Object.assign(this.fakeArrow.react.collab, arrowCollab);

    this.fakeArrow.react.looseEndpoint = input.looseEndpoint;
    this.fakeArrow.react.fakePos = this.page.pos.eventToWorld(input.event);

    listenPointerEvents(input.event, {
      move: this._update,
      up: () => (this.react.active = false),
    });

    this._update(input.event);
  }

  private _update = (event: PointerEvent) => {
    this.fakeArrow.react.fakePos = this.page.pos.eventToWorld(event);
  };

  /** What the loose end is over now: a note's link zone, or nothing. */
  private aimedAt?: object;

  /** The loose end follows the pointer onto a link zone of a note. */
  aim(target: { note: PageNote; anchor: IVec2 | null }) {
    this.aimedAt = target;

    this._setLooseEnd(target.note.id, target.anchor);
  }

  /**
   * The pointer left a link zone. Only if the loose end is still on that zone
   * does it come loose again: the pointer may already be over the next one.
   */
  release(target: object) {
    if (this.aimedAt !== target) {
      return;
    }

    this.aimedAt = undefined;

    this._setLooseEnd('', null);
  }

  private _setLooseEnd(noteId: string, anchor: IVec2 | null) {
    const end = this.fakeArrow.react.looseEndpoint;

    if (end == null) {
      return;
    }

    this.fakeArrow.react.collab[`${end}Anchor`] = anchor;
    this.fakeArrow.react.collab[end] = noteId;
  }

  finish(input: { note: PageNote; anchor: IVec2 | null }) {
    const end = this.fakeArrow.react.looseEndpoint;
    const anchorNote = this._anchorNote;

    // No arrow is being made
    if (end == null || anchorNote == null) {
      return;
    }

    this.fakeArrow.react.collab[end] = input.note.id;

    if (!this.fakeArrow.react.valid) {
      return;
    }

    // Create arrow collab

    const newCollab = makeSlim(
      cloneDeep(this.fakeArrow.react.collab),
      IArrowCollabDefault(),
    );

    newCollab[`${end}Anchor`] = input.anchor;

    newCollab.label = prosemirrorJSONToYXmlFragment(
      this.env.tiptap().schema,
      this.fakeArrow.react.collab.label,
    );

    newCollab.createdAt = roundTimeToMinutes(Date.now());
    newCollab.editedAt = null;

    // Insert arrow into document

    const arrowId = nanoid();

    this.page.collab.doc.transact(() => {
      this.page.arrows.react.collab[arrowId] = newCollab;

      anchorNote.react.region.react.collab.arrowIds.push(arrowId);
    });

    // Select arrow

    const arrow = required(
      this.page.arrows.fromId(arrowId),
      'the arrow just inserted',
    );

    this.page.selection.set(arrow);

    return arrow;
  }

  /**
   * Ends the arrow on a note made on the spot, where the pointer went up:
   * what ctrl-clicking an empty place does while an arrow is being made.
   */
  async finishInNewNote(input: { region: PageRegion; worldPos: Vec2 }) {
    this.cancel();

    const note = await this.page.creation.create(input);

    if (note != null) {
      this.finish({ note, anchor: null });

      this.page.selection.set(note);
    }
  }

  create(input: {
    sourceNote: PageNote;
    targetNote: PageNote;
    event: PointerEvent;
    baseArrow?: PageArrow;
    anchor: IVec2 | null;
  }) {
    this.start({
      anchorNote: input.sourceNote,
      looseEndpoint: 'target',
      baseArrow: input.baseArrow,
      event: input.event,
    });

    this.finish({
      note: input.targetNote,
      anchor: null,
    });
  }
}
