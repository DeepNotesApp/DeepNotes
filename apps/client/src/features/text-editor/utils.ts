import type { NodeName } from '@stdlib/misc';
import type { ChainedCommands, Editor } from '@tiptap/vue-3';
import type { tiptap } from 'src/features/text-editor/tiptap';

export function isTiptapEditorEmpty(editor: Editor) {
  const html = editor.getHTML();

  return (
    editor.isEmpty ||
    html === '<p style="text-align: left"></p>' ||
    html === '<p style="text-align: center"></p>' ||
    html === '<p style="text-align: right"></p>' ||
    html === '<p style="text-align: justify"></p>' ||
    html === '<h1></h1>' ||
    html === '<h2></h2>' ||
    html === '<h3></h3>'
  );
}

export function unsetNode(
  tiptapApi: Pick<ReturnType<typeof tiptap>, 'isNodeActive'>,
  editor: Editor,
  chain: ChainedCommands,
  name: NodeName,
  attrs?: Record<string, unknown>,
) {
  if (tiptapApi.isNodeActive(editor.state, name, attrs)) {
    return chain.setNode('paragraph');
  }

  return chain;
}
