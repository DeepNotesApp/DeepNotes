// The currencies Pro is sold in. The Stripe prices carry an amount for each
export const CURRENCIES = ['usd', 'brl', 'eur', 'gbp'] as const;

export type Currency = (typeof CURRENCIES)[number];

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  usd: 'US$',
  brl: 'R$',
  eur: '€',
  gbp: '£',
};

const EURO_COUNTRIES = new Set(
  'AD AT AX BE BG BL CY DE EE ES FI FR GF GP GR HR IE IT LT LU LV MC ME MF MQ MT NL PM PT RE SI SK SM VA XK YT'.split(
    ' ',
  ),
);
const POUND_COUNTRIES = new Set(['GB', 'GG', 'IM', 'JE']);

export function currencyForCountry(country: unknown): Currency {
  if (country === 'BR') {
    return 'brl';
  }
  if (typeof country === 'string' && EURO_COUNTRIES.has(country)) {
    return 'eur';
  }
  if (typeof country === 'string' && POUND_COUNTRIES.has(country)) {
    return 'gbp';
  }

  return 'usd';
}

export function parseCurrency(value: unknown): Currency | undefined {
  return CURRENCIES.find((currency) => currency === value);
}
