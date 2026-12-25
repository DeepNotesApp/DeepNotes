// The only thing this Worker asks of Stripe, so it does without the SDK

/** Removes a customer, which ends their subscriptions at once. Throws if it may still exist */
export async function deleteStripeCustomer(customerId: string) {
  const key = process.env.STRIPE_SECRET_KEY;

  if (!key) {
    throw new Error('STRIPE_SECRET_KEY is not set.');
  }

  const response = await fetch(
    `https://api.stripe.com/v1/customers/${encodeURIComponent(customerId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15_000),
    },
  );

  if (response.ok) {
    return;
  }

  const body = (await response.json().catch(() => null)) as {
    error?: { code?: string; message?: string };
  } | null;

  // Already deleted, such as by an earlier run that failed after this step. The
  // same code comes with a key of the other mode, whose customer does exist
  if (
    response.status === 404 &&
    body?.error?.code === 'resource_missing' &&
    !/ mode/.test(body.error.message ?? '')
  ) {
    return;
  }

  throw new Error(`Stripe did not delete the customer (${response.status}).`);
}
