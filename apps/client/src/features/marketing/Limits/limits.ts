// What DeepNotes does not do, for the public page. Every line traces to
// docs/ground-truth/limits.md (and the file it links); change them together.
// Numbers (plans, durations) live in `Pricing/plans.ts`, not here.

export interface Limit {
  /** What cannot be done, as a person would put it */
  title: string;
  /** What that means in practice */
  detail: string;
  /** Why it is so, or what would change it */
  why: string;
}

export const LIMITS: Limit[] = [
  {
    title: 'No offline editing',
    detail:
      'The installed app opens an offline page and nothing more. Notes are not cached on your device. Changes the server has not acknowledged yet are kept in your browser, encrypted, and sent when you are back online.',
    why: 'Syncing encrypted, realtime edits after a disconnection is hard. It might change; there is no plan yet.',
  },
  {
    title: 'No search across pages',
    detail:
      'Find and replace works inside the page you have open. There is no search over all your pages.',
    why: 'The server cannot read your notes, so it cannot index them. This is by design.',
  },
  {
    title: 'No password recovery',
    detail:
      'If you forget your password, your notes cannot be read again. The only option is a new account.',
    why: 'Your keys are derived from your password, and nobody else holds them. This is by design.',
  },
  {
    title: 'Web only',
    detail:
      'There are no desktop or mobile apps. DeepNotes works in any modern browser on computers, phones and tablets, and can be installed as an app from the browser.',
    why: 'One maintainer. The older desktop and mobile apps were discontinued.',
  },
  {
    title: 'No plugins or extensions',
    detail: 'You cannot extend DeepNotes. It has notes, arrows and pages.',
    why: 'Simplicity. This is by design.',
  },
  {
    title: 'Editing together needs Pro',
    detail:
      'Everyone who edits the notes of a shared group needs a Pro plan, not only the person who created it. On the free plan you can join a group you are invited to and read it.',
    why: 'It is how the project is funded.',
  },
  {
    title: 'Little exchange with other tools',
    detail:
      'You can export a note, optionally with the notes inside it, as Markdown. You can import .md and .txt files: each becomes one note inside a container. There is no import of other apps’ formats and no export of a whole workspace.',
    why: 'Notes are stored in a custom, encrypted format.',
  },
  {
    title: 'The server can see some things',
    detail:
      'Your email address, your plan, which groups exist and who is in them with which role, which pages exist, how pages link to each other, and when things happened. Everything you write stays encrypted. Public groups are the exception: anyone with the link, and the server, can read them.',
    why: 'These are what the service needs to work. The whitepaper lists them.',
  },
  {
    title: 'Removing someone cannot make them forget',
    detail:
      'When you remove a member from a group, they can no longer open its pages, but they may have already read what was there.',
    why: 'This is true of every system where people can read things.',
  },
  {
    title: 'One person, no guarantees',
    detail:
      'DeepNotes is run by one part-time maintainer. It is not a registered company, no security audit has been done, and there is no uptime guarantee. The code is open, so you can read how notes are protected.',
    why: 'This is the current size of the project.',
  },
  {
    title: 'Data lives in one region',
    detail:
      'Private data is stored in the United States, in a single database.',
    why: 'A single Postgres database keeps the service small.',
  },
  {
    title: 'Page limit on the free plan',
    detail:
      'The free plan allows a fixed number of pages. If a paid plan ends, pages created while it was active become read-only: you can still open and export them, and nothing is deleted.',
    why: 'See the pricing page for the numbers.',
  },
];
