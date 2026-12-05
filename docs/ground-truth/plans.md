# Plans and billing

The only file that holds prices, limits and durations for plans. Public pricing copy: `apps/client/src/pages/home/Pricing/plans.ts`.

## Basic (free)
- Personal use: pages in your **personal group** only. No shared groups, public groups, passwords, roles or history.
- Limit: **50 pages created** while on Basic, plus the main page made at sign-up (which is not counted). The 50 counts creations, and what frees a slot is currently broken (see Gaps).
- Everything else is the same as Pro: full encryption, canvas, linking, two-factor authentication, sync across your devices.

## Pro
Unlimited pages; creating groups and moving pages into them; private and public groups; group passwords; roles; page history ([pages.md](pages.md)); joining other people's groups.

Displayed price: **$5 per month**, or **$4 per month when paying yearly** (20 % off), charged as one payment of $48 per year; the Stripe prices must be the $5.00/month and $48.00/year ones (`STRIPE_MONTHLY_PRICE_ID`, `STRIPE_YEARLY_PRICE_ID`). Subscribers who joined earlier keep their old price ($4.99/month or $47.88/year) until they change plan. Refund: 100 % within 7 days, no questions asked (help page; contact@deepnotes.app).

## What Pro means technically
`users.plan` is `basic` or `pro`. Stripe is the only source: checkout creates the subscription; webhook events `customer.subscription.updated` (becomes active) set `pro`, `customer.subscription.deleted` sets `basic`. Cancelling keeps Pro until the period ends, then Stripe's deleted event downgrades. Payments run on Stripe; card details never touch DeepNotes. Demo accounts cannot buy.

## When Pro ends
Each page is marked **free** if it was created while Basic. After downgrade, free pages stay editable; every page created while Pro becomes **read-only** (still viewable, exportable). Nothing is deleted. Becoming Pro again restores editing. Pro-only group actions stop working. (The help page states this.)

## Gaps
- Counter semantics: creating adds 1 to `num_free_pages`; "delete permanently" also **adds** 1 (should subtract) and the daily purge subtracts nothing. A Basic user's usable slots only ever shrink. `apps/app-server/src/trpc/api/pages/{create,deletion/delete-permanently}.ts`, `packages/@deeplib/data/src/jobs.ts`.
- "Create up to 50 pages" is really 51 pages in total including the main page.
- Pricing says "Collaborate between devices" for Basic: true (same account), not collaboration with others.

## Source
`apps/app-server/src/trpc/api/users/account/stripe/*`, `fastify/stripe-webhook.ts`, `utils/users.ts` (`assertUserSubscribed`), `trpc/api/pages/create.ts`, `apps/collab-worker/src/connection.ts` (free-page write rule), `Pricing/plans.ts`
