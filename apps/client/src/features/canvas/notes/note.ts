import { hasVertScrollbar } from '@stdlib/misc';
import { Rect } from '@stdlib/misc';
import { Vec2 } from '@stdlib/misc';
import type { Editor } from '@tiptap/vue-3';
import { mainLogger } from 'src/boot/logger.client';
import { wrapSlim } from 'src/features/pages/slim';
import { resolveNoteLinkUrl } from 'src/shared/utils/link-url';
import type {
  ComputedRef,
  ShallowRef,
  UnwrapNestedRefs,
  WritableComputedRef,
} from 'vue';
import { computed, shallowRef } from 'vue';

import type { PageArrow } from '../arrows/arrow';
import { colorNameToColorHex } from '../colors';
import type { IElemReact } from '../elems/elem';
import type { ElemEnv } from '../elems/elem';
import { PageElem } from '../elems/elem';
import type { Page } from '../page';
import type { PageRegion } from '../regions/region';
import type { IPageRegion, IRegionReact } from '../regions/region';
import { getIslandRegions, getIslandRoot } from '../regions/region';
import type { INoteCollabComplete } from './note-collab';
import { INoteCollabDefault } from './note-collab';
import type {
  NoteSection,
  NoteSectionsEnabled,
  NoteSizeProp,
  NoteWidthInput,
} from './note-layout';
import {
  bottomSection,
  collapsesLocally,
  isCollapsed,
  isExternalLink,
  isSectionVisible,
  isWidthPinned,
  isWidthStretched,
  noteCursor,
  numEnabledSections,
  sectionHeightCSS,
  sizeProp,
  topSection,
  widthFinalCSS,
  widthMinCSS,
  widthSelf,
  widthTargetCSS,
} from './note-layout';
import type { NoteResizeState } from './resizing';

export type { NoteSection, NoteSide, NoteSizeProp } from './note-layout';

export type NoteTextSection = 'head' | 'body';

export interface INoteSize {
  expanded: WritableComputedRef<string>;
  collapsed: WritableComputedRef<string>;
}

export interface INoteVec2React {
  x: WritableComputedRef<number>;
  y: WritableComputedRef<number>;
}

export interface INoteSectionReact {
  visible: ComputedRef<boolean>;
  heightCSS: ComputedRef<string>;
}

export interface INoteTextSectionReact extends INoteSectionReact {
  editor: ShallowRef<Editor | null>;
}

export interface INoteReact extends IRegionReact, IElemReact {
  collab: ComputedRef<INoteCollabComplete>;

  rootNote: ComputedRef<PageNote>;

  /** Derived from the drag and resize gestures, which own that state. */
  dragging: ComputedRef<boolean>;
  resizing: ComputedRef<NoteResizeState | undefined>;

  head: INoteTextSectionReact;
  body: INoteTextSectionReact;
  container: INoteSectionReact & {
    spatial: ComputedRef<boolean>;

    overflow: boolean;

    originOffset: Vec2;
  };

  collapsing: {
    collapsed: WritableComputedRef<boolean>;
    locallyCollapsed: boolean;
  };

  sizeProp: ComputedRef<NoteSizeProp>;

  floating: ComputedRef<boolean>;

  width: {
    stretched: ComputedRef<boolean>;
    pinned: ComputedRef<boolean>;

    self: ComputedRef<string>;
    minCSS: ComputedRef<string | undefined>;
    finalCSS: ComputedRef<string | undefined>;
    targetCSS: ComputedRef<string | undefined>;
  };

  topSection: ComputedRef<NoteSection>;
  bottomSection: ComputedRef<NoteSection>;
  numEnabledSections: ComputedRef<number>;

  size: Vec2;
  offsetInList: Vec2;
  relativeRect: ComputedRef<Rect>;
  islandRect: ComputedRef<Rect>;

  cursor: ComputedRef<string | undefined>;

  color: ComputedRef<string>;

  link: {
    url: ComputedRef<string>;
    external: ComputedRef<boolean>;
  };

  editors: ComputedRef<Editor[]>;

  loaded: boolean;
}

export class PageNote extends PageElem implements IPageRegion {
  readonly type = 'note';

  declare readonly react: UnwrapNestedRefs<INoteReact>;

  protected _readCollab() {
    const collab = this.page.notes.react.collab[this.id];

    return collab == null ? undefined : wrapSlim(collab, INoteCollabDefault());
  }

  /** The ids of the arrows that end at this note. */
  get incomingArrowIds(): readonly string[] {
    return this.page.arrows.react.byNote.incoming[this.id] ?? [];
  }
  /** The ids of the arrows that start at this note. */
  get outgoingArrowIds(): readonly string[] {
    return this.page.arrows.react.byNote.outgoing[this.id] ?? [];
  }

  getContainerClientRect() {
    const frameElem = this.env.dom.query(
      `#note-${this.id} .note-container-frame`,
    );

    if (frameElem == null) {
      return;
    }

    return this.page.rects.fromDOM(frameElem.getBoundingClientRect());
  }
  getContainerWorldRect() {
    const containerClientRect = this.getContainerClientRect();

    if (containerClientRect == null) {
      return;
    }

    return this.page.rects.clientToWorld(containerClientRect);
  }

  getOriginClientPos() {
    return this.getContainerClientRect()?.topLeft;
  }
  getOriginWorldPos() {
    return this.getContainerWorldRect()?.topLeft;
  }

  /** The enabled sections, in the shape the layout rules take. */
  private _sectionsEnabled(): NoteSectionsEnabled {
    const collab = this.react.collab;

    return {
      head: collab.head.enabled,
      body: collab.body.enabled,
      container: collab.container.enabled,
    };
  }

  private _sectionHeightCSS(section: NoteSection) {
    const resizing = this.react.resizing;

    return sectionHeightCSS({
      resizingHeight:
        resizing?.active && resizing.section === section
          ? resizing.newResizeRect.size.y
          : undefined,
      collapsed: this.react.collapsing.collapsed,
      numEnabledSections: this.react.numEnabledSections,
      heights: this.react.collab[section].height,
    });
  }

  /** Everything the width rules need, read from the reactive state. */
  private _widthInput(): NoteWidthInput {
    const region = this.react.region;
    const parent = region.type === 'note' ? region : undefined;

    return {
      collapsed: this.react.collapsing.collapsed,
      widths: this.react.collab.width,
      floating: this.react.floating,
      parent:
        parent != null
          ? {
              horizontal: parent.react.collab.container.horizontal,
              stretchChildren: parent.react.collab.container.stretchChildren,
              pinned: parent.react.width.pinned,
            }
          : undefined,
      resizingWidth: this.react.resizing?.active
        ? this.react.resizing.newResizeRect.size.x
        : undefined,
      hasContainer: this.react.collab.container.enabled,
      numChildren: this.react.notes.length,
    };
  }

  constructor(args: {
    page: Page;
    env: ElemEnv;
    id: string;
    index: number;
    collab?: INoteCollabComplete;
  }) {
    super(args);

    const react: Omit<INoteReact, keyof IElemReact> = {
      // Region

      _nextZIndex: 0,
      nextZIndex: computed({
        get: () =>
          Math.max(this.react.collab.nextZIndex, this.react._nextZIndex),
        set: (value) => {
          value ||= 0;

          this.react.collab.nextZIndex = value;
          this.react._nextZIndex = value;
        },
      }),

      notes: computed(() =>
        this.react.collab?.container.enabled
          ? this.page.notes.fromIds(this.react.collab?.noteIds ?? [], this.id)
          : [],
      ),
      arrows: computed(() =>
        this.react.collab?.container.enabled
          ? this.page.arrows.fromIds(this.react.collab?.arrowIds ?? [])
          : [],
      ),
      elems: computed(() =>
        (this.react.notes as (PageNote | PageArrow)[]).concat(
          this.react.arrows,
        ),
      ),

      islandRoot: computed(() => getIslandRoot(this)),
      islandRegions: computed(() => getIslandRegions(this)),

      // Note

      rootNote: computed(() => {
        if (this.react.region.type === 'note') {
          return this.react.region.react.rootNote;
        } else {
          return this;
        }
      }),

      dragging: computed(() => !!this.page.dragging.react.noteIds[this.id]),
      resizing: computed(() => this.page.resizing.react.states[this.id]),

      head: {
        editor: shallowRef(null),
        visible: computed(() =>
          isSectionVisible(
            'head',
            this._sectionsEnabled(),
            this.react.collapsing.collapsed,
          ),
        ),
        heightCSS: computed(() => this._sectionHeightCSS('head')),
      },
      body: {
        editor: shallowRef(null),
        visible: computed(() =>
          isSectionVisible(
            'body',
            this._sectionsEnabled(),
            this.react.collapsing.collapsed,
          ),
        ),
        heightCSS: computed(() => this._sectionHeightCSS('body')),
      },
      container: {
        visible: computed(() =>
          isSectionVisible(
            'container',
            this._sectionsEnabled(),
            this.react.collapsing.collapsed,
          ),
        ),
        heightCSS: computed(() => this._sectionHeightCSS('container')),

        spatial: computed(
          () =>
            this.react.collab.container.enabled &&
            this.react.collab.container.spatial,
        ),

        overflow: false,

        originOffset: new Vec2(),
      },

      collapsing: {
        collapsed: computed({
          get: () =>
            isCollapsed({
              enabled: this.react.collab.collapsing.enabled,
              shared: this.react.collab.collapsing.collapsed,
              localCollapsing: this.react.collab.collapsing.localCollapsing,
              local: this.react.collapsing.locallyCollapsed,
              readOnly: this.page.readOnly,
            }),
          set: (val) => {
            if (
              collapsesLocally({
                readOnly: this.page.readOnly,
                localCollapsing: this.react.collab.collapsing.localCollapsing,
              })
            ) {
              this.react.collapsing.locallyCollapsed = val;
            } else {
              this.react.collab.collapsing.collapsed = val;
            }
          },
        }),
        locallyCollapsed: this.react.collab.collapsing.collapsed,
      },

      sizeProp: computed(() => sizeProp(this.react.collapsing.collapsed)),

      floating: computed(
        () =>
          this.react.region.type === 'page' ||
          this.react.region.react.collab.container.spatial,
      ),

      width: {
        stretched: computed(() => isWidthStretched(this._widthInput())),
        pinned: computed(() => isWidthPinned(this._widthInput())),

        self: computed(() => widthSelf(this._widthInput())),
        minCSS: computed(() => widthMinCSS(this._widthInput())),
        finalCSS: computed(() => widthFinalCSS(this._widthInput())),
        targetCSS: computed(() => widthTargetCSS(this._widthInput())),
      },

      topSection: computed(() => topSection(this._sectionsEnabled())),
      bottomSection: computed(() =>
        bottomSection(this._sectionsEnabled(), this.react.collapsing.collapsed),
      ),
      numEnabledSections: computed(() =>
        numEnabledSections(this._sectionsEnabled()),
      ),

      size: new Vec2(),
      offsetInList: new Vec2(),
      relativeRect: computed(() => {
        if (this.react.resizing?.active) {
          return new Rect(
            this.react.resizing.newWorldRect.topLeft,
            this.react.resizing.newWorldRect.topLeft.add(this.react.size),
          );
        }

        let topLeft: Vec2;

        if (
          this.react.region.type === 'note' &&
          !this.react.region.react.container.spatial
        ) {
          topLeft = this.react.offsetInList;
        } else {
          topLeft = new Vec2(this.react.collab.pos).sub(
            new Vec2(this.react.collab.anchor).mul(this.react.size),
          );
        }

        return new Rect(topLeft, topLeft.add(this.react.size));
      }),
      islandRect: computed(() => {
        let topLeft = this.react.relativeRect.topLeft;

        if (
          this.react.region.type === 'note' &&
          this.react.region !== this.react.islandRoot
        ) {
          topLeft = topLeft
            .add(this.react.region.react.islandRect.topLeft)
            .add(this.react.region.react.container.originOffset);
        }

        return new Rect(topLeft, topLeft.add(this.react.size));
      }),

      cursor: computed(() =>
        noteCursor({
          readOnly: this.page.readOnly,
          editing: this.react.editing,
          selected: this.react.selected,
          hasLink: !!this.react.link.url,
        }),
      ),

      color: computed(() =>
        this.react.region.type === 'note' &&
        (this.react.region.react.collab.container.forceColorInheritance ||
          this.react.collab.color.inherit)
          ? this.react.region.react.color
          : colorNameToColorHex('notes', this.react.collab.color.value),
      ),

      link: {
        url: computed(() => resolveNoteLinkUrl(this.react.collab.link)),
        external: computed(() => isExternalLink(this.react.link.url)),
      },

      editors: computed(() => {
        const result = [];

        if (this.react.head.editor != null) {
          result.push(this.react.head.editor);
        }
        if (this.react.body.editor != null) {
          result.push(this.react.body.editor);
        }

        return result;
      }),

      loaded: false,
    };

    Object.assign(this.react, react);

    setTimeout(() => {
      setTimeout(() => {
        this.react.loaded = true;

        mainLogger.info(`Note loaded (${this.id})`);
      });
    });
  }

  bringToTop() {
    if (this.react.collab.zIndex !== this.react.region.react.nextZIndex - 1) {
      this.react.collab.zIndex = this.react.region.react.nextZIndex++;
    }
  }

  // What the views measure, handed over here rather than written into the state

  /** The size of the note's frame as drawn, in world units. */
  reportSize(size: Vec2) {
    this.react.size = size;
  }
  /** Where the note sits in the list that holds it, as drawn. */
  reportOffsetInList(offset: Vec2) {
    this.react.offsetInList = offset;
  }

  getElem(part: string | null): HTMLElement | null {
    if (part == null) {
      return this.env.dom.query(`#note-${this.id}`);
    } else {
      return this.env.dom.query(`#note-${this.id} .${part}`);
    }
  }
  getElems(part: string | null): HTMLElement[] {
    if (part == null) {
      return this.env.dom.queryAll(`#note-${this.id}`);
    } else {
      return this.env.dom.queryAll(`#note-${this.id} .${part}`);
    }
  }

  scrollIntoView() {
    if (this.react.region.type === 'page') {
      return;
    }

    const frameElem = this.getElem('note-frame');

    if (frameElem == null) {
      return;
    }

    let auxElem: HTMLElement | null = frameElem;

    while (auxElem != null) {
      if (hasVertScrollbar(auxElem)) {
        break;
      }

      auxElem = auxElem.parentElement;
    }

    if (auxElem == null) {
      return;
    }

    frameElem.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }

  getClientRect(part = 'note-frame') {
    const elem = this.getElem(part);

    if (elem == null) {
      return;
    }

    const domClientRect = elem.getBoundingClientRect();

    return this.page.rects.fromDOM(domClientRect);
  }
  getDisplayRect(part: string) {
    const clientRect = this.getClientRect(part);

    if (clientRect == null) {
      return;
    }

    return this.page.rects.clientToDisplay(clientRect);
  }
  getWorldRect(part: string) {
    const clientRect = this.getClientRect(part);

    if (clientRect == null) {
      return;
    }

    return this.page.rects.clientToWorld(clientRect);
  }

  removeFromRegion() {
    const items = this.react.region.react.collab.noteIds.slice();

    for (let i = items.length - 1; i >= 0; --i) {
      if (items[i] === this.id) {
        this.react.region.react.collab.noteIds.splice(i, 1);
      }
    }
  }
  moveToRegion(destRegion: PageRegion, afterId?: string) {
    this.page.collab.doc.transact(() => {
      this.removeFromRegion();

      this.react.collab.regionId = destRegion.id;

      this.react.collab.zIndex = destRegion.react.nextZIndex++;

      destRegion.react.collab.noteIds.splice(
        afterId != null
          ? destRegion.react.collab.noteIds.indexOf(afterId) + 1
          : 0,
        0,
        this.id,
      );

      this.react.loaded = false;

      setTimeout(() => {
        setTimeout(() => {
          this.react.loaded = true;
        });
      });
    });
  }

  reverseChildren() {
    this.page.collab.doc.transact(() => {
      const children = this.react.collab.noteIds.splice(
        0,
        this.react.collab.noteIds.length,
      );

      this.react.collab.noteIds.push(...children.reverse());
    });
  }
}
