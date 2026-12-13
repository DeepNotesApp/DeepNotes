import { beforeEach, describe, expect, it, vi } from 'vitest';

import { stubSecrets } from './support/world';

// Importing the procedure loads modules that read their secrets right away
stubSecrets();

const { createCheckoutSession } = await import(
  '../src/trpc/api/users/account/stripe/create-checkout-session'
);

function setup(
  subscriptions: { product: string; status: string }[],
  input: { currency?: 'brl' } = {},
) {
  const create = vi.fn(async () => ({ url: 'https://checkout.test' }));
  const patch = vi.fn(async () => undefined);

  const ctx = {
    userId: 'user-1',
    req: { headers: { origin: 'https://elsewhere.test' } },
    usingLocks: (_resources: string[], routine: (s: []) => unknown) =>
      routine([]),
    assertNonDemoAccount: async () => {},
    dataAbstraction: { hget: async () => 'cus_1', patch },
    stripe: {
      customers: { retrieve: async () => ({ id: 'cus_1' }) },
      prices: { retrieve: async () => ({ product: 'prod_deepnotes' }) },
      subscriptions: {
        list: async () => ({
          data: subscriptions.map(({ product, status }, index) => ({
            id: `sub_${index}`,
            status,
            items: { data: [{ price: { product } }] },
          })),
        }),
      },
      checkout: { sessions: { create } },
    },
  };

  return {
    create,
    patch,
    run: () => createCheckoutSession({ ctx: ctx as any, input }),
  };
}

describe('starting a checkout', () => {
  beforeEach(() => {
    vi.stubEnv('CLIENT_URL', 'https://app.test');
  });

  it.each([
    ['another product of the account', 'prod_other', 'active'],
    ['a payment that never finished', 'prod_deepnotes', 'incomplete'],
  ])('is not taken for a subscription: %s', async (_title, product, status) => {
    const { create, patch, run } = setup([{ product, status }]);

    await expect(run()).resolves.toEqual({
      checkoutSessionUrl: 'https://checkout.test',
    });
    expect(patch).not.toHaveBeenCalled();
    // Back to the configured address, whatever the request claims
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        success_url: 'https://app.test/subscribed#/subscribed',
        excluded_payment_method_types: ['boleto'],
      }),
    );
  });

  it('is in the currency the visitor saw', async () => {
    const { create, run } = setup([], { currency: 'brl' });

    await run();

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ currency: 'brl' }),
    );
  });

  it('is left to Stripe when it refuses the currency', async () => {
    const { create, run } = setup([], { currency: 'brl' });
    create.mockRejectedValueOnce(
      Object.assign(new Error('currency'), {
        type: 'StripeInvalidRequestError',
      }),
    );

    await expect(run()).resolves.toEqual({
      checkoutSessionUrl: 'https://checkout.test',
    });
    expect(create).toHaveBeenCalledTimes(2);
    expect(create.mock.lastCall).not.toEqual([
      expect.objectContaining({ currency: 'brl' }),
    ]);
  });

  it('is refused to someone who pays already, who is made Pro', async () => {
    const { create, patch, run } = setup([
      { product: 'prod_deepnotes', status: 'past_due' },
    ]);

    await expect(run()).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(patch).toHaveBeenCalledWith('user', 'user-1', {
      plan: 'pro',
      subscription_id: 'sub_0',
    });
    expect(create).not.toHaveBeenCalled();
  });
});
