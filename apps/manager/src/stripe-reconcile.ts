import { PAYING_STATUSES } from '@deeplib/data';

export interface StripeSubscriptionInfo {
  id: string;
  customerId: string;
  status: string;
  /** Of one of this app's products: the account sells others too */
  isPro: boolean;
}

export interface UserBillingInfo {
  id: string;
  plan: string;
  customerId: string | null;
  subscriptionId: string | null;
}

export interface BillingMismatches {
  /** Paying on Stripe, but the account is not Pro */
  shouldBePro: { userId: string; subscriptionId: string }[];
  /** Pro through a Stripe subscription that Stripe no longer considers paid */
  shouldBeBasic: { userId: string; subscriptionId: string; status: string }[];
  /** A Stripe subscription whose customer belongs to no account */
  noAccount: { subscriptionId: string; customerId: string }[];
  /** Pro without a Stripe subscription (Apple or manual): not checked here */
  proWithoutStripe: number;
}

/**
 * Compares Stripe's subscriptions with the plans stored in the database.
 *
 * It only reports. The webhook is the only thing that changes plans, so a
 * mismatch is worth understanding before anything is fixed automatically.
 */
export function findBillingMismatches(
  subscriptions: StripeSubscriptionInfo[],
  users: UserBillingInfo[],
): BillingMismatches {
  const usersByCustomerId = new Map<string, UserBillingInfo>();
  const subscriptionsById = new Map<string, StripeSubscriptionInfo>();

  for (const user of users) {
    if (user.customerId != null) {
      usersByCustomerId.set(user.customerId, user);
    }
  }

  for (const subscription of subscriptions) {
    subscriptionsById.set(subscription.id, subscription);
  }

  const result: BillingMismatches = {
    shouldBePro: [],
    shouldBeBasic: [],
    noAccount: [],
    proWithoutStripe: 0,
  };

  for (const subscription of subscriptions) {
    if (!subscription.isPro || !PAYING_STATUSES.has(subscription.status)) {
      continue;
    }

    const user = usersByCustomerId.get(subscription.customerId);

    if (user == null) {
      result.noAccount.push({
        subscriptionId: subscription.id,
        customerId: subscription.customerId,
      });
    } else if (user.plan !== 'pro') {
      result.shouldBePro.push({
        userId: user.id,
        subscriptionId: subscription.id,
      });
    }
  }

  for (const user of users) {
    if (user.plan !== 'pro') {
      continue;
    }

    if (user.subscriptionId == null) {
      result.proWithoutStripe++;

      continue;
    }

    const subscription = subscriptionsById.get(user.subscriptionId);

    if (subscription == null || !PAYING_STATUSES.has(subscription.status)) {
      result.shouldBeBasic.push({
        userId: user.id,
        subscriptionId: user.subscriptionId,
        status: subscription?.status ?? 'not found',
      });
    }
  }

  return result;
}
