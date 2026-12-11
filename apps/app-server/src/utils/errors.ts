import { TRPCError } from '@trpc/server';

const GENERIC_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Whether the error's message was written for whoever made the request. What
 * else is thrown (a database error carries its SQL) is for the logs only.
 */
export function isPublicError(error: unknown): error is TRPCError {
  // tRPC wraps what it did not expect in an internal error that keeps it as
  // the cause, and borrows its message
  return (
    error instanceof TRPCError &&
    (error.code !== 'INTERNAL_SERVER_ERROR' || error.cause == null)
  );
}

export function publicErrorMessage(error: unknown) {
  return isPublicError(error) ? error.message : GENERIC_MESSAGE;
}
