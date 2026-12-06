import { lightenByRatio } from '@stdlib/color';
import type { Rect } from '@stdlib/misc';
import { getClosestPathPointPercent, listenPointerEvents } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import { Y } from '@syncedstore/core';
import type { Editor } from '@tiptap/vue-3';
import Color from 'color';
import { once } from 'lodash';
import { mainLogger } from 'src/boot/logger.client';
import type { ComputedRef, ShallowRef, UnwrapNestedRefs } from 'vue';
import { computed, shallowRef } from 'vue';
import { z } from 'zod';

import { colorNameToColorHex } from '../../colors';
import type { IElemReact } from '../elems/elem';
import { IElemCollab, PageElem } from '../elems/elem';
import type { PageNote } from '../notes/note';
import type { Page } from '../page';
import type { PageRegion } from '../regions/region';
import type { ArrowFacts, ArrowNoteFacts } from './arrow-geometry';
import {
  arrowAngles,
  arrowHeadPos,
  arrowNormals,
  isArrowInterregional,
  isArrowValid,
} from './arrow-geometry';

export const IArrowCollab = once(() =>
  IElemCollab().extend({
    source: z.string().default(''),
    target: z.string().default(''),

    sourceAnchor: z
      .object({
        x: z.number(),
        y: z.number(),
      })
      .nullable()
      .default(null),
    targetAnchor: z
      .object({
        x: z.number(),
        y: z.number(),
      })
      .nullable()
      .default(null),

    sourceHead: z.string().default('none'),
    targetHead: z.string().default('open'),

    bodyType: z.string().default('curve'),
    bodyStyle: z.string().default('solid'),

    label: z.any().default(() => {
      const fragment = new Y.XmlFragment();

      const paragraph = new Y.XmlElement('paragraph');

      paragraph.insert(0, [new Y.XmlText('')]);

      fragment.insert(0, [paragraph]);

      return fragment;
    }) as z.ZodType<Y.XmlFragment>,

    color: z.string().default('grey'),

    readOnly: z.boolean().default(false),

    createdAt: z.number().nullable().default(null),
    editedAt: z.number().nullable().default(null),
  }),
);
export type IArrowCollabInput = z.input<ReturnType<typeof IArrowCollab>>;
export type IArrowCollabOutput = z.output<ReturnType<typeof IArrowCollab>>;

export const IArrowCollabDefault = once(() => IArrowCollab().parse({}));

export interface IArrowReact extends IElemReact {
  collab: ComputedRef<IArrowCollabOutput>;

  fakePos?: Vec2;
  looseEndpoint?: 'source' | 'target';

  interregional: ComputedRef<boolean>;

  valid: ComputedRef<boolean>;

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

  color: {
    base: ComputedRef<string>;
    light: ComputedRef<string>;
    highlight: ComputedRef<string>;
    final: ComputedRef<string>;
  };

  editor: ShallowRef<Editor | null>;
  editors: ComputedRef<Editor[]>;

  loaded: boolean;
}

export const ARROW_WIDTH = 20;

export { ARROW_OFFSET } from './arrow-geometry';

export const PageArrow = once(
  () =>
    class PageArrow extends PageElem() {
      readonly type = 'arrow';

      declare readonly react: UnwrapNestedRefs<IArrowReact>;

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
          bodyType: this.react.collab.bodyType,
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
          bodyType: this.react.collab.bodyType,
          normals: this.react.normals,
          headPos: {
            source: this.react.sourceHeadPos,
            target: this.react.targetHeadPos,
          },
        });
      }

      constructor(args: {
        page: Page;
        id: string;
        index: number;
        collab?: IArrowCollabOutput;
      }) {
        super(args);

        const react: Omit<IArrowReact, keyof IElemReact> = {
          interregional: computed(() =>
            isArrowInterregional({
              ...this._facts(),
              valid: this.react.valid,
            }),
          ),

          valid: computed(() => isArrowValid(this._facts())),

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
                : this.react.sourceNote.react.relativeRect.halfSize ??
                  new Vec2(1);

            const targetSize =
              this.react.fakePos != null &&
              this.react.looseEndpoint === 'target' &&
              this.react.targetNote == null
                ? new Vec2(1)
                : this.react.targetNote.react.relativeRect.halfSize ??
                  new Vec2(1);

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
            }),
          ),

          sourceHeadPos: computed(() => this._headPos('source')),
          targetHeadPos: computed(() => this._headPos('target')),

          centerPos: new Vec2(),

          sourceAngle: computed(() => this._angles().source),
          targetAngle: computed(() => this._angles().target),

          color: {
            base: computed(() =>
              colorNameToColorHex('arrows', this.react.collab.color as any),
            ),
            light: computed(() =>
              lightenByRatio(new Color(this.react.color.base), 0.3).hex(),
            ),
            highlight: computed(() =>
              lightenByRatio(new Color(this.react.color.base), 0.6).hex(),
            ),
            final: computed(() => {
              if (this.react.active) {
                return this.react.color.highlight;
              } else if (this.react.selected) {
                return this.react.color.light;
              } else {
                return this.react.color.base;
              }
            }),
          },

          editor: shallowRef(null),
          editors: computed(() =>
            this.react.editor ? [this.react.editor] : [],
          ),

          loaded: false,
        };

        Object.assign(this.react, react);

        setTimeout(() => {
          setTimeout(() => {
            this.react.loaded = true;

            mainLogger.info(`Arrow loaded (${this.id})`);
          });
        });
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

          this.react.loaded = false;

          setTimeout(() => {
            setTimeout(() => {
              this.react.loaded = true;
            });
          });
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

      getHitboxElem(): SVGPathElement | null {
        return document.querySelector(`#arrow-${this.id} > .arrow-hitbox`);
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

      grab(event: PointerEvent) {
        this.page.clickSelection.perform(this, event);

        if (this.page.react.readOnly) {
          return;
        }

        const path = document.querySelector(
          `#arrow-${this.id} .arrow`,
        ) as SVGPathElement;

        if (path == null) {
          return;
        }

        const absoluteWorldPos = this.page.pos.clientToWorld(
          new Vec2(event.clientX, event.clientY),
        );

        const originWorldPos = this.react.interregional
          ? this.react.region.react.islandRoot.getOriginWorldPos()
          : this.react.region.getOriginWorldPos();

        if (originWorldPos == null) {
          return;
        }

        const relativeWorldPos = absoluteWorldPos.sub(originWorldPos);

        if (getClosestPathPointPercent(path, relativeWorldPos) < 0.5) {
          listenPointerEvents(event, {
            dragStartDistance: 5,

            dragStart: () => {
              this.page.arrowCreation.start({
                anchorNote: this.react.targetNote,
                looseEndpoint: 'source',
                baseArrow: this,
                event,
              });

              this.delete();
            },
          });
        } else {
          listenPointerEvents(event, {
            dragStartDistance: 5,

            dragStart: () => {
              this.page.arrowCreation.start({
                anchorNote: this.react.sourceNote,
                looseEndpoint: 'target',
                baseArrow: this,
                event,
              });

              this.delete();
            },
          });
        }
      }
    },
);
export type PageArrow = InstanceType<ReturnType<typeof PageArrow>>;
