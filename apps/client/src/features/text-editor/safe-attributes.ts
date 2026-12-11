/**
 * Everything in a page is written by whoever can edit it, and the editor's
 * stock extensions copy several of those values into `style`, `class`, `rel`
 * and `target` as they are. These put each one back inside what the app itself
 * would have written. (Video addresses: `youtube-video/utils.ts`.)
 */
import CodeBlockLowlightExtension from '@tiptap/extension-code-block-lowlight';
import CollaborationCursor from '@tiptap/extension-collaboration-cursor';
import LinkExtension from '@tiptap/extension-link';
import TextAlignExtension from '@tiptap/extension-text-align';
import type { Node as ProseMirrorNode } from 'prosemirror-model';
import { yCursorPlugin } from 'y-prosemirror';

export const SafeLinkExtension = LinkExtension.extend({
  // Only the address is taken from the document: `rel="opener"` would let the
  // opened site redirect this tab, and a class can dress a link as anything.
  // The library drops a `javascript:` address itself.
  renderHTML({ HTMLAttributes, mark }) {
    const href =
      typeof HTMLAttributes.href === 'string' ? HTMLAttributes.href : '';

    return this.parent?.({ HTMLAttributes: { href }, mark }) ?? ['a', 0];
  },
});

export const SafeTextAlignExtension = TextAlignExtension.extend({
  addGlobalAttributes() {
    const { alignments } = this.options;

    return (this.parent?.() ?? []).map((group) => ({
      ...group,
      attributes: {
        textAlign: {
          ...group.attributes.textAlign,
          renderHTML: (attributes: Record<string, unknown>) =>
            alignments.includes(attributes.textAlign as string)
              ? { style: `text-align: ${attributes.textAlign}` }
              : {},
        },
      },
    }));
  },
});

const CODE_LANGUAGE = /^[\w+#.-]+$/;

export const SafeCodeBlockExtension = CodeBlockLowlightExtension.extend({
  // The language becomes a class name: no spaces, so it stays one
  renderHTML({ node, HTMLAttributes }) {
    const language =
      typeof node.attrs.language === 'string' &&
      CODE_LANGUAGE.test(node.attrs.language)
        ? node.attrs.language
        : null;

    // The library reads nothing of the node but its attributes
    return (
      this.parent?.({
        node: {
          attrs: { ...node.attrs, language },
        } as unknown as ProseMirrorNode,
        HTMLAttributes,
      }) ?? ['pre', ['code', 0]]
    );
  },
});

const FALLBACK_CURSOR_COLOR = '#FFA500';

/** Other people's presence is theirs to write: a colour is `#RRGGBB` or this */
export function cursorColor(color: unknown) {
  return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)
    ? color
    : FALLBACK_CURSOR_COLOR;
}

function cursorLabel(user: { name?: unknown; color?: unknown }) {
  const color = cursorColor(user.color);

  const base = document.createElement('span');
  base.classList.add('collaboration-cursor__base');

  const caret = document.createElement('div');
  caret.classList.add('collaboration-cursor__caret');
  caret.style.backgroundColor = color;

  const label = document.createElement('div');
  label.classList.add('collaboration-cursor__label');
  label.style.backgroundColor = color;
  label.textContent = String(user.name ?? '');

  base.append(caret, label);

  return base;
}

// The library hands its cursor builder to y-prosemirror but not one for the
// selection, whose default puts the colour into a `style` string
export const SafeCollaborationCursor = CollaborationCursor.extend({
  addProseMirrorPlugins() {
    return [
      yCursorPlugin(this.options.provider.awareness, {
        cursorBuilder: cursorLabel,
        selectionBuilder: (user: { color?: unknown }) => ({
          style: `background-color: ${cursorColor(user.color)}70`,
          class: 'ProseMirror-yjs-selection',
        }),
      }),
    ];
  },
});
