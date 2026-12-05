import { MAIL_FROM, type MailOptions, renderMail, SITE } from '@deeplib/mail';

// The wording of the mail that retires the desktop and mobile apps. The design
// is the one shared by all mails

const title = 'DeepNotes is now web only';

export const webOnlyNotice: Omit<MailOptions, 'to'> = {
  from: MAIL_FROM,
  subject: title,
  ...renderMail({
    title,
    preheader: 'Same account, same notes, in your browser.',
    blocks: [
      {
        type: 'paragraph',
        text: 'We have retired the DeepNotes desktop and mobile apps. DeepNotes continues on the web, with the same account and the same notes.',
      },
      { type: 'button', label: 'Open DeepNotes', href: SITE },
      {
        type: 'callout',
        title: 'Already using DeepNotes in a web browser?',
        text: "There's nothing you need to do.",
      },
      {
        type: 'steps',
        title: 'If you use a desktop or mobile app',
        steps: [
          {
            title: 'Sign in on the web',
            text: 'Open deepnotes.app in your browser and use the same email and password. If you use two-factor authentication, have your authenticator app at hand.',
          },
          {
            title: 'Check your notes before uninstalling',
            text: "Your notes are end-to-end encrypted, so a forgotten password can't be reset. Keep the app until you've signed in on the web.",
          },
          {
            title: 'Uninstall the app',
            text: 'It no longer receives updates and may stop working in the future.',
          },
        ],
      },
      {
        type: 'note',
        text: 'Need help? Visit the',
        link: { label: 'help page', href: `${SITE}/help` },
      },
    ],
    reason: "You're receiving this because you have a DeepNotes account.",
  }),
};
