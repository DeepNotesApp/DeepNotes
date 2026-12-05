// What the homepage screenshots show. Edit this file to change a picture: it is
// plain data (see scene.js for how it becomes notes). Positions are in page
// pixels, relative to the middle of the scene, which lands on the middle of the
// canvas.
const {
  buildScene,
  bullets,
  doc,
  heading,
  paragraph,
  tasks,
  text,
} = require('./scene');

const bold = (value) => text(value, 'bold');
const italic = (value) => text(value, 'italic');
const code = (value) => text(value, 'code');
const mark = (value) => text(value, 'highlight');

// A title note, like the ones that head each picture
const title = (key, x, y) => ({ key, x, y, head: doc(heading(1, key)) });

// Page A, the first page, kept as a favorite. Two of its notes lead to the
// other pages ("Research" and "Build"), which the script makes from them.
const roadmap = buildScene({
  notes: [
    title('Product roadmap', 0, -250),
    {
      key: 'Research',
      x: -300,
      y: -30,
      head: doc(
        heading(2, 'Research'),
        bullets(['Interview 12 users', 'Review competitors']),
      ),
    },
    {
      key: 'Design',
      x: 0,
      y: -10,
      head: doc(
        heading(2, 'Design'),
        paragraph([
          'Wireframes and ',
          bold('prototypes'),
          ' for ',
          italic('onboarding'),
        ]),
      ),
    },
    {
      key: 'Build',
      x: 300,
      y: -30,
      head: doc(heading(2, 'Build'), tasks(['API', 'Web app', 'Mobile app'])),
    },
    {
      key: 'Launch',
      x: 0,
      y: 250,
      head: doc(heading(2, 'Launch'), paragraph(['Target: ', bold('June 12')])),
    },
  ],
  arrows: [
    ['Product roadmap', 'Research', { from: 'left', to: 'top' }],
    ['Product roadmap', 'Design'],
    ['Product roadmap', 'Build', { from: 'right', to: 'top' }],
    ['Design', 'Launch'],
  ],
});

// Page C, made from the note "Research"
const research = buildScene({
  notes: [
    title('Interview takeaways', 0, -250),
    {
      key: 'Pain points',
      x: -270,
      y: -20,
      head: doc(
        heading(2, 'Pain points'),
        bullets([
          [bold('Onboarding'), ' feels long'],
          'Notes get lost in long lists',
        ]),
      ),
    },
    {
      key: 'Quote',
      x: 270,
      y: -20,
      head: doc(
        heading(2, 'Quote'),
        paragraph([italic('"I never know where I saved it"')]),
        paragraph(['Wants ', mark('one place'), ' for everything']),
      ),
    },
    {
      key: 'Next steps',
      x: 0,
      y: 230,
      head: doc(
        heading(2, 'Next steps'),
        tasks([
          'Prototype a search bar',
          ['Goal: ', code('time to find'), ' under 10s'],
        ]),
      ),
    },
  ],
  arrows: [
    ['Interview takeaways', 'Pain points', { from: 'left', to: 'top' }],
    ['Interview takeaways', 'Quote', { from: 'right', to: 'top' }],
    ['Pain points', 'Next steps'],
  ],
});

// Page B, made from the note "Build": a board, whose columns are containers.
// The longest card of each column is about as long as the others, so the
// columns come out about as wide as each other (widths follow the text).
const column = (name, x, color, cards) => ({
  key: name,
  x,
  y: -190,
  top: true,
  color,
  head: doc(paragraph(name)),
  children: cards.map((card) => ({ head: doc(paragraph(card)) })),
});

const PITCH = 205;

const board = buildScene({
  notes: [
    title('Sprint board', 0, -330),
    column('To do', -1.5 * PITCH, undefined, [
      'Write onboarding copy',
      'Set up analytics',
      ['Plan the ', bold('beta')],
      'Audit permissions',
      'Update the docs',
      'Review the roadmap',
      'Invite the team',
    ]),
    column('Doing', -0.5 * PITCH, 'blue', [
      'Redesign pricing page',
      ['Fix ', italic('signup'), ' bug'],
      'Mobile layout',
      'Email templates',
      'Speed up search',
      'Accessibility pass',
    ]),
    column('Review', 0.5 * PITCH, 'yellow', [
      'Search bar and filters',
      'Import from Notion',
      'Keyboard shortcuts',
      'Share dialog copy',
      'Export to Markdown',
    ]),
    column('Done', 1.5 * PITCH, 'green', [
      'Stripe checkout flow',
      'Landing page',
      'Dark mode',
      'Onboarding tour',
      'Password reset',
      'Offline mode',
      'Team invitations',
    ]),
  ],
  // The title leads to each column, like the roadmap's does to its notes
  arrows: ['To do', 'Doing', 'Review', 'Done'].map((name) => [
    'Sprint board',
    name,
    { from: 'bottom', to: 'top' },
  ]),
});

module.exports = { board, research, roadmap };
