// Posts a Stripe event signed the way Stripe signs them (or badly, with "bad")
// and prints the HTTP status.
const crypto = require('crypto');

const [kind, mode] = process.argv.slice(2);

const events = {
  upgrade: {
    type: 'customer.subscription.updated',
    data: {
      object: { id: 'sub_e2e', status: 'active', customer: 'cus_e2e' },
      previous_attributes: { status: 'incomplete' },
    },
  },
  cancel: {
    type: 'customer.subscription.deleted',
    data: {
      object: { id: 'sub_e2e', status: 'canceled', customer: 'cus_e2e' },
    },
  },
};

(async () => {
  const body = JSON.stringify({
    id: 'evt_e2e',
    object: 'event',
    ...events[kind],
  });
  const t = Math.floor(Date.now() / 1000);
  const secret = mode === 'bad' ? 'whsec_wrong' : 'whsec_e2e';
  const v1 = crypto
    .createHmac('sha256', secret)
    .update(`${t}.${body}`)
    .digest('hex');

  const response = await fetch('http://localhost:3000/stripe/webhook', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'stripe-signature': `t=${t},v1=${v1}`,
    },
    body,
  });

  console.log(response.status);
})();
