import { nameToEmoji } from 'gemoji';
import { Marked, type TokenizerExtension, type Tokens } from 'marked';

// A Markdown file as the HTML a note's editor reads. What the editor's schema
// does not know is dropped by it, so this needs no sanitizing of its own.

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0).toString()};`);

/** An inline or block rule, written as `tokenizer` and `renderer` in one. */
function rule(input: {
  name: string;
  level: 'block' | 'inline';
  opening: string;
  pattern: RegExp;
  render: (match: string[]) => string | undefined;
}) {
  return {
    name: input.name,
    level: input.level,
    start: (source: string) => {
      const index = source.indexOf(input.opening);

      return index < 0 ? undefined : index;
    },
    tokenizer(source: string) {
      const match = input.pattern.exec(source);
      const html = match == null ? undefined : input.render([...match]);

      return html == null
        ? undefined
        : { type: input.name, raw: match?.[0] ?? '', html };
    },
    renderer: (token: Tokens.Generic) => token.html as string,
  } satisfies TokenizerExtension & { renderer: unknown };
}

const extensions = [
  rule({
    name: 'mathBlock',
    level: 'block',
    opening: '$$',
    pattern: /^\$\$([\s\S]+?)\$\$[ \t]*(?:\n|$)/,
    render: ([, math = '']) =>
      `<math-block>${escapeHtml(math.trim())}</math-block>\n`,
  }),
  rule({
    name: 'inlineMath',
    level: 'inline',
    opening: '$',
    // As pandoc reads it, so that "$5 and $10" stays text
    pattern: /^\$\$?(?![\s$])((?:\\.|[^$\n\\])+?)(?<!\s)\$\$?(?!\d)/,
    render: ([, math = '']) => `<inline-math>${escapeHtml(math)}</inline-math>`,
  }),
  rule({
    name: 'underline',
    level: 'inline',
    opening: '__',
    pattern: /^__(?=[^\s_])([^\n]*?[^\s_])__(?![\p{L}\p{N}_])/u,
    render: ([, text = '']) => `<u>${markdown.parseInline(text) as string}</u>`,
  }),
  rule({
    name: 'emoji',
    level: 'inline',
    opening: ':',
    pattern: /^:([a-z0-9_+-]+):/,
    render: ([, name = '']) =>
      Object.hasOwn(nameToEmoji, name) ? nameToEmoji[name] : undefined,
  }),
  // `![alt](url =100x50)`, with either size left out
  rule({
    name: 'sizedImage',
    level: 'inline',
    opening: '![',
    pattern: /^!\[([^\]\n]*)\]\((\S+) +=(\d*)x(\d*)\)/,
    render: ([, alt = '', url = '', width, height]) =>
      `<img src="${escapeHtml(url)}" alt="${escapeHtml(alt)}"${
        width ? ` width="${width}"` : ''
      }${height ? ` height="${height}"` : ''}>`,
  }),
];

const markdown: Marked = new Marked({
  gfm: true,
  extensions,
  renderer: {
    // A list of `[ ]` and `[x]` items is the editor's task list
    list(body: string, ordered: boolean, start: number | '') {
      if (body.startsWith('<li data-type="taskItem"')) {
        return `<ul data-type="taskList">\n${body}</ul>\n`;
      }

      const tag = ordered ? 'ol' : 'ul';
      const from = ordered && start !== 1 ? ` start="${start}"` : '';

      return `<${tag}${from}>\n${body}</${tag}>\n`;
    },
    listitem(text: string, task: boolean, checked: boolean) {
      return task
        ? `<li data-type="taskItem" data-checked="${checked}">${text.trimStart()}</li>\n`
        : `<li>${text}</li>\n`;
    },
    checkbox: () => '',
    // Without the final line break, which would be a blank line in the block
    code(code: string, language: string | undefined) {
      const attribute = language
        ? ` class="language-${escapeHtml(language.split(/\s/)[0] ?? '')}"`
        : '';

      return `<pre><code${attribute}>${escapeHtml(
        code.replace(/\n$/, ''),
      )}</code></pre>\n`;
    },
  },
});

export function markdownToNoteHtml(source: string) {
  return markdown.parse(source.replace(/\r\n?/g, '\n')) as string;
}
