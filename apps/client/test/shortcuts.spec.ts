import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';

import type { Mod } from '../src/features/toolbar/shortcuts';
import {
  bindingLabel,
  keymap,
  matching,
} from '../src/features/toolbar/shortcuts';

const mac = vi.hoisted(() => ({ is: false }));

vi.mock('src/shared/utils/platform', () => ({ isApple: () => mac.is }));
vi.mock('src/shared/utils/helpers', () => ({}));

import { modsMatch } from '../src/shared/utils/misc';

const names = { ctrl: 'Ctrl', alt: 'Alt' };

describe('the keymap', () => {
  it('gives no two shortcuts of one scope the same binding', () => {
    const repeated: string[] = [];

    for (const [scope, ids] of Object.entries(keymap)) {
      const seen = new Map<string, string>();

      for (const [id, binding] of Object.entries(ids)) {
        const label = bindingLabel(binding, names);

        if (seen.has(label)) {
          repeated.push(`${scope}: ${seen.get(label)} and ${id} (${label})`);
        }

        seen.set(label, id);
      }
    }

    expect(repeated).toEqual([]);
  });

  it('has the toolbar advertise only bindings that exist, and and in the canvas, where the toolbar acts on what is selected', () => {
    const toolbar = readFileSync(
      path.join(__dirname, '../src/features/toolbar/toolbar-groups.ts'),
      'utf8',
    );

    const advertised = [
      ...toolbar.matchAll(/tooltip: `[^`]*?\\n\((.*?)\)`/g),
    ].map(([, text]) =>
      text
        .replaceAll('${getCtrlKeyName()}', 'Ctrl')
        .replaceAll('${getAltKeyName()}', 'Alt'),
    );

    const known = new Set(
      Object.values(keymap.canvas).map((binding) =>
        bindingLabel(binding, names),
      ),
    );

    expect(advertised.length).toBeGreaterThan(20);
    expect(advertised.filter((label) => !known.has(label))).toEqual([]);
  });
});

describe('the label of a binding', () => {
  it('is written as people write it', () => {
    expect(bindingLabel([['Control', 'Shift'], 'KeyK'], names)).toBe(
      'Ctrl + Shift + K',
    );
    expect(bindingLabel([['Alt'], 'Digit0'], names)).toBe('Alt + 0');
    expect(bindingLabel([['Control'], 'Comma'], names)).toBe('Ctrl + ,');
    expect(bindingLabel([[], 'ArrowLeft'], names)).toBe('Left');
    expect(
      bindingLabel([['Control'], 'Space'], { ctrl: 'Cmd', alt: 'Option' }),
    ).toBe('Cmd + Space');
  });
});

describe('which shortcut a key is', () => {
  const pressed = (code: string, ...held: Mod[]) =>
    matching('canvas', { code }, (mods) => mods.join() === held.join());

  it('is found by its key and exactly its modifiers', () => {
    expect(pressed('KeyK', 'Control')).toEqual(['insertLink']);
    expect(pressed('KeyK', 'Control', 'Shift')).toEqual(['removeLink']);
    expect(pressed('KeyK')).toEqual([]);
    expect(pressed('Delete')).toEqual(['delete']);
  });

  it('keeps Alt+0 (remove heading) working in a text, as in the canvas', () => {
    const inText = (code: string, ...held: Mod[]) =>
      matching('text', { code }, (mods) => mods.join() === held.join());

    expect(inText('Digit0', 'Alt')).toEqual(['removeHeading']);
    expect(inText('Digit3', 'Alt')).toEqual(['heading3']);
  });
});

describe('modsMatch', () => {
  const event = (held: string[]) =>
    ({
      getModifierState: (mod: string) => held.includes(mod),
    }) as KeyboardEvent;

  it('does not change the list it is given, on a Mac either', () => {
    const wanted: Mod[] = ['Control', 'Shift'];

    mac.is = true;

    expect(modsMatch(event(['Meta', 'Shift']), wanted)).toBe(true);
    expect(modsMatch(event(['Meta', 'Shift']), wanted)).toBe(true);
    expect(wanted).toEqual(['Control', 'Shift']);

    mac.is = false;

    expect(modsMatch(event(['Control', 'Shift']), wanted)).toBe(true);
    expect(modsMatch(event(['Control']), wanted)).toBe(false);
  });
});
