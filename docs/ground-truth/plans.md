# Plans and billing

The only file that holds prices, limits and durations for plans. Public pricing copy: `apps/client/src/features/marketing/Pricing/plans.ts`.

## Basic (free)

- Personal use: pages in your **personal group**. Can join a shared group and read it, and leave it ([groups.md](groups.md)). Creating or managing shared groups is not included, nor are public groups, passwords, roles or history.
- Limit: **50 pages created** while on Basic, plus the main page made at sign-up (which is not counted). A slot comes back when a free page is deleted permanently, or expires in the trash and the daily purge removes it; a restored page takes its slot again. A permanently deleted page or group cannot be restored. The slot is that of the user whose personal group the page is in, and also comes back when the page is moved out of that group. A personal group cannot be deleted.
- An action that needs Pro, or a page over the limit, is refused by the server; the app shows why with a link to the pricing page, and shows a Basic user with no saved versions what page history is instead of its controls.
- Everything else is the same as Pro: full encryption, canvas, linking, two-factor authentication, sync across your devices.

## Pro

Unlimited pages; creating groups and moving pages into them; private and public groups; group passwords; roles; page history ([pages.md](pages.md)); editing the notes of other people's groups.

Displayed price: **$5 per month**, or **$48 per year** ("$4 / month, billed yearly", 20 % off), charged as one payment; the Stripe prices must be the $5.00/month and $48.00/year ones (`STRIPE_MONTHLY_PRICE_ID`, `STRIPE_YEARLY_PRICE_ID`), with these other amounts in their `currency_options`:

| Currency | Month | Year | Shown first in |
|---|---|---|---|
| USD | $5 | $48 | everywhere else |
| BRL | R$25 | R$240 | Brazil |
| EUR | €5 | €48 | the euro area |
| GBP | £4 | £38 | the UK, Guernsey, Jersey, Isle of Man |

The pricing page shows one currency: the visitor's pick (kept in `localStorage`), else the one of their country (`cf-ipcountry`, asked of the app server). Anyone can pick any of the four. Checkout is asked for that currency; if Stripe refuses it (a price without that amount, or a customer whose open subscription is in another), Stripe chooses. Subscribers who joined earlier keep their old price ($4.99/month or $47.88/year) until they change plan. Checkout offers no boleto. Refund: 100 % within 7 days, no questions asked (terms of service; contact@deepnotes.app).

## What Pro means technically

`users.plan` is `basic` or `pro`. Stripe is the only source: checkout creates the subscription; the webhook events `customer.subscription.updated` and `.created` (an active one) set `pro`, and `customer.subscription.deleted` sets `basic` when it ends the subscription the account's Pro comes from (and no other paid one remains). The Stripe account sells other products too: a subscription counts only if it is of the product of the two configured prices (`packages/@deeplib/data/src/billing.ts`). Cancelling keeps Pro until the period ends, then Stripe's deleted event downgrades. Payments run on Stripe; card details never touch DeepNotes.

## When Pro ends

Each page is marked **free** if it was created while Basic. After downgrade, free pages stay editable; every page created while Pro becomes **read-only** (still viewable, exportable). Nothing is deleted. Becoming Pro again restores editing. Pro-only group actions stop working. (The help page states this.)

## Gaps

- "Create up to 50 pages" is really 51 pages in total including the main page.

## Source

`apps/app-server/src/trpc/api/users/account/stripe/*`, `stripe-webhook.ts`, `utils/users.ts` (`assertUserSubscribed`), `trpc/api/pages/create.ts`, `packages/@deeplib/misc/src/plans.ts` (the page limit), `apps/collab-worker/src/connection.ts` (free-page write rule), `Pricing/plans.ts`
