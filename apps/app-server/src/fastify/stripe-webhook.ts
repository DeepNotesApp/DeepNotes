import { TRPCError } from '@trpc/server';
import type Fastify from 'fastify';
import type { dataAbstraction } from 'src/data/data-abstraction';
import type { Context } from 'src/trpc/build-context';
import Stripe from 'stripe';

export function registerStripeWebhook(fastify: ReturnType<typeof Fastify>) {
  fastify.post('/stripe/webhook', {
    config: {
      rawBody: true,
    },

    handler: async (req, res) => {
      // Imported here: it pulls in the Node-only connections, which the Worker
      // (that uses `webhook` alone) can't have
      const { createContext } = await import('src/trpc/context');

      const ctx = createContext({ req, res });

      try {
        return await webhook({ ctx });
      } catch (error) {
        if (isSignatureError(error)) {
          return res.status(400).send('Invalid signature.');
        }

        throw error;
      }
    },
  });
}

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
    ctx.req.rawBody!,
    ctx.req.headers['stripe-signature']!,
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
  const userId = await input.dataAbstraction.hget(
    'customer',
    (input.event.data.object as any).customer,
    'user-id',
  );

  if (userId == null) {
    throw new TRPCError({
      code: 'NOT_FOUND',
      message: 'User not found.',
    });
  }

  return userId;
}

async function customerSubscriptionUpdated(input: {
  event: Stripe.Event;
  dataAbstraction: ReturnType<typeof dataAbstraction>;
}) {
  const subscription = input.event.data.object as Stripe.Subscription;

  // Ignore cancelation-related updates

  if ('cancel_at' in (input.event.data.previous_attributes as any)) {
    return;
  }

  if (
    'status' in (input.event.data.previous_attributes as any) &&
    subscription.status === 'active'
  ) {
    // Handle a new subscription

    const userId = await getUserIdFromEvent({
      event: input.event,
      dataAbstraction: input.dataAbstraction,
    });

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

  await input.dataAbstraction.patch('user', userId, {
    plan: 'basic',

    subscription_id: null,
  });
}
