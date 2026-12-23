# Limits

What DeepNotes does not do. State these plainly; do not hide them and do not oversell around them.

| Limit | Why | Status |
|---|---|---|
| **No offline editing.** The PWA is installable and shows an offline page, nothing more; no notes are cached; only changes the server has not acknowledged are kept, encrypted ([groups.md](groups.md)). | Encrypted realtime sync after disconnection is hard | Might change; no plan |
| **No search across pages.** Find-and-replace works within one page. | The server cannot read notes, so it cannot index them | By design |
| **No password recovery.** | Keys derive from the password | By design |
| **Web only.** Desktop and mobile apps are discontinued (Dec 2026). Phones and tablets use the browser. | One maintainer | Decided |
| **No plugins or extensions.** | Simplicity | By design |
| **Editing in a shared group needs Pro**, for each person. Free accounts can join and read. | Funding | Decided |
| **Private data lives in one database in one region** (US: Render Virginia, Workers in us-east-1). | Single Postgres | Decided |
| **Notes are not readable by third-party tools.** Export is Markdown per note (optionally with the notes inside it), one way. Import takes `.md` and `.txt` files, each becoming one note inside a container; there is no import of other apps' formats and no whole-workspace export. | E2E and a custom format | Current |
| **Hosted service run by one part-time person**, no uptime guarantee stated. | | Fact |
| **Removing a member cannot unsee**; public groups are readable by the server. | See [encryption.md](encryption.md) | By design |
| Access changes (role, session) apply within about 5 s in open pages. | Polling, not push | Current |
| Basic: 50 pages. Subscription lapse makes Pro-era pages read-only. | [plans.md](plans.md) | Decided |

## Source
`apps/client/src/features/marketing/TermsOfService/TermsOfService.vue`, `Download.vue`, `public/sw.js`, `NoteExport.vue`, `apps/collab-worker/src/connection.ts`
