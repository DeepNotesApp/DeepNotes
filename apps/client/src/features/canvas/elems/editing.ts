import type { MarkName, NodeName } from '@stdlib/misc';
import { watchUntilTrue } from '@stdlib/vue';
import type { ChainedCommands, Editor } from '@tiptap/vue-3';
import { every } from 'lodash';
import type { PageEnv } from 'src/features/canvas/page-env';
import { unsetNode } from 'src/features/text-editor/utils';
import type { ComputedRef, UnwrapNestedRefs } from 'vue';
import { computed, nextTick, reactive } from 'vue';

import type { PageArrow } from '../arrows/arrow';
import type { NoteTextSection } from '../notes/note';
import type { PageNote } from '../notes/note';
import type { Page } from '../page';

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<
  Page,
  'arrows' | 'collab' | 'notes' | 'readOnly' | 'selection'
>;

/** What this needs from the app around the page. */
type Env = Pick<PageEnv, 'tiptap'>;

export interface IEditingReact {
  elemId: string | null;

  elem: ComputedRef<PageNote | PageArrow | null>;
  active: ComputedRef<boolean>;
  section?: NoteTextSection;
  editor: ComputedRef<Editor | null>;
}

export class PageEditing {
  readonly page: PageDeps;
  readonly env: Env;

  private readonly react: UnwrapNestedRefs<IEditingReact>;

  constructor(input: { page: PageDeps; env: Env }) {
    this.page = input.page;
    this.env = input.env;

    this.react = reactive({
      elemId: null,

      elem: computed(
        () =>
          this.page.notes.fromId(this.react.elemId) ??
          this.page.arrows.fromId(this.react.elemId),
      ),

      active: computed(() => this.react.elem != null),

      editor: computed(() => {
        if (this.react.elem?.type === 'note') {
          const section = this.react.section;

          return section != null ? this.react.elem.react[section].editor : null;
        } else if (this.react.elem?.type === 'arrow') {
          return this.react.elem.react.editor;
        } else {
          return null;
        }
      }),
    });
  }

  get editor() {
    return this.react.editor;
  }
  get elemId() {
    return this.react.elemId;
  }
  get section() {
    return this.react.section;
  }

  /** The text section that has the cursor (what the toolbar formats). */
  focusSection(section: NonNullable<PageEditing['react']['section']>) {
    this.react.section = section;
  }
  get active() {
    return this.react.active;
  }

  async start(elem: PageNote | PageArrow, section?: NoteTextSection) {
    if (this.react.elemId === elem.id) {
      return;
    }

    if (this.react.active) {
      this.stop();
    }

    if (this.page.readOnly || elem.react.collab.readOnly) {
      return;
    }

    this.react.elemId = elem.id;

    if (elem.type === 'note') {
      if (section != null) {
        this.react.section = section;
      } else if (elem.react.topSection !== 'container') {
        this.react.section = elem.react.topSection;
      }
    }

    this.page.selection.set(elem);

    // iOS opens the on-screen keyboard only for a focus made while it handles
    // the tap, so nothing before the focus may wait for a timer, not even for
    // an elem just made to count as loaded. Two ticks: one draws it and makes
    // its editors, the next puts them in the document
    await nextTick();
    await nextTick();

    this._focus(elem);

    if (!elem.react.loaded) {
      await watchUntilTrue(() => elem.react.loaded);

      // Again: loading may have redrawn the text, and lost the selection
      this._focus(elem);
    }
  }

  private _focus(elem: PageNote | PageArrow) {
    // Editing may have stopped, or moved on, while waiting
    if (this.react.elemId !== elem.id) {
      return;
    }

    this.page.selection.set(elem);

    for (const editor of elem.react.editors) {
      editor.setEditable(true);
    }

    this.react.editor?.commands.focus('all', { scrollIntoView: false });
  }

  stop() {
    if (this.react.elem == null) {
      return;
    }

    for (const editor of this.react.elem.react.editors) {
      editor.commands.blur();

      editor.setEditable(false);
    }

    this.react.elemId = null;
  }

  /** Runs a text command on the text being edited, or else on all that is selected. */
  format(
    chainFunc: (chain: ChainedCommands, editor: Editor) => ChainedCommands,
  ) {
    this.page.collab.doc.transact(() => {
      if (this.react.editor != null) {
        chainFunc(this.react.editor.chain().focus(), this.react.editor).run();
      } else {
        for (const elem of this.page.selection.elems) {
          for (const editor of elem.react.editors) {
            chainFunc(editor.chain().selectAll(), editor).run();
          }
        }
      }
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the library or the caller decides the type
  toggleMark(name: MarkName, attribs?: Record<string, any>) {
    if (
      every(this.page.selection.elems, (elem) =>
        every(elem.react.editors, (editor) =>
          this.env.tiptap().isMarkActive(editor.state, name),
        ),
      )
    ) {
      this.format((chain) => chain.unsetMark(name));
    } else {
      this.format((chain) => chain.setMark(name, attribs));
    }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the library or the caller decides the type
  toggleNode(name: NodeName, attribs?: Record<string, any>) {
    if (
      every(this.page.selection.elems, (elem) =>
        every(elem.react.editors, (editor) =>
          this.env.tiptap().isNodeActive(editor.state, name, attribs),
        ),
      )
    ) {
      this.format((chain, editor) =>
        unsetNode(this.env.tiptap(), editor, chain, name, attribs),
      );
    } else {
      this.format((chain) => chain.setNode(name, attribs));
    }
  }
}
