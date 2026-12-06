import type { dataAbstraction } from 'src/data/data-abstraction';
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
    case 'customer.subscription.updated':
      return await customerSubscriptionUpdated({
        event: event,
        dataAbstraction: ctx.dataAbstraction,
      });
    case 'customer.subscription.deleted':
      return await customerSubscriptionDeleted({
        event: event,
        dataAbstraction: ctx.dataAbstraction,
      });
  }
}

async function getUserIdFromEvent(input: {
  event: Stripe.Event;
  dataAbstraction: ReturnType<typeof dataAbstraction>;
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

async function customerSubscriptionUpdated(input: {
  event: Stripe.Event;
  dataAbstraction: ReturnType<typeof dataAbstraction>;
}) {
  const subscription = input.event.data.object as Stripe.Subscription;

  // Scheduling or undoing a cancelation changes `cancel_at` and not `status`,
  // so it never gets here. `previous_attributes` is missing from some events.
  const previous = input.event.data.previous_attributes ?? {};

  if ('status' in previous && subscription.status === 'active') {
    // Handle a new subscription

    const userId = await getUserIdFromEvent({
      event: input.event,
      dataAbstraction: input.dataAbstraction,
    });

    if (userId == null) {
      return;
    }

    await input.dataAbstraction.patch('user', userId, {
      plan: 'pro',

      subscription_id: subscription.id,
    });
  }
}

async function customerSubscriptionDeleted(input: {
  event: Stripe.Event;
  dataAbstraction: ReturnType<typeof dataAbstraction>;
}) {
  // Reset the user's plan to Basic

  const subscription = input.event.data.object as Stripe.Subscription;

  if (subscription.status !== 'canceled') {
    return;
  }

  const userId = await getUserIdFromEvent({
    event: input.event,
    dataAbstraction: input.dataAbstraction,
  });

  if (userId == null) {
    return;
  }

  await input.dataAbstraction.patch('user', userId, {
    plan: 'basic',

    subscription_id: null,
  });
}
