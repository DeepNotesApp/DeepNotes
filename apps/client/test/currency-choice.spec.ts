import { currencyForCountry } from '@deeplib/misc';
import { describe, expect, it, vi } from 'vitest';

import { createCurrencyChoice } from '../src/features/marketing/Pricing/currency-choice';

function storage(initial?: string) {
  const values = new Map(initial ? [['currency', initial]] : []);

  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

describe('the currency prices are shown in', () => {
  it('follows the country', () => {
    expect(
      ['BR', 'PT', 'GB', 'JP', undefined].map(currencyForCountry),
    ).toEqual(['brl', 'eur', 'gbp', 'usd', 'usd']);
  });

  it('is what was picked before, whatever the country', async () => {
    const detect = vi.fn(async () => 'brl' as const);
    const { currency, load } = createCurrencyChoice({
      storage: () => storage('eur'),
      detect,
    });

    await load();

    expect(currency.value).toBe('eur');
    expect(detect).not.toHaveBeenCalled();
  });

  it('is kept when picked while the country is being looked up', async () => {
    const store = storage('junk');
    const { currency, load, choose } = createCurrencyChoice({
      storage: () => store,
      detect: async () => 'brl',
    });

    const loading = load();
    choose('gbp');
    await loading;

    expect(currency.value).toBe('gbp');
    expect(store.getItem('currency')).toBe('gbp');
  });

  it('stays in dollars when the lookup fails', async () => {
    const { currency, load } = createCurrencyChoice({
      storage: () => storage(),
      detect: async () => {
        throw new Error('offline');
      },
    });

    await load();

    expect(currency.value).toBe('usd');
  });
});
