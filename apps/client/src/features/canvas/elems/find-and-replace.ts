import type { Rect } from '@stdlib/misc';
import type { Editor, Range } from '@tiptap/vue-3';
import { scrollIntoView } from 'src/shared/utils/scroll-into-view';
import type { UnwrapNestedRefs } from 'vue';
import { reactive } from 'vue';

import type { PageArrow } from '../arrows/arrow';
import type { PageNote } from '../notes/note';
import type { Page } from '../page';
import type { FindCounts, FindCursor } from './find-navigation';
import {
  compareReadingOrder,
  firstResult,
  nextResult,
  prevResult,
} from './find-navigation';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'camera' | 'editing' | 'id' | 'root'>;

interface IPageFindAndReplaceReact {
  active: boolean;

  /** The replace field is showing. */
  replacing: boolean;

  resultCount: number;
}

export class PageFindAndReplace {
  readonly page: PageDeps;

  private readonly react: UnwrapNestedRefs<IPageFindAndReplaceReact>;

  elems: (PageNote | PageArrow)[] = [];
  elemInfos: { elem: PageNote | PageArrow; editors: Editor[] }[] = [];

  findTerm = '';

  firstInteraction = true;

  elemIndex = 0;
  editorIndex = 0;
  resultIndex = 0;

  constructor(input: { page: PageDeps }) {
    this.page = input.page;

    this.react = reactive({
      active: false,

      replacing: false,

      resultCount: 0,
    });
  }

  get active() {
    return this.react.active;
  }
  get replacing() {
    return this.react.replacing;
  }

  /**
   * What the find and replace shortcuts and the toolbar button do: show the
   * panel in that mode, or close it if it is already showing in that mode.
   */
  toggleMode(replacing: boolean) {
    this.react.active =
      !this.react.active || this.react.replacing !== replacing;
    this.react.replacing = replacing;
  }

  close() {
    this.react.active = false;
  }
  get resultCount() {
    return this.react.resultCount;
  }

  collectElems() {
    this.elems = [];

    const _collectElems = (
      notes: PageNote[],
      arrows: PageArrow[],
      spatial: boolean,
    ) => {
      const elemsWithRects = [...notes, ...arrows]
        .map((elem) => ({ elem, clientRect: elem.getClientRect() }))
        // Only what is drawn can be found and focused
        .filter(
          (item): item is { elem: typeof item.elem; clientRect: Rect } =>
            item.clientRect != null,
        );

      if (spatial) {
        elemsWithRects.sort((a, b) =>
          compareReadingOrder(a.clientRect, b.clientRect),
        );
      }

      this.elems.push(...elemsWithRects.map((item) => item.elem));

      for (const note of notes) {
        _collectElems(
          note.react.notes,
          note.react.arrows,
          note.react.container.spatial,
        );
      }
    };

    _collectElems(
      this.page.root.react.notes,
      this.page.root.react.arrows,
      true,
    );
  }

  async updateSearch(findTerm: string) {
    this.elemInfos = [];

    this.findTerm = findTerm;

    this.firstInteraction = true;

    if (this.react.active) {
      for (const elem of this.elems) {
        const editors: Editor[] = [];

        for (const editor of elem.react.editors) {
          editor.commands.setFindTerm(findTerm);

          if ((editor.state as any).findAndReplace$.results.length > 0) {
            editors.push(editor);
          }
        }

        if (editors.length > 0) {
          this.elemInfos.push({
            elem,
            editors,
          });
        }
      }

      this.updateResultCount();
    } else {
      for (const elem of this.elems) {
        for (const editor of elem.react.editors) {
          editor.commands.setFindTerm('');
        }
      }

      this.react.resultCount = 0;
    }
  }

  updateResultCount() {
    this.react.resultCount = 0;

    for (const elem of this.elems) {
      for (const editor of elem.react.editors) {
        this.react.resultCount += (
          editor.state as any
        ).findAndReplace$.results.length;
      }
    }
  }

  async focusCurrentResult() {
    const elemInfo = this.elemInfos[this.elemIndex];

    if (elemInfo == null) {
      return;
    }

    let parent = elemInfo.elem.react.region;

    while (parent?.type === 'note') {
      if (parent.react.collapsing.collapsed) {
        parent.react.collapsing.collapsed = false;
      }

      parent = parent.react.region;
    }

    if (elemInfo.elem?.type === 'note' && this.editorIndex > 0) {
      if (elemInfo.elem.react.collapsing.collapsed) {
        elemInfo.elem.react.collapsing.collapsed = false;
      }
    }

    const editor = elemInfo.editors[this.editorIndex];

    if (editor == null) {
      return;
    }

    const result = (editor.state as any).findAndReplace$.results[
      this.resultIndex
    ];

    if (result == null) {
      return;
    }

    if (this.page.editing.editor !== editor) {
      await this.page.editing.start(
        elemInfo.elem,
        elemInfo.elem.type === 'note' &&
          elemInfo.elem.react.body.editor === editor
          ? 'body'
          : 'head',
      );
    }

    const resultElems = editor.options.element.querySelectorAll('.find-result');

    editor.commands.setTextSelection(result);
    editor.commands.focus(undefined, { scrollIntoView: false });

    scrollIntoView(
      { camera: this.page.camera, id: this.page.id },
      resultElems[this.resultIndex],
      {
        centerCamera: true,
      },
    );
  }

  /** How many results each editor has now, in the shape the cursor needs. */
  private _counts(): FindCounts {
    return this.elemInfos.map((info) =>
      info.editors.map((editor) => this._results(editor).length),
    );
  }

  private _results(editor: Editor): Range[] {
    return (editor.state as any).findAndReplace$.results;
  }

  private get _cursor(): FindCursor {
    return {
      elem: this.elemIndex,
      editor: this.editorIndex,
      result: this.resultIndex,
    };
  }

  private _moveTo(cursor: FindCursor | null) {
    if (cursor == null) {
      return;
    }

    this.elemIndex = cursor.elem;
    this.editorIndex = cursor.editor;
    this.resultIndex = cursor.result;
  }

  async findNext() {
    if (this.firstInteraction) {
      this.firstInteraction = false;

      this._moveTo(firstResult(this._counts()));
    } else {
      this._moveTo(nextResult(this._cursor, this._counts()));
    }

    await this.focusCurrentResult();
  }

  async findPrev() {
    this._moveTo(prevResult(this._cursor, this._counts()));

    await this.focusCurrentResult();
  }

  async replace(replacement: string) {
    this.firstInteraction = false;

    const elemInfo = this.elemInfos[this.elemIndex];

    if (elemInfo == null) {
      return;
    }

    const editor = elemInfo.editors[this.editorIndex];

    if (editor == null) {
      return;
    }

    const result = (editor.state as any).findAndReplace$.results[
      this.resultIndex
    ];

    if (result == null) {
      return;
    }

    replaceText(editor, result, replacement);

    if (!replacement.includes(this.findTerm)) {
      this.resultIndex--;
    }

    await this.findNext();

    this.updateResultCount();
  }

  replaceAll(replacement: string) {
    for (const elemInfo of this.elemInfos) {
      for (const editor of elemInfo.editors) {
        for (const result of (editor.state as any).findAndReplace$.results
          .slice()
          .reverse()) {
          replaceText(editor, result, replacement);
        }
      }
    }

    this.updateResultCount();
  }
}

function replaceText(editor: Editor, range: Range, replacement: string) {
  if (replacement !== '') {
    editor.commands.insertContentAt(range, replacement);
  } else {
    editor.commands.deleteRange(range);
  }
}
