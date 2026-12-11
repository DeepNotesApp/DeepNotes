import { deleteUser, DeleteUserError } from '@deeplib/data';
import { mainLogger } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { clearCookies } from 'src/utils/cookies';
import { valueBytes } from 'src/utils/zod-bytes';
import { z } from 'zod';

const baseProcedure = authProcedure.input(
  z.object({
    loginHash: valueBytes(),
  }),
);

export const deleteProcedure = once(() => baseProcedure.mutation(delete_));

export async function delete_({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  return await ctx.usingLocks([`user-lock:${ctx.userId}`], async () => {
    await ctx.assertCorrectUserPassword({
      userId: ctx.userId,
      loginHash: input.loginHash,
    });

    // The same deletion the scheduler and the manager run, so that every
    // way of deleting an account removes the same data
    try {
      await deleteUser(ctx.dataAbstraction, ctx.userId, {
        deleteCustomer: async (customerId) => {
          try {
            await ctx.stripe.customers.del(customerId);
          } catch (error) {
            // The account goes either way; the customer can be removed later
            mainLogger.error(error);
          }
        },
      });
    } catch (error) {
      if (error instanceof DeleteUserError) {
        throw new TRPCError({ code: error.code, message: error.message });
      }

      throw error;
    }

    clearCookies(ctx.res);
  });
}
