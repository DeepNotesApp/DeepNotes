/**
 * A page's document is hostile input: any editor of it writes any value into
 * any attribute, and every viewer's editor renders it. This walks the real
 * schema, so a new node, mark or attribute is covered without being listed.
 */
import { getSchema } from '@tiptap/core';
import type { DOMOutputSpec } from 'prosemirror-model';
import { cursorColor } from 'src/features/text-editor/safe-attributes';
import { extensions } from 'src/features/text-editor/tiptap/extensions';
import {
  getYoutubeEmbedUrl,
  parseYoutubeUrl,
} from 'src/features/text-editor/youtube-video/utils';
import { describe, expect, it, vi } from 'vitest';

vi.mock('src/features/text-editor/image-resize/NodeView.vue', () => ({
  default: {},
}));
vi.mock('src/features/text-editor/inline-math/NodeView.vue', () => ({
  default: {},
}));
vi.mock('src/features/text-editor/math-block/NodeView.vue', () => ({
  default: {},
}));
vi.mock('src/features/text-editor/youtube-video/NodeView.vue', () => ({
  default: {},
}));

const HOSTILE = [
  'javascript:alert(1)//%0A/embed/',
  'JaVaScRiPt:alert(1)',
  'data:text/html,<script>alert(1)</script>/embed/',
  'vbscript:msgbox',
  'left; position: fixed; inset: 0; background: url(https://evil.example/x)',
  'x" onmouseover="alert(1)',
  'opener fixed inset-0',
];

/** Elements whose address loads or runs something without being asked */
const FRAMES = ['iframe', 'frame', 'object', 'embed', 'script', 'base'];

interface Element {
  tag: string;
  attributes: Record<string, unknown>;
}

/** The elements a `toDOM` array describes */
function elements(spec: DOMOutputSpec | unknown): Element[] {
  if (!Array.isArray(spec)) {
    return [];
  }

  const [tag, second, ...rest] = spec;
  const hasAttributes =
    second != null && typeof second === 'object' && !Array.isArray(second);

  return [
    { tag: String(tag), attributes: hasAttributes ? second : {} },
    ...(hasAttributes ? rest : [second, ...rest]).flatMap(elements),
  ];
}

function dangers({ tag, attributes }: Element) {
  return Object.entries(attributes).flatMap(([name, value]) => {
    if (value == null) {
      return [];
    }

    const text = String(value);
    const found =
      (['href', 'src', 'action', 'data'].includes(name) &&
        /^\s*(javascript|data:text|vbscript)/i.test(text) &&
        // An image cannot run anything
        tag !== 'img') ||
      (FRAMES.includes(tag) &&
        name === 'src' &&
        !text.startsWith('https://www.youtube-nocookie.com/embed/')) ||
      (name === 'style' && /position|url\(/i.test(text)) ||
      (name === 'class' && /\s(fixed|inset-0)\b|^opener /.test(text)) ||
      (name === 'rel' && /(^|\s)opener/.test(text)) ||
      /^on/i.test(name);

    return found ? [`<${tag} ${name}="${text}">`] : [];
  });
}

const schema = getSchema(extensions());

const cases = [
  ...Object.values(schema.nodes).map((type) => ({ kind: 'node', type })),
  ...Object.values(schema.marks).map((type) => ({ kind: 'mark', type })),
]
  .filter(({ type }) => type.spec.toDOM != null)
  .flatMap(({ kind, type }) =>
    Object.keys(type.spec.attrs ?? {}).map((attribute) => ({
      kind,
      name: type.name,
      attribute,
    })),
  );

describe('values from the shared document', () => {
  it('has attributes to check', () => {
    expect(cases.map(({ name }) => name)).toEqual(
      expect.arrayContaining(['youtube', 'link', 'image', 'codeBlock']),
    );
  });

  it.each(cases)(
    '$kind $name: $attribute cannot become code or an overlay',
    ({ kind, name, attribute }) => {
      for (const hostile of HOSTILE) {
        const found = (() => {
          if (kind === 'mark') {
            const mark = schema.marks[name].create({ [attribute]: hostile });

            return elements(mark.type.spec.toDOM!(mark, true));
          }

          // Not `create`, which would check content that does not matter here
          const type = schema.nodes[name];
          const node = {
            type,
            attrs: {
              ...type.defaultAttrs,
              ...Object.fromEntries(
                Object.keys(type.spec.attrs!).map((key) => [
                  key,
                  type.spec.attrs![key].default,
                ]),
              ),
              [attribute]: hostile,
            },
          };

          return elements(type.spec.toDOM!(node as never));
        })();

        expect(found.flatMap(dangers)).toEqual([]);
      }
    },
  );
});

describe('YouTube addresses', () => {
  const embed = 'https://www.youtube-nocookie.com/embed/';

  it.each([
    ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['//youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
    ['https://m.youtube.com/watch?v=abc&feature=share', 'abc'],
    ['https://youtu.be/abc?si=xyz', 'abc'],
    ['https://www.youtube.com/embed/abc?si=xyz', 'abc'],
    ['https://www.youtube-nocookie.com/embed/abc', 'abc'],
    ['https://www.youtube.com/shorts/abc', 'abc'],
    ['https://www.youtube.com/live/abc', 'abc'],
    ['https://youtu.be/abc?t=1m30s', 'abc?start=90'],
    ['https://www.youtube.com/embed/abc?start=12', 'abc?start=12'],
    ['https://www.youtube.com/watch?v=abc&list=PL1', 'abc?list=PL1'],
    ['https://www.youtube.com/playlist?list=PL1', 'videoseries?list=PL1'],
    [
      'https://www.youtube.com/embed/videoseries?list=PL1',
      'videoseries?list=PL1',
    ],
  ])('%s', (stored, path) => {
    expect(getYoutubeEmbedUrl(stored)).toBe(`${embed}${path}`);
  });

  it.each([
    'javascript:alert(1)//%0A/embed/',
    'javascript://youtube.com/%0Aalert(1)',
    'data:text/html,<script>alert(1)</script>/embed/',
    'https://evil.example/embed/x',
    'https://youtube.com.evil.example/embed/x',
    'https://evil.example/?u=https://youtube.com/embed/x',
    'https://youtube.com@evil.example/embed/x',
    'https://www.youtube.com/channel/abc',
    'https://www.youtube.com/@someone',
    'https://www.youtube.com/watch?v=a"b',
    '',
    null,
    undefined,
    { toString: () => 'https://youtu.be/abc' },
  ])('refuses %s', (stored) => {
    expect(parseYoutubeUrl(stored)).toBeNull();
  });

  it('takes a start only if it is a positive whole number', () => {
    expect(getYoutubeEmbedUrl('https://youtu.be/abc', 5)).toBe(
      `${embed}abc?start=5`,
    );
    expect(getYoutubeEmbedUrl('https://youtu.be/abc', '5&autoplay=1')).toBe(
      `${embed}abc`,
    );
  });
});

describe('cursor colours', () => {
  it('keeps what the app writes and replaces anything else', () => {
    expect(cursorColor('#B30059')).toBe('#B30059');
    expect(cursorColor('red; position: fixed')).toBe('#FFA500');
    expect(cursorColor(undefined)).toBe('#FFA500');
  });
});
