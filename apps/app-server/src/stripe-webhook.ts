import type { AppDataAbstraction } from '@deeplib/data';
import {
  getProProductIds,
  isProSubscription,
  PAYING_STATUSES,
} from '@deeplib/data';
import type { Context } from 'src/trpc/build-context';
import Stripe from 'stripe';

// Workers have no Node `crypto`, so the signature is checked with SubtleCrypto
// (which Node has too, so one code path serves both)
// Not by `error.type`: Stripe fills it from the class name, which a minified
// bundle renames
export function isSignatureError(error: unknown) {
  return error instanceof Stripe.errors.StripeSignatureVerificationError;
}

const cryptoProvider = Stripe.createSubtleCryptoProvider();

export async function webhook({ ctx }: { ctx: Context }) {
  const event = await ctx.stripe.webhooks.constructEventAsync(
    // Missing ones fail the signature check, which is what they should do
    ctx.req.rawBody ?? '',
    String(ctx.req.headers['stripe-signature'] ?? ''),
    process.env.STRIPE_WEBHOOK_SECRET,
    undefined,
    cryptoProvider,
  );

  switch (event.type) {
    // A subscription may be born paid (a trial, a full discount) and never
    // be updated
    case 'customer.subscription.created':
      return await subscriptionStarted({ ctx, event });
    case 'customer.subscription.updated':
      // Scheduling or undoing a cancelation changes `cancel_at` and not
      // `status`. `previous_attributes` is missing from some events.
      if ('status' in (event.data.previous_attributes ?? {})) {
        return await subscriptionStarted({ ctx, event });
      }

      return;
    case 'customer.subscription.deleted':
      return await subscriptionDeleted({ ctx, event });
  }
}

async function getUserIdFromEvent(input: {
  event: Stripe.Event;
  dataAbstraction: AppDataAbstraction;
}) {
  // The events this handles (subscriptions) carry the customer's id
  const { customer } = input.event.data.object as { customer?: unknown };

  const userId =
    typeof customer === 'string'
      ? await input.dataAbstraction.hget('customer', customer, 'user-id')
      : undefined;

  // Not one of ours (another product on the same Stripe account, or an account
  // that was deleted). Answering with an error would make Stripe send the same
  // event again for days, so it is acknowledged and logged instead. A customer
  // is always saved before its checkout starts, so a real purchase is never
  // here "too early".
  if (userId == null) {
    console.warn(
      `Stripe event ${input.event.id} (${input.event.type}) is about an unknown customer; ignored.`,
    );
  }

  return userId ?? null;
}

async function subscriptionStarted({
  ctx,
  event,
}: {
  ctx: Context;
  event: Stripe.Event;
}) {
  const { id, status } = event.data.object as Stripe.Subscription;

  if (status !== 'active' && status !== 'trialing') {
    return;
  }

  const userId = await getUserIdFromEvent({
    event,
    dataAbstraction: ctx.dataAbstraction,
  });

  if (userId == null) {
    return;
  }

  await ctx.usingLocks([`user-lock:${userId}`], async () => {
    // Events can arrive late and out of order: ask what it is now
    const subscription = await ctx.stripe.subscriptions.retrieve(id);

    if (
      !PAYING_STATUSES.has(subscription.status) ||
      !isProSubscription(subscription, await getProProductIds(ctx.stripe))
    ) {
      return;
    }

    await ctx.dataAbstraction.patch('user', userId, {
      plan: 'pro',

      subscription_id: id,
    });
  });
}

/**
 * Reset the user's plan to Basic, if the subscription that ended is the one
 * their Pro comes from: not another product's, nor one beside a manual or
 * Apple plan.
 */
async function subscriptionDeleted({
  ctx,
  event,
}: {
  ctx: Context;
  event: Stripe.Event;
}) {
  const ended = event.data.object as Stripe.Subscription;

  if (ended.status !== 'canceled') {
    return;
  }

  const userId = await getUserIdFromEvent({
    event,
    dataAbstraction: ctx.dataAbstraction,
  });

  if (userId == null) {
    return;
  }

  await ctx.usingLocks([`user-lock:${userId}`], async () => {
    const subscriptionId = await ctx.dataAbstraction.hget(
      'user',
      userId,
      'subscription-id',
    );

    if (subscriptionId !== ended.id) {
      return;
    }

    // Someone who subscribed twice keeps what they still pay for
    const [others, proProductIds] = await Promise.all([
      ctx.stripe.subscriptions.list({
        customer: ended.customer as string,
        limit: 100,
      }),
      getProProductIds(ctx.stripe),
    ]);
    const remaining = others.data.find(
      (other) =>
        other.id !== ended.id &&
        PAYING_STATUSES.has(other.status) &&
        isProSubscription(other, proProductIds),
    );

    await ctx.dataAbstraction.patch(
      'user',
      userId,
      remaining != null
        ? { plan: 'pro', subscription_id: remaining.id }
        : { plan: 'basic', subscription_id: null },
    );
  });
}
