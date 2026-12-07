# Security policy

DeepNotes is an end-to-end encrypted note tool, so a weakness in how it protects notes matters more than most bugs. Thank you for reporting one.

## Report it privately

Email **contact@deepnotes.app** with what you found and how to reproduce it. Please do not open a public issue or post it in Discord or Reddit until it is fixed.

DeepNotes is run by one part-time maintainer: expect an answer in days, not hours, and a fix as soon as it can be made safely. There is no bug bounty, and no security audit has been done yet, so careful reports are the audit.

## What counts

Anything that lets someone who should not read or change a user's notes do so, or that weakens the guarantees in the [whitepaper](https://deepnotes.app/whitepaper) and [docs/ground-truth/encryption.md](docs/ground-truth/encryption.md): the key hierarchy, authentication and sessions, group access and roles, the realtime and collaboration servers, the billing webhook, and the client's handling of untrusted content (pasted notes, imported files, links).

What the server can see by design (email, plan, group membership, roles, the page link graph) is written in `encryption.md`; reporting that it sees them is not a vulnerability, but a way to see more is.

## Please

- Test only with accounts you own, and do not read, change or delete other people's data.
- Do not run denial-of-service or volume tests against the production service.
- Give me a reasonable time to fix it before you publish.

## Versions

Only the running service at [deepnotes.app](https://deepnotes.app) and the `main` branch are supported.
