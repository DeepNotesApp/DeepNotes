// The feature comparison, as data. Rules, so the page cannot drift into marketing:
//
// - A competitor's cell says only what that product's OWN pages state, and names the page. When
//   their pages do not say, the cell says "Not stated", which is not the same as "no": we could
//   not find it, or they may simply not mention it. `compare-data.spec.ts` fails a cell with a
//   verdict and no source on that product's own domain.
// - DeepNotes' cells come from docs/ground-truth (canvas, groups, encryption, limits...). Change a
//   fact there, and here, in the same commit.
// - Prices are not compared: they change, and the pages differ in what they show. Each product
//   links its pricing page instead.
// - Re-read every source before a launch post and every quarter, then change `READ_ON`.

/** The day the competitors' pages were read */
export const READ_ON = '2026-12-20';

export type Verdict = 'yes' | 'partly' | 'no' | 'not-stated';

export interface Cell {
  verdict: Verdict;
  /** What their pages state (or, for DeepNotes, what it does), in plain words */
  text: string;
  /** The page it comes from. Required for a competitor's cell unless it is "not-stated" */
  source?: string;
}

export const FEATURE_IDS = [
  'canvas',
  'nesting',
  'arrows',
  'links',
  'encryption',
  'collaboration',
  'offline',
  'search',
  'exchange',
  'open-source',
  'platforms',
  'publish',
  'extensions',
] as const;

export type FeatureId = (typeof FEATURE_IDS)[number];

export const FEATURES: Record<FeatureId, { label: string; question: string }> =
  {
    canvas: {
      label: 'Infinite canvas',
      question: 'Can notes be placed freely on a canvas that has no edge?',
    },
    nesting: {
      label: 'Notes inside notes',
      question: 'Can a note or card hold other notes, to any depth?',
    },
    arrows: {
      label: 'Arrows between notes',
      question: 'Can notes be joined by arrows or lines?',
    },
    links: {
      label: 'Links and backlinks',
      question: 'Can notes link to each other, and show what links to them?',
    },
    encryption: {
      label: 'End-to-end encryption',
      question: 'Is content encrypted so the service cannot read it?',
    },
    collaboration: {
      label: 'Realtime collaboration',
      question: 'Can several people work on the same notes at once?',
    },
    offline: {
      label: 'Works offline',
      question: 'Can you keep working without a connection?',
    },
    search: {
      label: 'Search across everything',
      question: 'Can you search all your notes at once?',
    },
    exchange: {
      label: 'Import and export',
      question: 'Can you bring notes in, and take them out?',
    },
    'open-source': {
      label: 'Open source',
      question: 'Is the code public, and can you run it yourself?',
    },
    platforms: {
      label: 'Where it runs',
      question: 'Web, desktop, phone?',
    },
    publish: {
      label: 'Publish to the web',
      question: 'Can you share notes with people who have no account?',
    },
    extensions: {
      label: 'Plugins and API',
      question: 'Can you extend it, or connect it to other tools?',
    },
  };

export interface Product {
  id: string;
  name: string;
  /** The hosts its sources may be on */
  hosts: string[];
  pricingUrl: string;
  /** One line on what it is, in their own terms */
  summary: string;
  cells: Record<FeatureId, Cell>;
}

const NOT_STATED = (what: string): Cell => ({
  verdict: 'not-stated',
  text: `Not stated on the pages we read. ${what}`.trim(),
});

// ---------------------------------------------------------------------------

export const DEEPNOTES: Product = {
  id: 'deepnotes',
  name: 'DeepNotes',
  hosts: ['deepnotes.app', 'github.com'],
  pricingUrl: 'https://deepnotes.app/pricing',
  summary: 'End-to-end encrypted infinite canvases with deep nesting.',
  cells: {
    canvas: {
      verdict: 'yes',
      text: 'Notes sit anywhere on an infinite canvas you pan and zoom.',
    },
    nesting: {
      verdict: 'yes',
      text: 'Any note can hold other notes and arrows, to any depth, and can be collapsed.',
    },
    arrows: {
      verdict: 'yes',
      text: 'Curved or straight, solid or dashed, with heads, labels and colors.',
    },
    links: {
      verdict: 'yes',
      text: 'A note can link to a page, and a page lists the notes that link to it. There is no folder tree: your structure builds itself as you navigate.',
    },
    encryption: {
      verdict: 'yes',
      text: 'On by default, on the free plan too: notes, titles and edits are encrypted in your browser. The server still sees your email, plan, groups and roles, and how pages link. Public groups are readable by the server. There is no password recovery.',
    },
    collaboration: {
      verdict: 'yes',
      text: 'Live editing with names and cursors, roles, and an optional group password. People on the free plan can join and read; everyone who edits needs a paid plan.',
    },
    offline: {
      verdict: 'no',
      text: 'No offline editing: the installed app shows an offline page, and nothing else.',
    },
    search: {
      verdict: 'partly',
      text: 'Find and replace inside the open page only. No search across pages.',
    },
    exchange: {
      verdict: 'partly',
      text: 'Import .md and .txt files as notes, one note per file. Export a note, with or without the notes inside it, as Markdown. No other formats, and no whole-workspace export.',
    },
    'open-source': {
      verdict: 'yes',
      text: 'AGPL-3.0. Self-hosting is documented, on Cloudflare Workers and one Postgres, and tested only there.',
      source: 'https://github.com/DeepNotesApp/DeepNotes',
    },
    platforms: {
      verdict: 'partly',
      text: 'Web only, in any modern browser on computers, phones and tablets; it can be installed as an app. No desktop or mobile apps.',
    },
    publish: {
      verdict: 'yes',
      text: 'Public groups: anyone with a page link can read it, with no account. Paid plan. The server can read them too.',
    },
    extensions: {
      verdict: 'no',
      text: 'No plugins or extensions.',
    },
  },
};

// ---------------------------------------------------------------------------

export const OBSIDIAN: Product = {
  id: 'obsidian',
  name: 'Obsidian',
  hosts: ['obsidian.md'],
  pricingUrl: 'https://obsidian.md/pricing',
  summary: 'Notes as local Markdown files, with a Canvas view.',
  cells: {
    canvas: {
      verdict: 'yes',
      text: 'Canvas: “Infinite space to research, brainstorm, diagram, and lay out your ideas.”',
      source: 'https://obsidian.md/canvas',
    },
    nesting: {
      verdict: 'partly',
      text: 'Canvas has groups and “nested canvas”: “Canvas views can be embedded in notes, and even nested within another Canvas.” Collapsing is not stated.',
      source: 'https://obsidian.md/canvas',
    },
    arrows: {
      verdict: 'yes',
      text: 'Connections between cards, with labels and colors.',
      source: 'https://obsidian.md/canvas',
    },
    links: {
      verdict: 'yes',
      text: '“Create connections between your notes.” Backlinks are listed for Publish sites.',
      source: 'https://obsidian.md/publish',
    },
    encryption: {
      verdict: 'partly',
      text: 'Only in Obsidian Sync (paid), where end-to-end encryption is the default for new remote vaults. “Obsidian doesn’t encrypt your local vault,” and some metadata (which device uploaded a file, when, and the file path mapping) is not end-to-end encrypted.',
      source: 'https://obsidian.md/help/sync/security',
    },
    collaboration: {
      verdict: 'partly',
      text: 'Sync: “Notes are updated in real-time across your team’s devices.” Limits are not stated.',
      source: 'https://obsidian.md/sync',
    },
    offline: {
      verdict: 'yes',
      text: '“Obsidian is designed to work even without an internet connection.”',
      source: 'https://obsidian.md/sync',
    },
    search: NOT_STATED(
      'Publish sites list “Graph and full text search” on their pricing page.',
    ),
    exchange: {
      verdict: 'partly',
      text: 'Imports from many apps (Notion, Evernote, Roam, Logseq, Apple Notes, Google Keep and others) and from Markdown, HTML and CSV. Notes are stored as plain Markdown files; canvas export to an image is stated. Other export formats are not.',
      source: 'https://obsidian.md/help/import',
    },
    'open-source': NOT_STATED(
      'They do point to an open-source repository for the Importer plugin.',
    ),
    platforms: {
      verdict: 'yes',
      text: '“Mac, Windows, Linux, iOS, Android, and even headless on a server.” A web app is not stated.',
      source: 'https://obsidian.md/sync',
    },
    publish: {
      verdict: 'yes',
      text: 'Obsidian Publish (paid): “Publish your notes instantly from the Obsidian app.”',
      source: 'https://obsidian.md/publish',
    },
    extensions: {
      verdict: 'yes',
      text: '“With thousands of plugins and themes, you can shape Obsidian to fit your way of thinking,” and an open API for building them.',
      source: 'https://obsidian.md/',
    },
  },
};

// ---------------------------------------------------------------------------

export const HEPTABASE: Product = {
  id: 'heptabase',
  name: 'Heptabase',
  hosts: ['heptabase.com', 'wiki.heptabase.com', 'support.heptabase.com'],
  pricingUrl: 'https://heptabase.com/pricing',
  summary: 'Cards on whiteboards, for learning and research.',
  cells: {
    canvas: {
      verdict: 'yes',
      text: '“An unlimited desktop for placing cards.”',
      source: 'https://wiki.heptabase.com/fundamental-elements',
    },
    nesting: {
      verdict: 'partly',
      text: 'Sections “group whiteboard objects” and sub-whiteboards organize sub-topics. Cards inside cards, and collapsing a section, are not stated.',
      source: 'https://wiki.heptabase.com/fundamental-elements',
    },
    arrows: {
      verdict: 'yes',
      text: '“Connect: Draw arrows to connect cards and other objects.”',
      source: 'https://wiki.heptabase.com/fundamental-elements',
    },
    links: {
      verdict: 'yes',
      text: 'Type @ to mention other cards; “block-level backlinks” appear in the card’s info section.',
      source: 'https://wiki.heptabase.com/fundamental-elements',
    },
    encryption: {
      verdict: 'no',
      text: 'Their security article says: “Encryption in transit and server-side encryption at rest are different from end-to-end encryption,” and that search and AI “need to process readable content on servers.”',
      source:
        'https://support.heptabase.com/en/articles/10448141-is-my-data-safe-in-heptabase',
    },
    collaboration: {
      verdict: 'partly',
      text: 'Collaborators get permission levels (view, chat, edit, full access). Simultaneous editing of the same whiteboard is not stated.',
      source: 'https://wiki.heptabase.com/collaborate-and-discuss-with-others',
    },
    offline: {
      verdict: 'partly',
      text: '“The desktop app stores data in a local database for offline use.” What works offline is not stated.',
      source:
        'https://support.heptabase.com/en/articles/10448141-is-my-data-safe-in-heptabase',
    },
    search: {
      verdict: 'yes',
      text: 'Global Search covers “all cards, whiteboards, chats, and tags.”',
      source: 'https://wiki.heptabase.com/user-interface-logic',
    },
    exchange: {
      verdict: 'partly',
      text: 'Imports PDFs, videos, audio and images as cards, and sources such as Readwise and Zotero. “Exporting files” exists; the formats are not stated.',
      source: 'https://wiki.heptabase.com/fundamental-elements',
    },
    'open-source': NOT_STATED(''),
    platforms: {
      verdict: 'yes',
      text: 'Their download page lists Mac, Windows, Linux, iOS and Android. Their privacy policy also mentions a web app.',
      source: 'https://heptabase.com/download',
    },
    publish: {
      verdict: 'partly',
      text: 'Their privacy policy says: “When you publish content, anyone with the link can see it.” How publishing works is not described in the documentation we read.',
      source: 'https://heptabase.com/privacy_policy',
    },
    extensions: {
      verdict: 'yes',
      text: 'An MCP server, an API and command-line tools are named in their privacy policy; Readwise and Zotero integrations are on their home page.',
      source: 'https://heptabase.com/privacy_policy',
    },
  },
};

// ---------------------------------------------------------------------------

export const MILANOTE: Product = {
  id: 'milanote',
  name: 'Milanote',
  hosts: ['milanote.com', 'help.milanote.com'],
  pricingUrl: 'https://milanote.com/plans',
  summary: 'Boards for creative projects, with images, notes and links.',
  cells: {
    canvas: {
      verdict: 'yes',
      text: 'Things sit “side-by-side on an infinite virtual canvas.”',
      source: 'https://milanote.com/product/online-whiteboard',
    },
    nesting: {
      verdict: 'partly',
      text: 'Boards can sit inside other boards: “boards can be placed inside of one another.” Cards inside cards, and collapsing, are not stated.',
      source: 'https://help.milanote.com/en/articles/9860073-nesting-boards',
    },
    arrows: {
      verdict: 'yes',
      text: 'Lines connect cards (“Drag the arrowhead to create a line or connect it with another card”) and can carry labels.',
      source: 'https://help.milanote.com/en/articles/111391-lines',
    },
    links: NOT_STATED(
      'Their help centre lists an article on shortcuts to boards.',
    ),
    encryption: {
      verdict: 'not-stated',
      text: 'Not described as end-to-end. Their security page states “encrypted at rest using AES-256” and TLS in transit, with keys managed by their storage providers, and that content access by support staff is logged.',
      source:
        'https://help.milanote.com/en/articles/382480-security-practices-at-milanote',
    },
    collaboration: {
      verdict: 'yes',
      text: '“Collaborate with your team in real-time on an infinite canvas.”',
      source: 'https://milanote.com/product/online-whiteboard',
    },
    offline: NOT_STATED(''),
    search: {
      verdict: 'yes',
      text: 'Search covers “your current board and the contents of every other board you’ve created.”',
      source: 'https://help.milanote.com/en/articles/1116205-search',
    },
    exchange: {
      verdict: 'partly',
      text: 'Accepts common image formats; boards download as a PDF. Other formats are not stated.',
      source: 'https://milanote.com/product/online-whiteboard',
    },
    'open-source': NOT_STATED(''),
    platforms: {
      verdict: 'yes',
      text: 'A web whiteboard, plus desktop and mobile apps.',
      source: 'https://milanote.com/',
    },
    publish: {
      verdict: 'partly',
      text: '“Share a secret link to any board (no signup required to view).”',
      source: 'https://milanote.com/product/online-whiteboard',
    },
    extensions: NOT_STATED('They describe a Web Clipper browser extension.'),
  },
};

// ---------------------------------------------------------------------------

export const ANYTYPE: Product = {
  id: 'anytype',
  name: 'Anytype',
  hosts: ['anytype.io', 'doc.anytype.io'],
  pricingUrl: 'https://anytype.io/pricing',
  summary: 'Local-first, end-to-end encrypted objects and relations.',
  cells: {
    canvas: NOT_STATED(
      'Their documentation describes a Graph view of connections between objects.',
    ),
    nesting: NOT_STATED(
      'Toggled headings collapse sections inside a long object.',
    ),
    arrows: NOT_STATED(''),
    links: {
      verdict: 'partly',
      text: 'Links create “relationships in your knowledge base.” Backlinks are not stated on the English pages we read.',
      source: 'https://doc.anytype.io/anytype/llms.txt',
    },
    encryption: {
      verdict: 'yes',
      text: '“All your content is encrypted before it syncs across devices, so Anytype only ever acts as a blind messenger.” Search indexes stay local and unencrypted on your device.',
      source: 'https://doc.anytype.io/anytype/data/privacy-and-encryption.md',
    },
    collaboration: {
      verdict: 'partly',
      text: 'Shared Channels (unlimited ones are paid) and real-time chats. Simultaneous editing of one document is not stated.',
      source: 'https://doc.anytype.io/anytype/resources/memberships.md',
    },
    offline: {
      verdict: 'yes',
      text: '“You can work completely offline, sync across your own devices, or self-host your data.”',
      source: 'https://doc.anytype.io/',
    },
    search: {
      verdict: 'partly',
      text: 'It builds local indexes from your encrypted objects to search them. The scope of a search is not stated.',
      source: 'https://doc.anytype.io/anytype/data/privacy-and-encryption.md',
    },
    exchange: {
      verdict: 'partly',
      text: 'Exports Markdown, PDF, HTML, and its own formats. Migration guides exist for Obsidian, Notion and Evernote; import is “available on desktop only.”',
      source: 'https://doc.anytype.io/anytype/data/import-and-export.md',
    },
    'open-source': {
      verdict: 'partly',
      text: 'Its sync is “powered by AnySync, which is an open-source protocol,” and self-hosting is documented. Whether the app itself is open source is not stated.',
      source: 'https://doc.anytype.io/',
    },
    platforms: {
      verdict: 'partly',
      text: 'Mac, Windows, Linux, iOS and Android. A web app is not stated.',
      source: 'https://doc.anytype.io/anytype/llms.txt',
    },
    publish: {
      verdict: 'yes',
      text: '“Publish Objects as static webpages on your personal subdomain.”',
      source: 'https://doc.anytype.io/anytype/llms.txt',
    },
    extensions: {
      verdict: 'partly',
      text: 'A local API, a Raycast extension and custom CSS are named. A plugin system is not stated.',
      source: 'https://doc.anytype.io/anytype/llms.txt',
    },
  },
};

/** In the order the page shows them */
export const COMPETITORS: Product[] = [OBSIDIAN, HEPTABASE, MILANOTE, ANYTYPE];
export const PRODUCTS: Product[] = [DEEPNOTES, ...COMPETITORS];

/** What a verdict is called on the page, in words (never a color or symbol alone) */
export const VERDICT_LABELS: Record<Verdict, string> = {
  yes: 'Yes',
  partly: 'Partly',
  no: 'No',
  'not-stated': 'Not stated',
};
