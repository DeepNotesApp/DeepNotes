import Stripe from 'stripe';

// Cloudflare Workers have no Node `http`, so Stripe has to use `fetch` there
const inWorker = globalThis.navigator?.userAgent === 'Cloudflare-Workers';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2023-10-16',
  maxNetworkRetries: 2,

  ...(inWorker ? { httpClient: Stripe.createFetchHttpClient() } : {}),
});
