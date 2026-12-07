/**
 * Whether a connection made now would be made as the user. A server answers a
 * signed-in browser whose access token lapsed (the app slept through the
 * refresh timer) like a stranger, so the token is refreshed first.
 */
export async function isSessionReady(session: {
  loggedIn(): boolean;
  /** Refreshes the tokens if they are due; may log out. */
  refresh(): Promise<void>;
  accessTokenValid(): Promise<boolean>;
}): Promise<boolean> {
  if (!session.loggedIn()) {
    return true;
  }

  await session.refresh();

  return !session.loggedIn() || (await session.accessTokenValid());
}
