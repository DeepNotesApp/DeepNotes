# Pages

A **page** is one canvas ([canvas.md](canvas.md)). Every page belongs to exactly one **group** ([groups.md](groups.md)); every user starts with a personal group holding a main page.

## Navigation: detached pages

There is no folder tree. A note links to a page; opening the page through that link records the path taken (the page's *last parent*, per user). The page path shown at the top is rebuilt from those records, so the hierarchy builds itself as you create and navigate. A page can be linked from many notes; the page's **backlinks** list them. The path must lead back to the user's personal main page; loops are ignored.

Also: recent pages, favorites, selected-pages actions, move page to another group, copy link (`/pages/<id>`), and two titles per page: a *relative* title (shown in the path) and an *absolute* title (shown elsewhere), max 100 characters each.

## Deletion

- Deleting a page hides it and sets a purge date **one month** ahead; it can be restored until then. A group's main page cannot be deleted (delete the group, or replace the main page).
- "Delete permanently" expires it at once. A daily job purges expired pages, their snapshots and backlinks.
- Deleted groups behave the same way (one month, then purged with their members and invitations).

## Stored updates

Each edit is stored as its own encrypted row. The server cannot read them, so a browser that can edit the page merges them: it is asked when it opens the page, and during a long session every 100 updates, once 100 rows or 1 MiB have piled up since the last merge (and when a page key rotation or a periodic snapshot is due). Its answer replaces the rows it was sent. A browser that cannot read all of them sends no answer and tells the user, so the rows stay as they are. A merged page over 32 MiB (the largest message the Worker receives) is not sent either. Specs: `apps/client/test/page-websocket.spec.ts`, `apps/collab-worker/test/storage.integration.spec.ts`.

## History (Pro)

Snapshots are encrypted copies of a page. Kinds: **periodic**, **manual**, **pre-restore** (taken automatically before a restore). Periodic snapshots are taken when a Pro user who can edit it opens a page that has at least 200 new updates and the last snapshot is over 15 minutes old. Saving and loading snapshots needs Pro.

Retention: the newest 10 snapshots are always kept; older ones are removed once they are over 14 days old. So "14 days" is exact only for pages with more than 10 snapshots; quiet pages keep their last 10 for longer. The trim stops at the first snapshot (from the oldest) that is not yet 14 days old, and recent snapshots beyond 10 are all kept. Specs: `apps/scheduler-worker/test/page-snapshots.spec.ts`.

## Source
`apps/app-server/src/trpc/api/pages/**`, `packages/@deeplib/data/src/snapshots.ts`, `jobs.ts`, `apps/collab-worker/src/connection.ts`, `apps/client/src/features/{pages,toolbar,canvas}/**`
