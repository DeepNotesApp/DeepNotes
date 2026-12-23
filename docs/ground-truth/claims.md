# Claims

What marketing, ads and the README may say. Every "may say" traces to a ground-truth file. Wording below is the reference; do not stretch it.

## In brief (used by the radar)

- DeepNotes (deepnotes.app): open-source (AGPL), end-to-end encrypted infinite canvas for notes; notes nest inside notes; arrows link them; pages link to pages.
- Fits mind maps, diagrams, visual outlines, kanban, study notes for people who think spatially and want privacy.
- Web only, installable; realtime collaboration (everyone who edits needs Pro; free accounts can join and read). Free: 50 pages. Pro: $5 a month or $48 a year.
- It does NOT do: offline use, search across all notes, plugins, native apps, password recovery.
- Not the same product as "Deepnote", the data-science notebook.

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

## Headline
"Private notes on an infinite canvas", with what makes it different right below: notes inside notes, arrows, linked pages, encryption in the browser. A feature that needs Pro says so where it is advertised, and the home page states the free limit, that a password cannot be reset, and that there is no offline editing.

## Must not say
- "Only you can read it" without qualification where it covers public groups. Say "private groups".
- "Zero knowledge" / "the server knows nothing": the server sees email, plan, group membership, roles and the page link graph ([encryption.md](encryption.md)).
- "Recover your data", "forgot password": impossible.
- "Offline", "search all your notes", "plugins", "desktop/mobile app". "Import" only as: `.md`/`.txt` files become notes in a container ([limits.md](limits.md)).
- "Unlimited history": it is the last 10 snapshots plus 14 days ([pages.md](pages.md)).
- "$4/year": it is $4 per **month** billed yearly ($48/year).
- "Collaborate for free": joining and reading are free, editing needs Pro.
- Security audit, compliance, or uptime guarantees: none exist.
- That the maintainer is a company: it is one person; terms say not a registered entity.

## Public text known to disagree with the code (fix or re-verify)
| Where | Says | Reality |
|---|---|---|
| `Articles/ComparingObsidian.vue` (Dec 2023) | Pro costs "$3.99/year" (now fixed to "$5/month or $48/year"); says Obsidian is "not open source" and lacks features | n/a; the article predates theme, PWA, current pricing, and says things about Obsidian its own pages do not state. It carries a banner pointing to `/compare`; do not add claims about other products to it |
| Same article | text search "only within the current page" | correct; but check the rest of the table before reuse |
| `PrivacyPolicy.vue` | "usage data" is collected and processed | the client has no analytics code; Cloudflare Web Analytics is on for the zone (the maintainer keeps it), so it is collected at the edge. The client reports failures to `/client-error` (`error-report.ts`): error type and code positions only, never a message, an address or an id |
| `PrivacyPolicy.vue` | data stored in the United States | app Worker is placed in us-east-1, database is Render Virginia (checked in the Hyperdrive config); Durable Objects get location hint `enam` (default in `scripts/workers-deploy.sh`); only the static client is global; confirmed by the maintainer |
| `Pricing/plans.ts` | "Create up to 50 pages" | 50 created + main page ([plans.md](plans.md)) |
| `Whitepaper.vue` | "email as salt" | hash of the lowercase email |
| `Whitepaper.vue` | group keys rotate on every member removal | done by the remover's browser; not enforced ([encryption.md](encryption.md)) |

## Comparing with other products
`/compare` (`Compare/compare-data.ts`) says about another product only what that product's own pages state, with the page linked and the date read (`READ_ON`); where their pages do not say, it says "Not stated", never "No". A "No" about another product needs a quote of what they say. Prices are not compared. Re-read every source before a launch post and every quarter. The DeepNotes column is held to this file: `test/compare-data.spec.ts` fails on phrases listed under "Must not say".
`/limits` (`Limits/limits.ts`) lists what DeepNotes cannot do, from [limits.md](limits.md); change both together.

## Audience notes
Strongest differentiators, all verifiable: nested containers and collapse, arrows, page navigation by links, E2E by default on the free plan, open source. Weakest: editing together needs a paid plan for everyone; no offline; no cross-page search.

## Source
`apps/client/src/features/{marketing,auth,account}/**` (`marketing/Compare`, `marketing/Limits`), `README.md`, and every file linked above
