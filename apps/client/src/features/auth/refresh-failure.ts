/**
 * Whether the server itself refused a refresh (the session is over), as
 * opposed to the request not getting an answer (offline, a deploy restarting
 * the server, a gateway error, a timeout). Only a refusal may log the user
 * out: logging out also invalidates the session on the server, for every tab.
 */
export function isSessionRejected(error: unknown): boolean {
  const code = (error as { data?: { code?: unknown } } | null)?.data?.code;

  return code === 'UNAUTHORIZED' || code === 'FORBIDDEN';
}
