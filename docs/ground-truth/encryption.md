# Encryption

The core promise: **notes are encrypted in the browser before they leave it; the server stores and relays ciphertext.** The public technical account is the Whitepaper (`Whitepaper.vue`); this file is what the code verifiably does.

## Primitives
libsodium: XChaCha20-Poly1305 (symmetric), X25519 + XSalsa20-Poly1305 (asymmetric). Argon2id for password derivation (browser, `argon2-browser`): 8 passes, 32 MB, 1 thread, 96 bytes out. Variable-length text (titles, names) is padded to 8-byte blocks. Every ciphertext is bound by associated data to its context (for example the page ID), so a blob cannot be moved to another place and still decrypt.

## Key hierarchy
1. **Password → master key + login hash** (Argon2id, salted with a hash of the lowercase email). The master key never leaves the browser; it wraps the user's private and symmetric keys.
2. **Group**: members get the group *access* and *internal* keys sealed to their public key. A **content key**, wrapped by the access key, encrypts everything in the group. Password-protected groups wrap the content key again with a key derived from the group password.
3. **Page**: each page and each snapshot has its own symmetric key.
4. **Updates**: every realtime edit is encrypted with the page key and a fresh nonce before it is sent.

Keys live in **keyrings** (current key first) so keys can rotate without breaking readers. Each key has its own rotation date, set when a newer key replaces it; the newest 8 retired keys are always kept, and an older one is dropped the next time the keyring is read once 24 h have passed (`RETIRED_KEYS_KEPT`, `keyring.ts`). Kept, because a rotation does not re-encrypt everything: what another browser saved while it ran waits for the next merge of the page, and notifications and pending invitation names are never rewritten.

## Key rotation
- Page keys: rotated on the first open after 7 days (the server asks, the client does it; one that does not answer is not waited for longer than 5 minutes).
- A page keyring is stored in one of three ways. **Wrapped** by the group's content keyring: the normal one, and the only one the API accepts besides sealed (`lockedKeyringBytes`; the page key rotation in the collab Worker is not checked). **Sealed** to the group's public key: made by the maintainer's `seal-page-keyrings` command for pages that were stored unwrapped, and opened with the group's private key (`unsealPageKeyring`), so a group password does not guard it. **Unwrapped**, so the server can read the page: the first page of most accounts made before 2026-12-06, until the command is applied (README, "Deploy"). The next rotation of the page's key, or of the group's, wraps either of the last two; only a browser can do that. Sealing keeps the same keys: content saved under them stays readable to whoever copied them or has a backup from before, until a browser rotates the page key and merges the page (a snapshot's own key is never replaced).
- Group keys: rotated by the remover's **browser** right after a member is removed, and when a public group is made private. The server does not force it: if that client stops half way, the rotation does not happen. If it fails after the removals, the browser now says so (the removed users keep the old keys until General > Rotate encryption keys succeeds).
- Whoever may manage members may rotate (a removal needs it). The server checks that a rotation covers exactly the group's members, invitations, requests and pages and keeps it public or private; it cannot check the new keys themselves.
- Rotation protects future content; it cannot take back what a removed member already saw.
- Users can also rotate their own and a group's keys manually.

## What the server can see (not encrypted)
Account email (stored "peppered": encrypted under a key held only in server environment, searched by HMAC blind index), plan and Stripe IDs, who is in which group and with which role, which pages exist in which group, the page link graph (backlinks, last-parent), timestamps, sizes, IP addresses for rate limiting, and how the sign-up was found (the tag of the link and an optional pick from a short list, never free text). Everything else is ciphertext in Postgres; server-held secrets additionally protect the email, the login-hash verifier, 2FA secret, recovery codes and group password verifier.

Server-side pepper keys are the one thing whose loss makes data unreadable that the user cannot rescue: back them up ([architecture.md](architecture.md)).

## Where "end-to-end" does not hold
- **Public groups**: the group access key is stored readable by anyone; the server and anyone with a page link can read the content. Group members' names stay secret.
- **External, non-embedded images and YouTube embeds** load from third parties.
- **Feedback** messages are stored as plain text in `public.feedback` and sent as plain email to the maintainer in a daily digest.
- **Email** is needed by the server to send mail.

## Consequences (by design)
No password reset: a forgotten password means the data is unrecoverable. No server-side search or indexing across pages. Offline sync is hard for the same reason.

## Gaps
- Whitepaper says the user master key uses "the email as salt"; the salt is a hash of the lowercase email (a few legacy accounts keep case).
- The Whitepaper and `README` are the only places key rotation is described to users; the 24 h overlap and the client-driven group rotation are not stated there.

## Source
`packages/@stdlib/crypto/src/**`, `apps/client/src/core/crypto.ts`, `apps/app-server/src/utils/{crypto,users,group-key-rotation}.ts`, `data-hashes/*/` (`userGettable`), `apps/collab-worker/src/connection.ts`, `MembersTab.vue`

**Contexts** are written only through `cipherContext` (`@deeplib/misc`, `cipher-contexts.ts`): a typed registry of each context and the ids it needs. They are JSON associated data, so a context name and the order of its ids are stored data and may never change; a spec fails if an app or package builds one by hand. What a page's data is encrypted with (updates, awareness, keyring, titles, snapshots, moving a page to another group, rotating its key) is `apps/client/src/core/page-crypto.ts`, the one module that knows those contexts.
