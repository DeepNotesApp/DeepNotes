# Purpose

DeepNotes is an open-source, end-to-end encrypted note-taking tool built on infinite canvases, with deep page nesting and realtime collaboration. Web only: [deepnotes.app](https://deepnotes.app).

## The problem it answers

Four frustrations with mainstream note apps, each with a design answer:

| Frustration | Answer |
|---|---|
| One linear wall of text | Floating notes on an infinite canvas ([canvas.md](canvas.md)) |
| A rigid folder tree that gets harder to keep | Detached pages you link to each other; the structure comes from how you navigate ([pages.md](pages.md)) |
| Feature clutter | Only notes and arrows inside pages |
| Weak privacy | Content encrypted on the device before it is sent ([encryption.md](encryption.md)) |

Three values: **simplicity**, **freedom** (of layout and structure), **privacy**.

## Who it is for

People who think spatially and want privacy: mind maps, diagrams, kanban boards, outlines, study notes, flashcards, cheat sheets, family trees, database diagrams. Small teams who want to share encrypted canvases (Pro).

## What it refuses to be

Privacy is chosen over convenience, and the costs are accepted in the open: no recovery of a forgotten password, no search across pages, no server-side features that need to read notes. See [limits.md](limits.md). It is not an offline-first archive, not an extensible platform (no plugins), not a document editor.

## The project

- Open source, AGPL-3.0 (`LICENSE`). Anyone may read how notes are protected, and self-host.
- One part-time maintainer, Gustavo Toyota. The terms of service state DeepNotes is not a registered company.
- Funded by Pro subscriptions ([plans.md](plans.md)).
- Community: Discord, Reddit, GitHub (footer of the site). Contact: contact@deepnotes.app.
- Web only since December 2026: the desktop and mobile apps are discontinued. The web app is an installable PWA ([limits.md](limits.md)).

## Source
`apps/client/src/features/marketing/Help/Pages/WhatIsDeepNotes.vue`, `Index/`, `TermsOfService/`, `layouts/HomeLayout/Footer.vue`, `LICENSE`, `apps/client/public/manifest.webmanifest`
