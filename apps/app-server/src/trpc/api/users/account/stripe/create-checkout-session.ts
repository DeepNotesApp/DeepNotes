import {
  getProProductIds,
  isProSubscription,
  PAYING_STATUSES,
} from '@deeplib/data';
import { CURRENCIES } from '@deeplib/misc';
import { checkLockSignals } from '@stdlib/locks';
import { mainLogger } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import type Stripe from 'stripe';
import { z } from 'zod';

// A boleto is paid by hand, days later, at every renewal. Spread into the
// session because this SDK version's types don't list the parameter
const EXCLUDED_METHODS = { excluded_payment_method_types: ['boleto'] };

const baseProcedure = authProcedure.input(
  z.object({
    billingFrequency: z.enum(['monthly', 'yearly']).optional(),
    currency: z.enum(CURRENCIES).optional(),
  }),
);

export const createCheckoutSessionProcedure = once(() =>
  baseProcedure.mutation(createCheckoutSession),
);

// Stripe refuses a currency a price has no amount in, and one other than what
// the customer's open subscriptions are in: then it picks
async function createSession(
  stripe: Stripe,
  params: Stripe.Checkout.SessionCreateParams,
  currency: string | undefined,
) {
  if (currency == null) {
    return await stripe.checkout.sessions.create(params);
  }

  try {
    return await stripe.checkout.sessions.create({ ...params, currency });
  } catch (error) {
    if (
      (error as Stripe.errors.StripeError).type !== 'StripeInvalidRequestError'
    ) {
      throw error;
    }

    mainLogger.error(error);

    return await stripe.checkout.sessions.create(params);
  }
}

export async function createCheckoutSession({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await ctx.usingLocks([`user-lock:${ctx.userId}`], async (signals) => {
    // Assert non-demo account

    await ctx.assertNonDemoAccount({ userId: ctx.userId });

    // Get customer ID

    const customerId = await ctx.dataAbstraction.hget(
      'user',
      ctx.userId,
      'customer-id',
    );

    let customer: Stripe.Customer | undefined;

    if (customerId != null) {
      // Got customer ID, get subscription information

      try {
        customer = (await ctx.stripe.customers.retrieve(
          customerId,
        )) as Stripe.Customer;
      } catch (error) {
        mainLogger.error(error);
      }
    }

    if (customer == null || customer.deleted) {
      // Failed to get customer ID, try to get customer by email

      const email = await ctx.dataAbstraction.hget('user', ctx.userId, 'email');

      customer = (
        await ctx.stripe.customers.list({
          email,
          limit: 1,
        })
      ).data[0];

      if (customer == null) {
        // Failed to get customer by email, create new customer

        customer = await ctx.stripe.customers.create({
          email,
        });
      }

      // Update user with customer ID

      await ctx.dataAbstraction.patch('user', ctx.userId, {
        customer_id: customer.id,
      });
    }

    // Check if user already pays for this app (the customer may also be
    // subscribed to other products of the account)

    const [subscriptions, proProductIds] = await Promise.all([
      ctx.stripe.subscriptions.list({ customer: customer.id, limit: 100 }),
      getProProductIds(ctx.stripe),
    ]);
    const paid = subscriptions.data.find(
      (subscription) =>
        PAYING_STATUSES.has(subscription.status) &&
        isProSubscription(subscription, proProductIds),
    );

    if (paid != null) {
      // Update database with subscription ID

      await ctx.dataAbstraction.patch('user', ctx.userId, {
        plan: 'pro',
        subscription_id: paid.id,
      });

      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'You already have an active subscription.',
      });
    }

    checkLockSignals(signals);

    // Create checkout session

    const params: Stripe.Checkout.SessionCreateParams = {
      mode: 'subscription',

      ...EXCLUDED_METHODS,

      line_items: [
        {
          price:
            input.billingFrequency === 'yearly'
              ? process.env.STRIPE_YEARLY_PRICE_ID
              : process.env.STRIPE_MONTHLY_PRICE_ID,
          quantity: 1,
        },
      ],

      customer: customer.id,

      // The configured address, not what the request says its origin is
      success_url: `${process.env.CLIENT_URL}/subscribed#/subscribed`,
    };

    const session = await createSession(ctx.stripe, params, input.currency);

    if (session.url == null) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to create checkout session.',
      });
    }

    // Return checkout session URL

    return {
      checkoutSessionUrl: session.url,
    };
  });
}
