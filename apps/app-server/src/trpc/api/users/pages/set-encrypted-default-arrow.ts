import { once } from 'lodash';
import type { InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { contentBytes } from 'src/utils/zod-bytes';

const baseProcedure = authProcedure.input(contentBytes());

export const setEncryptedDefaultArrowProcedure = once(() =>
  baseProcedure.mutation(setEncryptedDefaultArrow),
);

export async function setEncryptedDefaultArrow({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedure>) {
  await ctx.dataAbstraction.patch('user', ctx.userId, {
    encrypted_default_arrow: input,
  });
}
