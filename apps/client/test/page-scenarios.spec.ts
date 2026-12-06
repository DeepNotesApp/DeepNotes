import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';

import { gestures, pointer } from './support/gestures';
import { scenarios } from './support/scenarios';

// The pointer is simulated: the test calls what the page hands over
vi.mock('@stdlib/misc', async (original) => ({
  ...(await original<object>()),
  listenPointerEvents: (_event: unknown, options: unknown) => {
    pointer.options = options;

    return () => undefined;
  },
}));

/**
 * What a real page does, step by step, in the flows of the canvas: selecting,
 * cloning, deleting, undoing, aligning, nesting, dragging, making arrows
 * (`support/scenarios.ts`, `support/gestures.ts`), compared with what it did
 * when this was recorded (`fixtures/page-scenarios.json`). A refactor that
 * changes any step shows up as a difference here, edge cases included (a read
 * only page, a note deleted while dragged, a drop on nothing).
 *
 * A change that is meant: `UPDATE_PAGE_SCENARIOS=1 pnpm vitest run
 * test/page-scenarios.spec.ts`, then read the diff of the fixture.
 *
 * `PAGE_RECORD=<file>` records to another file instead, to compare versions of
 * the code (run the same spec in a checkout of the old one).
 *
 * The record was first made on the code before the page controllers were split
 * (d7826095) and differed from it in two things only, both on purpose: a drop
 * with nothing selected no longer throws, and a note can no longer be moved
 * into itself or into what it holds.
 */
const fixture = path.join(__dirname, 'fixtures/page-scenarios.json');

async function record() {
  const out: Record<string, unknown> = {};

  for (const [name, run] of Object.entries({ ...scenarios, ...gestures })) {
    out[name] = await run();
  }

  return JSON.stringify(out, null, 2) + '\n';
}

describe('the page scenarios', () => {
  it('do what they did when recorded', async () => {
    const recorded = await record();

    if (process.env.PAGE_RECORD) {
      writeFileSync(process.env.PAGE_RECORD, recorded);

      return;
    }

    if (process.env.UPDATE_PAGE_SCENARIOS || !existsSync(fixture)) {
      mkdirSync(path.dirname(fixture), { recursive: true });
      writeFileSync(fixture, recorded);

      return;
    }

    expect(JSON.parse(recorded)).toEqual(
      JSON.parse(readFileSync(fixture, 'utf8')),
    );
  });
});
