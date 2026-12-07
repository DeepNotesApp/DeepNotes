import type { Rect } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import type { Editor } from '@tiptap/vue-3';
import { wrapSlim } from 'src/features/canvas/slim';
import type { ComputedRef, ShallowRef, UnwrapNestedRefs } from 'vue';
import { computed, shallowRef } from 'vue';

import type { IElemReact } from '../elems/elem';
import type { ElemEnv, ElemPage } from '../elems/elem';
import { PageElem } from '../elems/elem';
import type { PageNote } from '../notes/note';
import type { PageRegion } from '../regions/region';
import type { IArrowCollabOutput } from './arrow-collab';
import { IArrowCollabDefault } from './arrow-collab';
import type { ArrowFacts, ArrowNoteFacts } from './arrow-geometry';
import {
  arrowAngles,
  arrowHeadPos,
  arrowNormals,
  isArrowInterregional,
  isArrowSelf,
  isArrowValid,
} from './arrow-geometry';
import { ArrowStyle } from './arrow-style';

export interface IArrowReact extends IElemReact {
  collab: ComputedRef<IArrowCollabOutput>;

  fakePos?: Vec2;
  looseEndpoint?: 'source' | 'target';

  interregional: ComputedRef<boolean>;

  valid: ComputedRef<boolean>;

  /** Both ends are on the same note. */
  self: ComputedRef<boolean>;

  /** How the body is drawn: a self arrow is always a loop, so a curve. */
  bodyType: ComputedRef<string>;

  sourceNote: ComputedRef<PageNote>;
  targetNote: ComputedRef<PageNote>;

  sourcePos: ComputedRef<Vec2>;
  targetPos: ComputedRef<Vec2>;

  halfSizes: ComputedRef<{ source: Vec2; target: Vec2 }>;
  normals: ComputedRef<{ source: Vec2; target: Vec2 }>;

  sourceHeadPos: ComputedRef<Vec2>;
  targetHeadPos: ComputedRef<Vec2>;

  centerPos: Vec2;

  sourceAngle: ComputedRef<number>;
  targetAngle: ComputedRef<number>;

  editor: ShallowRef<Editor | null>;
  editors: ComputedRef<Editor[]>;
}

export const ARROW_WIDTH = 20;

export { ARROW_OFFSET } from './arrow-geometry';

export class PageArrow extends PageElem {
  readonly type = 'arrow';

  /** How the arrow looks. */
  readonly style: ArrowStyle;

  declare readonly react: UnwrapNestedRefs<IArrowReact>;

  protected _readCollab() {
    const collab = this.page.arrows.react.collab[this.id];

    return collab == null ? undefined : wrapSlim(collab, IArrowCollabDefault());
  }

  /** What decides if the arrow can be drawn, as plain data. */
  private _facts(): ArrowFacts {
    const noteFacts = (note?: PageNote): ArrowNoteFacts | undefined =>
      note && {
        id: note.id,
        loaded: note.react.loaded,
        visible: note.react.visible,
        dragging: note.react.dragging,
        region: note.react.region,
        islandRoot: note.react.islandRoot,
      };

    return {
      exists: this.react.collab != null,
      looseEnd:
        this.react.fakePos != null ? this.react.looseEndpoint : undefined,
      source: noteFacts(this.react.sourceNote),
      target: noteFacts(this.react.targetNote),
      region: this.react.region,
    };
  }

  private _headPos(end: 'source' | 'target'): Vec2 {
    const other = end === 'source' ? 'target' : 'source';
    const note = this.react[`${end}Note`] as PageNote | undefined;

    return arrowHeadPos({
      bodyType: this.react.bodyType,
      pos: this.react[`${end}Pos`],
      otherPos: this.react[`${other}Pos`],
      halfSize: this.react.halfSizes[end],
      anchor: this.react.collab[`${end}Anchor`],
      normal: this.react.normals[end],
      noteRect: note
        ? this.react.interregional
          ? note.react.islandRect
          : note.react.relativeRect
        : undefined,
    });
  }

  private _angles() {
    return arrowAngles({
      bodyType: this.react.bodyType,
      normals: this.react.normals,
      headPos: {
        source: this.react.sourceHeadPos,
        target: this.react.targetHeadPos,
      },
    });
  }

  constructor(args: {
    page: ElemPage;
    env: ElemEnv;
    id: string;
    collab?: IArrowCollabOutput;
  }) {
    super(args);

    this.style = new ArrowStyle(this);

    const react: Omit<IArrowReact, keyof IElemReact> = {
      interregional: computed(() =>
        isArrowInterregional({
          ...this._facts(),
          valid: this.react.valid,
        }),
      ),

      valid: computed(() => isArrowValid(this._facts())),

      self: computed(() => isArrowSelf(this._facts())),

      bodyType: computed(() =>
        this.react.self ? 'curve' : this.react.collab.bodyType,
      ),

      sourceNote: computed(
        () => this.page.notes.react.map[this.react.collab.source as string],
      ),
      targetNote: computed(
        () => this.page.notes.react.map[this.react.collab.target as string],
      ),

      sourcePos: computed(() => {
        if (this.react.fakePos != null) {
          if (
            this.react.looseEndpoint === 'source' &&
            this.react.sourceNote == null
          ) {
            return this.react.fakePos;
          } else {
            return this.react.sourceNote.react.islandRect.center;
          }
        }

        if (
          this.react.sourceNote.react.region ===
          this.react.targetNote.react.region
        ) {
          return this.react.sourceNote.react.relativeRect.center;
        } else {
          return this.react.sourceNote.react.islandRect.center;
        }
      }),
      targetPos: computed(() => {
        if (this.react.fakePos != null) {
          if (
            this.react.looseEndpoint === 'target' &&
            this.react.targetNote == null
          ) {
            return this.react.fakePos;
          } else {
            return this.react.targetNote.react.islandRect.center;
          }
        }

        if (
          this.react.sourceNote.react.region ===
          this.react.targetNote.react.region
        ) {
          return this.react.targetNote.react.relativeRect.center;
        } else {
          return this.react.targetNote.react.islandRect.center;
        }
      }),

      halfSizes: computed(() => {
        const sourceSize =
          this.react.fakePos != null &&
          this.react.looseEndpoint === 'source' &&
          this.react.sourceNote == null
            ? new Vec2(1)
            : this.react.sourceNote.react.relativeRect.halfSize ?? new Vec2(1);

        const targetSize =
          this.react.fakePos != null &&
          this.react.looseEndpoint === 'target' &&
          this.react.targetNote == null
            ? new Vec2(1)
            : this.react.targetNote.react.relativeRect.halfSize ?? new Vec2(1);

        return { source: sourceSize, target: targetSize };
      }),

      normals: computed(() =>
        arrowNormals({
          pos: {
            source: this.react.sourcePos,
            target: this.react.targetPos,
          },
          halfSize: this.react.halfSizes,
          anchor: {
            source: this.react.collab.sourceAnchor,
            target: this.react.collab.targetAnchor,
          },
          self: this.react.self,
        }),
      ),

      sourceHeadPos: computed(() => this._headPos('source')),
      targetHeadPos: computed(() => this._headPos('target')),

      centerPos: new Vec2(),

      sourceAngle: computed(() => this._angles().source),
      targetAngle: computed(() => this._angles().target),

      editor: shallowRef(null),
      editors: computed(() => (this.react.editor ? [this.react.editor] : [])),
    };

    Object.assign(this.react, react);
  }

  removeFromRegion() {
    const items = this.react.region.react.collab.arrowIds.slice();

    for (let i = items.length - 1; i >= 0; --i) {
      if (items[i] === this.id) {
        this.react.region.react.collab.arrowIds.splice(i, 1);
      }
    }
  }
  moveToRegion(region: PageRegion) {
    this.page.collab.doc.transact(() => {
      this.removeFromRegion();

      this.react.collab.regionId = region.id;

      region.react.collab.arrowIds.push(this.id);

      this._awaitRender();
    });
  }

  delete() {
    this.page.collab.doc.transact(() => {
      this.removeFromRegion();

      if (this.page.collab.store.arrows[this.id] != null) {
        delete this.page.collab.store.arrows[this.id];
      }
    });
  }

  /** The middle of the arrow's body as drawn, where its label goes. */
  reportCenterPos(pos: Vec2) {
    this.react.centerPos = pos;
  }

  /** The label's editor while it is mounted, `null` once it is gone. */
  reportEditor(editor: Editor | null) {
    this.react.editor = editor;
  }

  /** Points the arrow at another note: the one dropped in its middle. */
  retarget(noteId: string) {
    this.react.collab.target = noteId;
  }

  getHitboxElem(): SVGPathElement | null {
    return this.env.dom.query<SVGPathElement>(
      `#arrow-${this.id} > .arrow-hitbox`,
    );
  }

  getClientRect() {
    const elem = this.getHitboxElem();

    if (elem == null) {
      return;
    }

    return this.page.rects.fromDOM(elem.getBoundingClientRect());
  }
  getWorldRect() {
    const clientRect = this.getClientRect();

    if (clientRect == null) {
      return;
    }

    return this.page.rects.clientToWorld(clientRect);
  }

  checkIntersection(rect: Rect) {
    const elem = this.getHitboxElem();

    return (
      elem?.ownerSVGElement?.checkIntersection(
        elem,
        new DOMRectReadOnly(
          rect.topLeft.x,
          rect.topLeft.y,
          rect.size.x,
          rect.size.y,
        ),
      ) ?? false
    );
  }
}
