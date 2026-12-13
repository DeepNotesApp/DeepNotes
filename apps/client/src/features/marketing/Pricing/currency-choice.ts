import { type Currency, parseCurrency } from '@deeplib/misc';
import { ref } from 'vue';

const KEY = 'currency';

/**
 * The currency prices are shown in: what the visitor picked before, else what
 * the server says for their country. US dollars until either is known.
 */
export function createCurrencyChoice(input: {
  storage: () => Pick<Storage, 'getItem' | 'setItem'>;
  detect: () => Promise<Currency>;
}) {
  const currency = ref<Currency>('usd');
  let picked = false;

  return {
    currency,

    choose(value: Currency) {
      picked = true;
      currency.value = value;
      input.storage().setItem(KEY, value);
    },

    async load() {
      const stored = parseCurrency(input.storage().getItem(KEY));

      if (stored != null) {
        currency.value = stored;
        return;
      }

      try {
        const detected = await input.detect();

        // A pick made while waiting wins
        if (!picked) {
          currency.value = detected;
        }
      } catch {
        // Dollars stay
      }
    },
  };
}
