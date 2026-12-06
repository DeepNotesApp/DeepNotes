// Our wrapper components (DeepBtn, TextField...) forward Quasar's props with
// v-bind="$attrs". Vue 3.2 ignored `interface Props extends QBtnProps`, so the
// props stayed in $attrs. Vue >= 3.3 resolves the type and declares every prop,
// which removes them from $attrs: the wrapped component then gets no label,
// color, model-value... Marking the base with /* @vue-ignore */ keeps the old
// behavior. Without it the page still builds, and only renders wrong.
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(__dirname, '../src');

function vueFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);

    return statSync(file).isDirectory()
      ? vueFiles(file)
      : file.endsWith('.vue')
      ? [file]
      : [];
  });
}

// Components that really use the resolved props (tiptap passes them one by one)
const ALLOWED = ['features/text-editor/'];

describe('components that extend a props type', () => {
  it('mark the base with @vue-ignore so props keep falling through', () => {
    const offenders: string[] = [];

    for (const file of vueFiles(SRC)) {
      const relative = path.relative(SRC, file).split(path.sep).join('/');

      if (ALLOWED.some((prefix) => relative.startsWith(prefix))) {
        continue;
      }

      const source = readFileSync(file, 'utf8');

      for (const match of source.matchAll(
        /interface\s+\w+\s+extends\s+(?!\/\*\s*@vue-ignore\s*\*\/)(\w+)/g,
      )) {
        if (/Props$/.test(match[1])) {
          offenders.push(`${relative}: extends ${match[1]}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
