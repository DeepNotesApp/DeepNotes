import type { Pages } from 'src/features/pages/pages';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, effectScope, ref } from 'vue';

type Runtime = typeof import('../src/core/app-runtime-state');

let runtime: Runtime;

const title = ref('first');

function fakePages() {
  const heading = computed(() => title.value.toUpperCase());

  return { heading, destroy: vi.fn() };
}

type FakePages = ReturnType<typeof fakePages>;

const read = () => runtime.appRuntime.pages as unknown as FakePages;

beforeEach(async () => {
  vi.resetModules();
  runtime = await import('../src/core/app-runtime-state');
  title.value = 'first';
});

const provideFakePages = () =>
  runtime.provideRuntimePart(
    'createPages',
    () => () => fakePages() as unknown as Pages,
  );

describe('appRuntime', () => {
  it('says so when read before the app started it', () => {
    expect(() => runtime.appRuntime.tiptap).toThrow('tiptap');
    expect(() => runtime.appRuntime.realtime).toThrow('realtime');
    expect(() => runtime.appRuntime.pages).toThrow('createPages');
  });

  it('keeps one page system until it is closed, then makes another', () => {
    provideFakePages();

    const first = read();
    expect(read()).toBe(first);

    runtime.closePages();
    expect(first.destroy).toHaveBeenCalledTimes(1);

    expect(read()).not.toBe(first);
  });

  it('keeps the page system reactive after its first reader is gone', () => {
    provideFakePages();

    const component = effectScope();
    const pages = component.run(read);
    component.stop();

    title.value = 'second';

    expect(pages?.heading.value).toBe('SECOND');
  });
});
