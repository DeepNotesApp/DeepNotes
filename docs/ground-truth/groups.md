# Groups and collaboration

A **group** owns pages and their encryption keys ([encryption.md](encryption.md)). Collaboration is: several people in one group, editing the same pages live. Creating and administering shared groups is **Pro** ([plans.md](plans.md)).

## Kinds
- **Personal group**: one per user, made at sign-up, holds the main page. Basic users may use it (including from several devices at once).
- **Private group**: only members read it. Members' identities and names are encrypted.
- **Public group**: anyone with a page link can *read*, only members edit. Readers need no account. The content is readable by the server too ([encryption.md](encryption.md)).
- **Password-protected group**: opening any page asks for the group password, even for members (the content key is wrapped with it). Once entered it holds until the app is closed or reloaded, or the password changes.

## Roles
| Role | Manages | Edits group settings | Edits pages | Views |
|---|---|---|---|---|
| Owner | everyone | yes | yes | yes |
| Admin | everyone but owners | yes | yes | yes |
| Moderator | members and viewers | no | yes | yes |
| Member | nobody | no | yes | yes |
| Viewer | nobody | no | **no** | yes |

The last owner cannot be removed. A user may leave a group.

## Joining
- **Invitation**: a manager invites by user ID or email, picking the role and a display name. The invitee accepts or rejects.
- **Request**: someone opens a page of the group and requests access with a chosen name; a manager accepts (choosing a role) or rejects. Groups can switch requests off.
- Email look-ups for invitations are rate limited so they cannot be used to discover who has an account.
- **Joining and leaving are free; editing notes needs Pro.** Accepting an invitation, asking to join, cancelling that and leaving work on any plan. Inviting, answering requests, changing roles and removing others are Pro actions.
- A member on Basic keeps the role they were given but reads only, except pages marked free ([plans.md](plans.md)). Going Pro lets them edit at once, without anyone changing their role. The rest of the role (renaming or deleting a page) does not depend on the plan.
- Join requests are limited to 3 a day per person and group, and 20 a day per person: each one notifies the managers.
- Join/remove/role changes send encrypted notifications.

## Live editing
Edits are Yjs updates, encrypted on the sender's browser, relayed by a per-page room and stored. Presence shows collaborators' names and cursors. The room re-checks permissions every few seconds, so a role change, a removal or a revoked session takes effect within about 5 s, both on what someone may send and on what they are sent. A signed-out visitor to a public page receives live updates but cannot send.

The page says when something is not saved (no connection, or a change too large to send), sends it once it can, and warns before closing. Until the server acknowledges them, edits are also kept in the browser (IndexedDB, encrypted with the page key, for at most 30 days): closing anyway, or a crash, leaves them to be applied and sent when the same user next opens that page in that browser (`collab/pending-edits.ts`). Those of a page that was meanwhile moved cannot be read, and the user is told.

## Deletion
Deleting a group (owner/admin) hides it for one month, then purges it ([pages.md](pages.md)). Deleting an account deletes groups the user is alone in; it is refused if a shared group would be left without an owner.

## Source
`packages/@deeplib/misc/src/roles.ts`, `apps/app-server/src/websocket/groups/**`, `trpc/api/groups/**`, `apps/collab-worker/src/**`, `GroupSettingsDialog/`, `DisplayPasswordScreen.vue`, `packages/@deeplib/data/src/delete-user.ts`
