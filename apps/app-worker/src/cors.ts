/**
 * Which pages may call the API with the visitor's cookies: the web client, and
 * requests that are not made by a page at all (no Origin header: Stripe's
 * webhook, curl). `DEV` opens it up for local development only.
 */
export function isCorsOriginAllowed(
  origin: string | null,
  env: { DEV?: string; CLIENT_URL?: string },
) {
  return (
    origin == null ||
    !!env.DEV ||
    (env.CLIENT_URL != null &&
      env.CLIENT_URL !== '' &&
      origin === env.CLIENT_URL)
  );
}
