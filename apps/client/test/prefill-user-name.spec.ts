import { textToBytes } from '@stdlib/misc';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';

const loading = vi.hoisted(() => ({
  finish: (_encryptedName: Uint8Array | undefined) => {},
}));

vi.mock('src/core/services', () => ({
  clientServices: () => ({
    realtime: {
      globalCtx: {
        hgetAsync: () =>
          new Promise((resolve) => {
            loading.finish = resolve;
          }),
      },
    },
    symmetricKeyring: { decrypt: (bytes: Uint8Array) => bytes },
  }),
}));
vi.mock('src/core/stores', () => ({ authStore: () => ({ userId: 'me' }) }));

describe('prefillUserName', () => {
  // `selfUserName` is made once per module
  beforeEach(() => vi.resetModules());

  async function prefill(typed: string, saved: string | undefined) {
    const { prefillUserName } = await import('src/core/self-user-name');
    const field = ref('');
    const done = prefillUserName(field);

    field.value = typed;
    await vi.waitFor(() => {
      loading.finish(saved == null ? undefined : textToBytes(saved));
    });
    await done;

    return field.value;
  }

  it('fills an empty field with the saved name', async () => {
    expect(await prefill('', 'Ana')).toBe('Ana');
  });

  it('keeps what was typed while the name was loading', async () => {
    expect(await prefill('Gus', undefined)).toBe('Gus');
    vi.resetModules();
    expect(await prefill('Gus', 'Ana')).toBe('Gus');
  });
});
