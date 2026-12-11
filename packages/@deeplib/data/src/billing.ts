// What of the Stripe account is this app's: the account sells other products too

/** The statuses that give Pro. A past_due payment is still being retried */
export const PAYING_STATUSES: ReadonlySet<string> = new Set([
  'active',
  'trialing',
  'past_due',
]);

type Product = string | { id: string };

interface Prices {
  prices: { retrieve(id: string): Promise<{ product: Product }> };
}

const productId = (product: Product) =>
  typeof product === 'string' ? product : product.id;

/**
 * The products of the configured prices. By product, so that who pays an older
 * price of the same plan still counts.
 */
export async function getProProductIds(stripe: Prices) {
  const prices = await Promise.all(
    [
      process.env.STRIPE_MONTHLY_PRICE_ID,
      process.env.STRIPE_YEARLY_PRICE_ID,
    ].map((id) => stripe.prices.retrieve(id as string)),
  );

  return new Set(prices.map((price) => productId(price.product)));
}

export function isProSubscription(
  subscription: { items: { data: { price: { product: Product } }[] } },
  proProductIds: ReadonlySet<string>,
) {
  return subscription.items.data.some((item) =>
    proProductIds.has(productId(item.price.product)),
  );
}
