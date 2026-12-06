import { colorNameToColorHex } from 'src/shared/utils/colors';
import type { ComputedRef } from 'vue';
import { computed } from 'vue';

import type { PageNote } from './note';
import type { NoteSection } from './note-layout';
import { noteCursor, sectionHeightCSS } from './note-layout';
import { widthFinalCSS, widthMinCSS, widthTargetCSS } from './note-layout';

/**
 * How a note looks: the colour, the cursor and the CSS strings its template
 * binds. The note itself holds only what it is and where it is; the rules are
 * in `note-layout.ts` and `colors.ts`, and this reads the note to apply them.
 */
export class NoteStyle {
  private readonly _color: ComputedRef<string>;
  private readonly _cursor: ComputedRef<string | undefined>;

  private readonly _widthMin: ComputedRef<string | undefined>;
  private readonly _widthFinal: ComputedRef<string | undefined>;
  private readonly _widthTarget: ComputedRef<string | undefined>;

  private readonly heights: Record<NoteSection, ComputedRef<string>>;

  constructor(note: PageNote) {
    this._color = computed(() => {
      const region = note.react.region;

      return region.type === 'note' &&
        (region.react.collab.container.forceColorInheritance ||
          note.react.collab.color.inherit)
        ? region.style.color
        : colorNameToColorHex('notes', note.react.collab.color.value);
    });

    this._cursor = computed(() =>
      noteCursor({
        readOnly: note.page.readOnly,
        editing: note.react.editing,
        selected: note.react.selected,
        hasLink: !!note.react.link.url,
      }),
    );

    this._widthMin = computed(() => widthMinCSS(note.widthInput()));
    this._widthFinal = computed(() => widthFinalCSS(note.widthInput()));
    this._widthTarget = computed(() => widthTargetCSS(note.widthInput()));

    const height = (section: NoteSection) =>
      computed(() => {
        const resizing = note.react.resizing;

        return sectionHeightCSS({
          resizingHeight:
            resizing?.active && resizing.section === section
              ? resizing.newResizeRect.size.y
              : undefined,
          collapsed: note.react.collapsing.collapsed,
          numEnabledSections: note.react.numEnabledSections,
          heights: note.react.collab[section].height,
        });
      });

    this.heights = {
      head: height('head'),
      body: height('body'),
      container: height('container'),
    };
  }

  get color() {
    return this._color.value;
  }
  get cursor() {
    return this._cursor.value;
  }
  get widthMin() {
    return this._widthMin.value;
  }
  get widthFinal() {
    return this._widthFinal.value;
  }
  get widthTarget() {
    return this._widthTarget.value;
  }

  heightCSS(section: NoteSection): string {
    return this.heights[section].value;
  }
}
