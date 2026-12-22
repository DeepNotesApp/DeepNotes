# Accounts and security

## Registration
Email + password (strength-checked with zxcvbn). The browser derives keys and sends only a login hash, the public key and encrypted keys ([encryption.md](encryption.md)). The form also asks, optionally, how the person heard of DeepNotes (a pick from a fixed list), and sends the tag of the first link that brought them (`?ref=`, kept in local storage until registering): both are stored as plain text on the account (`users.signup_ref`, `signup_heard_from`; `@deeplib/misc` `signup-source.ts` is the one allowlist, and a database check repeats it), never refuse a registration, and exist only to be counted. A verification link by email (valid 1 hour) is required before first login. There is no social login.

## Sign-in
The browser derives the login hash; the server re-hashes it (Argon2id) and compares. Failures are limited in a 15-minute window (fixed by the first one; blocked tries do not extend it): 4 wrong guesses at an address from one IP, 10 from one IP, 20 at an address from everywhere. The last does not apply to a device that has signed in to the account before, so knowing an address is not enough to lock its owner out. Each attempt is counted atomically before it is checked and given back unless it was a wrong guess, so guesses sent in parallel cannot slip under the limit (`apps/app-server/src/trpc/api/sessions/login-attempts.ts`, `utils/attempts.ts`). Once signed in, 10 wrong passwords (the account's, or a group's) in 15 minutes block further checks. Mails with a code (verification, email change) go out at most once a minute and 10 times a day per address or account, and one IP can register 30 accounts an hour. Optional two-factor authentication (TOTP app) with recovery codes and "remember this device". A code works once. A remembered browser holds a random token in a cookie (`trustedDevice`, a year); changing the password, email or keys, disabling 2FA or "forget trusted devices" ends the trust. The secret is shown again only for the password and a current code.

Sessions: signing out ends the session even if the access token has expired. A refresh token that was replaced more than 30 seconds earlier ends the session when it comes back (`api/sessions/refresh.ts`). The one exception is a retry of the last refresh: the browser names each refresh with a random text it keeps until the new keys are stored, and asking again with it (with the token from before the answer, or the one it brought) gives the same answer, so a lost answer does not log anyone out. A copy of the cookie alone does not have that name. A session is deleted a week after it expires (`purgeExpiredRows`); the device it was made from stays.

Sign-ups: the verification link lasts an hour from the mail it is in (resending renews it). An account never verified, and never signed in to, is deleted a week after that (`purgeUnverifiedUsers`).

## Sessions
Access token 30 min; refresh token 1 hour, or 7 days with "remember me". Refresh codes are single-use: a reused one is refused. The client logs out (which invalidates the session everywhere) only when the server refuses a refresh, never when it gets no answer; tabs refresh one at a time (Web Locks) so they cannot refuse each other. The user's keys are kept in local storage encrypted under a per-session key. An invalidated session is refused by the collab rooms within a few seconds. The realtime and collab Workers refuse (401) a socket from a browser that says it is signed in but has no valid access token, rather than treat it as a visitor.

## Account actions
Change email (verified by code), change password (re-encrypts keys), rotate keys, manage 2FA and trusted devices, open billing portal, delete account (permanently deletes data and the Stripe customer). Feedback form (rate limited; signed-in senders may send anonymously; visitors who are not signed in pass Cloudflare Turnstile when `TURNSTILE_SECRET_KEY` is set) stores the message (route, browser, and a visitor's optional reply email; signed-in senders are answered at their account email) in `feedback`. The scheduler Worker's daily run (03:00 UTC) mails the maintainer (`FEEDBACK_DIGEST_TO`, else the sender address) every feedback with a null `notified_at` in one digest (up to 50, oldest first, the rest the next day; nothing on days without any), and marks only those; a failed mail fails the run and is retried the next day. The manager commands `feedback-list` and `feedback-review` mark it read and mail the sender once (reply email, else the account email unless anonymous). Deleting the account deletes its feedback.

## Forgotten password
No recovery, by design. The only option is a new account; support can delete the old one.

## Email
Amazon SES is the only provider. Mails: registration, email change, feedback digest, feedback read, sign-up alert, test.

## Source
`apps/app-server/src/trpc/api/{sessions,users}/**`, `packages/@deeplib/misc/src/signup-source.ts`, `apps/client/src/features/auth/signup-source.ts`, `websocket/users/**`, `packages/@deeplib/misc/src/tokens.ts`, `packages/@deeplib/mail/src/**`, `apps/client/src/features/{auth,account}/**`
