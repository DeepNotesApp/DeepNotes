// An account is deleted once this returns: it must not when the customer,
// and so the charges, may still be there
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { deleteStripeCustomer } from '../src/stripe';

const fetchMock = vi.fn();

const missing = (message: string) =>
  Response.json(
    { error: { code: 'resource_missing', message } },
    { status: 404 },
  );

describe('deleting a Stripe customer', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_x');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('accepts a deleted customer, now or before', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ deleted: true }));
    await deleteStripeCustomer('cus_1');
    expect(fetchMock.mock.calls[0]).toMatchObject([
      'https://api.stripe.com/v1/customers/cus_1',
      { method: 'DELETE' },
    ]);

    fetchMock.mockResolvedValueOnce(missing("No such customer: 'cus_1'"));
    await deleteStripeCustomer('cus_1');
  });

  it('throws when the customer may still exist', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 }));
    await expect(deleteStripeCustomer('cus_1')).rejects.toThrow('401');

    fetchMock.mockResolvedValueOnce(
      missing(
        "No such customer: 'cus_1'; a similar object exists in live mode, but a test mode key was used",
      ),
    );
    await expect(deleteStripeCustomer('cus_1')).rejects.toThrow('404');

    vi.stubEnv('STRIPE_SECRET_KEY', '');
    await expect(deleteStripeCustomer('cus_1')).rejects.toThrow('not set');
  });
});
