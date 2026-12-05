import Stripe from 'stripe';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { isSignatureError, webhook } from '../src/stripe-webhook';

const KNOWN = 'cus_known';

function setup(event: object) {
  const patch = vi.fn(async () => undefined);
  const hget = vi.fn(async (_hash: string, id: string) =>
    id === KNOWN ? 'user-1' : undefined,
  );

  const ctx = {
    req: { rawBody: '{}', headers: { 'stripe-signature': 'x' } },
    stripe: {
      webhooks: { constructEventAsync: vi.fn(async () => event) },
    },
    dataAbstraction: { hget, patch },
  };

  return { patch, run: () => webhook({ ctx: ctx as any }) };
}

const subscription = (status: string, customer = KNOWN) => ({
  id: 'sub_1',
  status,
  customer,
});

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
});
