// When each other tool is the better choice, and when DeepNotes is. Written from the cells of
// `compare-data.ts`: a line here that its cells do not support does not belong here.

export interface BetterChoice {
  productId: string;
  /** Reasons to pick them, each a thing their own pages state */
  them: string[];
  /** Reasons to pick DeepNotes over them */
  us: string[];
}

export const BETTER_CHOICES: BetterChoice[] = [
  {
    productId: 'obsidian',
    them: [
      'You want your notes as plain Markdown files on your own device, and to keep working offline.',
      'You want plugins, or to import from many other note apps.',
      'You want to search across all your notes.',
    ],
    us: [
      'You want end-to-end encryption by default, on the free plan, with no add-on. In Obsidian it comes with the paid Sync service, and the local vault is not encrypted.',
      'You want notes that hold other notes on the canvas itself, and live collaboration inside the same canvas.',
      'You would rather have no files to sync, and one web app on every device.',
    ],
  },
  {
    productId: 'heptabase',
    them: [
      'You study or research, and want PDFs, videos and web pages as cards, with search across everything.',
      'You want desktop and mobile apps, an API and MCP server.',
    ],
    us: [
      'You want end-to-end encryption: Heptabase’s own security article says its encryption is in transit and at rest on the server, which is not end-to-end.',
      'You want the code to be open, so anyone can read how notes are protected.',
      'You want to start on a free plan: Heptabase’s support article says it “only offers a free plan through collaboration.”',
    ],
  },
  {
    productId: 'milanote',
    them: [
      'You collect images and references for a creative project, and want board search and apps on your devices.',
      'You share boards with clients through a link with no sign-up.',
    ],
    us: [
      'You want the service itself unable to read your notes. Milanote describes encryption at rest and in transit, and logs support staff’s access to content.',
      'You want notes inside notes, to any depth, rather than boards inside boards.',
    ],
  },
  {
    productId: 'anytype',
    them: [
      'You want a local-first tool that works offline, with apps for every major platform, and that you can self-host.',
      'You think in objects and relations, more than in space.',
    ],
    us: [
      'You think spatially: Anytype’s pages describe a graph of connections, and do not describe an infinite canvas.',
      'You want one web app with nothing to install, and live editing with names and cursors.',
    ],
  },
];
