import { mainLogger } from '@stdlib/misc';
import { checkRedlockSignalAborted } from '@stdlib/redlock';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import Stripe from 'stripe';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';

const baseProcedure = authProcedure;

export const createPortalSessionProcedure = once(() =>
  baseProcedure.mutation(createPortalSession),
);

export async function createPortalSession({
  ctx,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await ctx.usingLocks(
    [[`user-lock:${ctx.userId}`]],
    async (signals) => {
      // Assert non-demo account

      await ctx.assertNonDemoAccount({ userId: ctx.userId });

      // Get customer ID

      const customerId = await ctx.dataAbstraction.hget(
        'user',
        ctx.userId,
        'customer-id',
      );

      if (customerId == null) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message:
            'This subscription is not billed through this website. If you subscribed on an iPhone or iPad, manage it in your Apple account settings.',
        });
      }

      // The stored ID can be one Stripe doesn't know (made in test mode, or
      // deleted): look the customer up by email like the checkout does
      let customer: Stripe.Customer | undefined;

      try {
        const found = await ctx.stripe.customers.retrieve(customerId);

        customer = found.deleted ? undefined : found;
      } catch (error) {
        if (!(error instanceof Stripe.errors.StripeInvalidRequestError)) {
          throw error;
        }

        mainLogger.warn(`Stripe has no customer ${customerId}.`);
      }

      if (customer == null) {
        const email = await ctx.dataAbstraction.hget(
          'user',
          ctx.userId,
          'email',
        );

        customer = (await ctx.stripe.customers.list({ email, limit: 1 }))
          .data[0];

        if (customer == null) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'There is no billing information to manage yet.',
          });
        }

        await ctx.dataAbstraction.patch('user', ctx.userId, {
          customer_id: customer.id,
        });
      }

      checkRedlockSignalAborted(signals);

      // Create portal session

      const portalSession = await ctx.stripe.billingPortal.sessions.create({
        customer: customer.id,
      });

      // Return portal session URL

      return {
        portalSessionUrl: portalSession.url,
      };
    },
  );
}
