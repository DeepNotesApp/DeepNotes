import { describe, expect, it } from 'vitest';

import { markdownToNoteHtml } from '../src/features/properties/note/markdown';

const html = (source: string) => markdownToNoteHtml(source).trim();

describe('a Markdown file, as a note', () => {
  it('keeps the lines of a code block', () => {
    expect(html('```js\nconst a = 1;\n\nconst b = "$x$";\n```')).toBe(
      '<pre><code class="language-js">const a = 1;\n\nconst b = &#34;$x$&#34;;</code></pre>',
    );
  });

  it('keeps the words of a wrapped line apart', () => {
    expect(html('one\ntwo')).toBe('<p>one\ntwo</p>');
  });

  it('keeps every paragraph of a quote', () => {
    expect(html('> one\n>\n> two')).toBe(
      '<blockquote>\n<p>one</p>\n<p>two</p>\n</blockquote>',
    );
  });

  it('reads math, but not prices', () => {
    expect(html('so $a<b$ holds')).toBe(
      '<p>so <inline-math>a&#60;b</inline-math> holds</p>',
    );
    expect(html('$$\n\\sum_i x_i\n$$')).toBe(
      '<math-block>\\sum_i x_i</math-block>',
    );
    expect(html('$5 and $10')).toBe('<p>$5 and $10</p>');
    expect(html('`$a$`')).toBe('<p><code>$a$</code></p>');
  });

  it('reads tables, strikethrough, underline and emoji names', () => {
    expect(html('| a |\n|---|\n| 1 |')).toContain('<table>');
    expect(html('~~gone~~')).toBe('<p><del>gone</del></p>');
    expect(html('__under *this*__')).toBe('<p><u>under <em>this</em></u></p>');
    expect(html('**bold** :smile: :no-such-name: 12:30:45')).toBe(
      '<p><strong>bold</strong> 😄 :no-such-name: 12:30:45</p>',
    );
  });

  it('reads task lists as the editor writes them', () => {
    expect(html('- [x] done\n- [ ] not')).toBe(
      '<ul data-type="taskList">\n<li data-type="taskItem" data-checked="true">done</li>\n<li data-type="taskItem" data-checked="false">not</li>\n</ul>',
    );
    expect(html('1. a\n2. b')).toBe('<ol>\n<li>a</li>\n<li>b</li>\n</ol>');
  });

  it('reads the size of an image', () => {
    expect(html('![a "b"](https://x.test/i.png =100x)')).toBe(
      '<p><img src="https://x.test/i.png" alt="a &#34;b&#34;" width="100"></p>',
    );
  });
});
