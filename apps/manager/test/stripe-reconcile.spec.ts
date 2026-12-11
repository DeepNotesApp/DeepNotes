import { describe, expect, it } from 'vitest';

import {
  findBillingMismatches,
  type StripeSubscriptionInfo,
  type UserBillingInfo,
} from '../src/stripe-reconcile';

const user = (fields: Partial<UserBillingInfo> & { id: string }) => ({
  plan: 'basic',
  customerId: null,
  subscriptionId: null,
  ...fields,
});
const sub = (
  id: string,
  customerId: string,
  status = 'active',
  isPro = true,
): StripeSubscriptionInfo => ({ id, customerId, status, isPro });

describe('billing reconciliation', () => {
  it('finds nothing when everything agrees', () => {
    const result = findBillingMismatches(
      [sub('sub_1', 'cus_1'), sub('sub_2', 'cus_2', 'canceled')],
      [
        user({
          id: 'a',
          plan: 'pro',
          customerId: 'cus_1',
          subscriptionId: 'sub_1',
        }),
        user({ id: 'b', customerId: 'cus_2' }),
        user({ id: 'c' }),
      ],
    );

    expect(result).toEqual({
      shouldBePro: [],
      shouldBeBasic: [],
      noAccount: [],
      proWithoutStripe: 0,
    });
  });

  it('ignores what other products of the Stripe account sell', () => {
    const result = findBillingMismatches(
      [
        sub('sub_1', 'cus_1', 'active', false),
        sub('sub_2', 'cus_2', 'active', false),
      ],
      [user({ id: 'a', customerId: 'cus_1' })],
    );

    expect(result.shouldBePro).toEqual([]);
    expect(result.noAccount).toEqual([]);
  });

  it('finds a missed upgrade', () => {
    const result = findBillingMismatches(
      [sub('sub_1', 'cus_1')],
      [user({ id: 'a', customerId: 'cus_1' })],
    );

    expect(result.shouldBePro).toEqual([
      { userId: 'a', subscriptionId: 'sub_1' },
    ]);
  });

  it('finds a missed cancelation, including a subscription Stripe lost', () => {
    const result = findBillingMismatches(
      [sub('sub_1', 'cus_1', 'canceled'), sub('sub_3', 'cus_3', 'unpaid')],
      [
        user({
          id: 'a',
          plan: 'pro',
          customerId: 'cus_1',
          subscriptionId: 'sub_1',
        }),
        user({
          id: 'b',
          plan: 'pro',
          customerId: 'cus_2',
          subscriptionId: 'sub_2',
        }),
        user({
          id: 'c',
          plan: 'pro',
          customerId: 'cus_3',
          subscriptionId: 'sub_3',
        }),
      ],
    );

    expect(result.shouldBeBasic).toEqual([
      { userId: 'a', subscriptionId: 'sub_1', status: 'canceled' },
      { userId: 'b', subscriptionId: 'sub_2', status: 'not found' },
      { userId: 'c', subscriptionId: 'sub_3', status: 'unpaid' },
    ]);
  });

  it('keeps Pro while a payment is being retried', () => {
    const result = findBillingMismatches(
      [sub('sub_1', 'cus_1', 'past_due')],
      [
        user({
          id: 'a',
          plan: 'pro',
          customerId: 'cus_1',
          subscriptionId: 'sub_1',
        }),
      ],
    );

    expect(result.shouldBeBasic).toEqual([]);
  });

  it('does not touch Pro accounts that are not paid through Stripe', () => {
    const result = findBillingMismatches(
      [],
      [user({ id: 'a', plan: 'pro' }), user({ id: 'b', plan: 'pro' })],
    );

    expect(result.shouldBeBasic).toEqual([]);
    expect(result.proWithoutStripe).toBe(2);
  });

  it('reports someone paying without an account', () => {
    const result = findBillingMismatches([sub('sub_9', 'cus_9')], []);

    expect(result.noAccount).toEqual([
      { subscriptionId: 'sub_9', customerId: 'cus_9' },
    ]);
  });
});
