import { describe, expect, it } from 'vitest';

import {
  initialStateTag,
  readInitialState,
} from '../src/shared/utils/initial-state';

const documentWith = (tag: string) => ({
  getElementById: () =>
    ({ textContent: />(.*)<\/script>$/s.exec(tag)?.[1] ?? null }) as never,
});

describe('the state in a prerendered page', () => {
  it('comes back as it went, and cannot end its own tag', () => {
    const state = { app: { text: '</script><script>x()</script> $& "a"' } };
    const tag = initialStateTag(state);

    expect(tag.match(/<\/script>/g)).toHaveLength(1);
    expect(readInitialState(documentWith(tag))).toEqual(state);
  });

  it('is absent from a page that was not rendered', () => {
    expect(readInitialState({ getElementById: () => null })).toBeUndefined();
  });
});
