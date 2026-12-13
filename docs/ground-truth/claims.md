# Claims

What marketing, ads and the README may say. Every "may say" traces to a ground-truth file. Wording below is the reference; do not stretch it.

## One-line identity
"An open-source, end-to-end encrypted infinite canvas for notes, with deep nesting and realtime collaboration." ([purpose.md](purpose.md))

## May say
- Notes live on infinite canvases; notes nest inside notes to any depth; arrows link them ([canvas.md](canvas.md)).
- Pages are linked, not filed in folders; your structure builds itself as you navigate ([pages.md](pages.md)).
- Notes, titles, names and edits are encrypted in your browser before they are sent; the server stores ciphertext ([encryption.md](encryption.md)).
- Open source (AGPL-3.0): the code that protects notes is public.
- Free plan with 50 pages; Pro for unlimited pages and shared groups ([plans.md](plans.md)).
- Realtime collaboration with roles, optional group password, public read-only groups, page history (Pro) ([groups.md](groups.md)).
- Works in any modern browser, installable as an app, on computers, phones and tablets.
- 7-day full refund.

## Must not say
- "Only you can read it" without qualification where it covers public groups. Say "private groups".
- "Zero knowledge" / "the server knows nothing": the server sees email, plan, group membership, roles and the page link graph ([encryption.md](encryption.md)).
- "Recover your data", "forgot password": impossible.
- "Offline", "search all your notes", "import", "plugins", "desktop/mobile app".
- "Unlimited history": it is the last 10 snapshots plus 14 days ([pages.md](pages.md)).
- "$4/year": it is $4 per **month** billed yearly ($48/year).
- "Collaborate for free": collaborators need Pro.
- Security audit, compliance, or uptime guarantees: none exist.
- That the maintainer is a company: it is one person; terms say not a registered entity.

## Public text known to disagree with the code (fix or re-verify)
| Where | Says | Reality |
|---|---|---|
| `Articles/ComparingObsidian.vue` (Dec 2023) | Pro costs "$3.99/year" (now fixed to "$5/month or $48/year") | n/a; article also predates theme, PWA, current pricing |
| Same article | text search "only within the current page" | correct; but check the rest of the table before reuse |
| `PrivacyPolicy.vue` | "usage data" is collected and processed | the client has no analytics code; Cloudflare Web Analytics is on for the zone (the maintainer keeps it), so it is collected at the edge. The client reports failures to `/client-error` (`error-report.ts`): error type and code positions only, never a message, an address or an id |
| `PrivacyPolicy.vue` | data stored in the United States | app Worker is placed in us-east-1, database is Render Virginia (checked in the Hyperdrive config); Durable Objects get location hint `enam` (default in `scripts/workers-deploy.sh`); only the static client is global; confirmed by the maintainer |
| `Pricing/plans.ts` | "Create up to 50 pages" | 50 created + main page; slots are never freed correctly ([plans.md](plans.md)) |
| `Whitepaper.vue` | "email as salt" | hash of the lowercase email |
| `Whitepaper.vue` | group keys rotate on every member removal | done by the remover's browser; not enforced ([encryption.md](encryption.md)) |
| Home "Everything is encrypted on your device … Nobody else can read it" | | holds for private groups; not public groups, email |

## Audience notes
Strongest differentiators, all verifiable: nested containers and collapse, arrows, page navigation by links, E2E by default on the free plan, open source. Weakest: collaboration needs a paid plan for everyone; no offline; no cross-page search.

## Source
`apps/client/src/features/{marketing,auth,account}/**`, `README.md`, and every file linked above
