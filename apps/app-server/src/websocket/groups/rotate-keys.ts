import { isNanoID } from '@stdlib/misc';
import { TRPCError } from '@trpc/server';
import type { InferProcedureInput, InferProcedureOpts } from 'src/trpc/helpers';
import { authProcedure } from 'src/trpc/helpers';
import { getGroupKeyRotationValues } from 'src/utils/group-key-rotation';
import { rotateGroupKeys } from 'src/utils/group-key-rotation';
import { groupKeyRotationSchema } from 'src/utils/group-key-rotation';
import type { WebsocketRoutes } from 'src/utils/websocket-endpoints';
import { createWebsocketEndpoint } from 'src/utils/websocket-endpoints';
import { z } from 'zod';

const baseProcedureStep1 = authProcedure.input(
  z.object({
    groupId: z.string().refine(isNanoID),
  }),
);
export const rotateKeysProcedureStep1 =
  baseProcedureStep1.mutation(rotateKeysStep1);

const baseProcedureStep2 = authProcedure.input(groupKeyRotationSchema);
export const rotateKeysProcedureStep2 =
  baseProcedureStep2.mutation(rotateKeysStep2);

/**
 * The group that step 1 checked and locked: step 2 rotates that one, whatever
 * the browser sends (it holds no lock for any other). Kept per connection, by
 * its context.
 */
const lockedGroups = new WeakMap<object, string>();

export function registerGroupsRotateKeys(routes: WebsocketRoutes) {
  createWebsocketEndpoint<InferProcedureInput<typeof baseProcedureStep1>>({
    routes,
    url: '/trpc/groups.rotateKeys',

    async lockCommunication({ ctx, input, performCommunication }) {
      await ctx.usingLocks(
        [`user-lock:${ctx.userId}`, `group-lock:${input.groupId}`],
        performCommunication,
      );
    },

    procedures: [
      [rotateKeysProcedureStep1, rotateKeysStep1],
      [rotateKeysProcedureStep2, rotateKeysStep2],
    ],
  });
}

export async function rotateKeysStep1({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedureStep1>) {
  lockedGroups.set(ctx, input.groupId);

  // Check sufficient permissions

  await ctx.assertSufficientGroupPermissions({
    userId: ctx.userId,
    groupId: input.groupId,
    permission: 'manageLowerRanks',
  });

  return await getGroupKeyRotationValues(
    ctx.dataAbstraction,
    input.groupId,
    ctx.userId,
  );
}

export async function rotateKeysStep2({
  ctx,
  input,
}: InferProcedureOpts<typeof baseProcedureStep2>) {
  const groupId = lockedGroups.get(ctx);

  // The endpoint hands over step 2 only after step 1 has answered
  if (groupId == null) {
    throw new Error('Step 2 came before step 1.');
  }

  return await ctx.dataAbstraction.transaction(async (dtrx) => {
    // A rotation only renews keys, and whoever manages members may do it.
    // Making the group public or private asks for more, and has its own way
    const isPublic = await ctx.dataAbstraction.hget(
      'group',
      groupId,
      'is-public',
      { dtrx },
    );
    const memberAccessKeyrings = [
      ...Object.values(input.groupMembers),
      ...Object.values(input.groupJoinInvitations),
    ].map((value) => value.encryptedAccessKeyring);

    if (
      (input.groupAccessKeyring != null) !== isPublic ||
      memberAccessKeyrings.some((keyring) => (keyring == null) !== isPublic)
    ) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'Rotating keys cannot change who can read the group.',
      });
    }

    return await rotateGroupKeys({
      dataAbstraction: ctx.dataAbstraction,
      ...input,

      groupId,

      dtrx,
    });
  });
}
