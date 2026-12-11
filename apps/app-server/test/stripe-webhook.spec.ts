import Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { isSignatureError, webhook } from '../src/stripe-webhook';

const KNOWN = 'cus_known';

const PRODUCT = 'prod_deepnotes';

const subscription = (
  status: string,
  customer = KNOWN,
  { id = 'sub_1', product = PRODUCT } = {},
) => ({
  id,
  status,
  customer,
  items: { data: [{ price: { product } }] },
});

/**
 * `stored` is the subscription the user's plan comes from; `atStripe` is what
 * Stripe holds now (by default, what the event says)
 */
function setup(
  event: any,
  {
    stored = 'sub_1' as string | null,
    atStripe = undefined as ReturnType<typeof subscription>[] | undefined,
  } = {},
) {
  const held = atStripe ?? [event.data.object];
  const patch = vi.fn(async () => undefined);
  const hget = vi.fn(async (hash: string, id: string) => {
    if (hash === 'user') {
      return stored;
    }

    return id === KNOWN ? 'user-1' : undefined;
  });

  const ctx = {
    req: { rawBody: '{}', headers: { 'stripe-signature': 'x' } },
    stripe: {
      webhooks: { constructEventAsync: vi.fn(async () => event) },
      prices: { retrieve: vi.fn(async () => ({ product: PRODUCT })) },
      subscriptions: {
        retrieve: vi.fn(async (id: string) => held.find((s) => s.id === id)),
        list: vi.fn(async () => ({ data: held })),
      },
    },
    dataAbstraction: { hget, patch },
    usingLocks: (_resources: string[], routine: () => unknown) => routine(),
  };

  return { patch, run: () => webhook({ ctx: ctx as any }) };
}

describe('Stripe webhook', () => {
  beforeEach(() => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec_test');
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  it('upgrades the user when a subscription becomes active', async () => {
    const { patch, run } = setup({
      id: 'evt_1',
      type: 'customer.subscription.updated',
      data: {
        object: subscription('active'),
        previous_attributes: { status: 'incomplete' },
      },
    });

    await run();

    expect(patch).toHaveBeenCalledWith('user', 'user-1', {
      plan: 'pro',
      subscription_id: 'sub_1',
    });
  });

  it('still upgrades when the same event also changes cancel_at', async () => {
    const { patch, run } = setup({
      id: 'evt_2',
      type: 'customer.subscription.updated',
      data: {
        object: subscription('active'),
        previous_attributes: { status: 'past_due', cancel_at: null },
      },
    });

    await run();

    expect(patch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a cancelation being scheduled', { cancel_at: null }],
    ['an event without previous_attributes', undefined],
    ['an unrelated change', { default_payment_method: null }],
  ])('changes nothing for %s', async (_name, previous) => {
    const { patch, run } = setup({
      id: 'evt_3',
      type: 'customer.subscription.updated',
      data: { object: subscription('active'), previous_attributes: previous },
    });

    await expect(run()).resolves.toBeUndefined();
    expect(patch).not.toHaveBeenCalled();
  });

  it('does not upgrade for a status that is not active', async () => {
    const { patch, run } = setup({
      id: 'evt_4',
      type: 'customer.subscription.updated',
      data: {
        object: subscription('past_due'),
        previous_attributes: { status: 'active' },
      },
    });

    await run();

    expect(patch).not.toHaveBeenCalled();
  });

  it('downgrades only when the subscription is canceled', async () => {
    const canceled = setup({
      id: 'evt_5',
      type: 'customer.subscription.deleted',
      data: { object: subscription('canceled') },
    });

    await canceled.run();

    expect(canceled.patch).toHaveBeenCalledWith('user', 'user-1', {
      plan: 'basic',
      subscription_id: null,
    });

    const other = setup({
      id: 'evt_6',
      type: 'customer.subscription.deleted',
      data: { object: subscription('active') },
    });

    await other.run();

    expect(other.patch).not.toHaveBeenCalled();
  });

  it('acknowledges events about customers it does not know, so Stripe stops retrying', async () => {
    for (const type of [
      'customer.subscription.updated',
      'customer.subscription.deleted',
    ]) {
      const { patch, run } = setup({
        id: 'evt_7',
        type,
        data: {
          object: subscription(
            type.endsWith('deleted') ? 'canceled' : 'active',
            'cus_stranger',
          ),
          previous_attributes: { status: 'incomplete' },
        },
      });

      await expect(run()).resolves.toBeUndefined();
      expect(patch).not.toHaveBeenCalled();
    }
  });

  it('recognizes a bad signature by its class, not by a name a bundler can change', () => {
    expect(
      isSignatureError(
        new Stripe.errors.StripeSignatureVerificationError({} as any, '', ''),
      ),
    ).toBe(true);
    expect(isSignatureError(new Error('x'))).toBe(false);
  });

  const deleted = (object = subscription('canceled')) => ({
    id: 'evt_8',
    type: 'customer.subscription.deleted',
    data: { object },
  });
  const activated = (object = subscription('active')) => ({
    id: 'evt_9',
    type: 'customer.subscription.updated',
    data: { object, previous_attributes: { status: 'incomplete' } },
  });

  it('upgrades for a subscription that is born active', async () => {
    const { patch, run } = setup({
      id: 'evt_10',
      type: 'customer.subscription.created',
      data: { object: subscription('active') },
    });

    await run();

    expect(patch).toHaveBeenCalledWith('user', 'user-1', {
      plan: 'pro',
      subscription_id: 'sub_1',
    });
  });

  it('does not upgrade for another product of the account', async () => {
    const { patch, run } = setup(
      activated(subscription('active', KNOWN, { product: 'prod_other' })),
    );

    await run();

    expect(patch).not.toHaveBeenCalled();
  });

  it('does not upgrade for an event that Stripe has since undone', async () => {
    const { patch, run } = setup(activated(), {
      atStripe: [subscription('canceled')],
    });

    await run();

    expect(patch).not.toHaveBeenCalled();
  });

  it.each([
    ['another subscription', 'sub_2'],
    ['no subscription (a manual or Apple plan)', null],
  ])('keeps the plan of a user whose Pro comes from %s', async (_, stored) => {
    const { patch, run } = setup(deleted(), { stored });

    await run();

    expect(patch).not.toHaveBeenCalled();
  });

  it('keeps Pro for someone who still pays for a second subscription', async () => {
    const { patch, run } = setup(deleted(), {
      atStripe: [
        subscription('canceled'),
        subscription('active', KNOWN, { id: 'sub_3', product: 'prod_other' }),
        subscription('active', KNOWN, { id: 'sub_2' }),
      ],
    });

    await run();

    expect(patch).toHaveBeenCalledWith('user', 'user-1', {
      plan: 'pro',
      subscription_id: 'sub_2',
    });
  });
});
