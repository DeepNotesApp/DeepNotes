import type { MailOptions } from '@deeplib/mail';

// The wording and design of the mail that retires the desktop and mobile apps.
// Mail programs need tables and inline styles

const SITE = 'https://deepnotes.app';
const HELP = `${SITE}/help`;

const title = 'DeepNotes is now web only';

const intro =
  'We have retired the DeepNotes desktop and mobile apps. DeepNotes continues on the web, with the same account and the same notes.';

const nothingToDo = {
  question: 'Already using DeepNotes in a web browser?',
  answer: "There's nothing you need to do.",
};

const stepsTitle = 'If you use a desktop or mobile app';

const steps = [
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
];

const reason = "You're receiving this because you have a DeepNotes account.";

const font =
  "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;";

const paragraph = `margin: 0; ${font} font-size: 16px; line-height: 24px; color: #3d4450;`;

const stepRows = steps
  .map(
    (step, index) => `
      <tr>
        <td width="44" valign="top" style="padding: 0 0 20px 0;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="30" height="30" align="center" valign="middle" bgcolor="#e5f1fc" style="border-radius: 15px; ${font} font-size: 14px; font-weight: 700; color: #006dd2;">${
                index + 1
              }</td>
            </tr>
          </table>
        </td>
        <td valign="top" style="padding: 3px 0 20px 0;">
          <p style="${paragraph} font-weight: 600; color: #181c23;">${
            step.title
          }</p>
          <p style="${paragraph} font-size: 15px; line-height: 23px;">${
            step.text
          }</p>
        </td>
      </tr>`,
  )
  .join('');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #eef1f5;">
  <div style="display: none; max-height: 0; overflow: hidden;">Same account, same notes, in your browser.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef1f5">
    <tr>
      <td align="center" style="padding: 32px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px;">
          <tr>
            <td align="center" bgcolor="#181818" style="border-radius: 14px 14px 0 0; padding: 32px 24px 28px 24px;">
              <img src="${SITE}/icons/white-logo-transparent.png" width="72" height="72" alt="" style="display: block; border: 0;">
              <p style="margin: 12px 0 0 0; ${font} font-size: 22px; font-weight: 700; color: #ffffff;">DeepNotes</p>
            </td>
          </tr>
          <tr>
            <td bgcolor="#ffffff" style="border-radius: 0 0 14px 14px; padding: 36px 32px 16px 32px;">
              <h1 style="margin: 0 0 14px 0; ${font} font-size: 26px; line-height: 32px; color: #181c23;">${title}</h1>
              <p style="${paragraph}">${intro}</p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 26px 0;">
                <tr>
                  <td bgcolor="#006dd2" style="border-radius: 8px;">
                    <a href="${SITE}" style="display: inline-block; padding: 13px 28px; ${font} font-size: 16px; font-weight: 600; color: #ffffff; text-decoration: none;">Open DeepNotes</a>
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 30px 0;">
                <tr>
                  <td bgcolor="#f2f8fe" style="border-left: 4px solid #006dd2; border-radius: 6px; padding: 14px 18px;">
                    <p style="${paragraph} font-size: 15px;"><b>${nothingToDo.question}</b><br>${nothingToDo.answer}</p>
                  </td>
                </tr>
              </table>
              <h2 style="margin: 0 0 18px 0; ${font} font-size: 18px; line-height: 24px; color: #181c23;">${stepsTitle}</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${stepRows}
              </table>
              <p style="${paragraph} font-size: 14px; border-top: 1px solid #e6e9ee; padding: 20px 0 8px 0;">Need help? Visit the <a href="${HELP}" style="color: #006dd2;">help page</a>.</p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding: 20px 24px 0 24px;">
              <p style="margin: 0; ${font} font-size: 12px; line-height: 18px; color: #6b7380;">${reason}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

// For mail programs that don't show the design
const text = [
  title,
  intro,
  `Open DeepNotes: ${SITE}`,
  `${nothingToDo.question} ${nothingToDo.answer}`,
  `${stepsTitle}:`,
  steps
    .map((step, index) => `${index + 1}. ${step.title}. ${step.text}`)
    .join('\n'),
  `Need help? ${HELP}`,
  reason,
].join('\n\n');

export const webOnlyNotice: Omit<MailOptions, 'to'> = {
  from: { name: 'DeepNotes', email: 'account@deepnotes.app' },
  subject: title,
  html,
  text,
};
