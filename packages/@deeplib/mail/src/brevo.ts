import { iif } from '@stdlib/misc';

import type { MailOptions } from '.';
import { postJson } from './http';

// Brevo, through its v3 HTTPS API

export async function sendBrevoMail({
  from,
  to,
  subject,
  html,
  text,
}: MailOptions) {
  await postJson(
    'https://api.brevo.com/v3/smtp/email',
    { 'api-key': process.env.BREVO_API_KEY! },
    {
      sender: { name: from.name, email: from.email },
      to: to.map((email) => ({ email })),
      subject: iif(process.env.DEV, '[Brevo] ', '') + subject,
      htmlContent: html,
      textContent: text,
    },
  );
}
