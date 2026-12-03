import { iif } from '@stdlib/misc';

import type { MailOptions } from '.';
import { postJson } from './http';

// Mailjet, through its v3.1 HTTPS API

export async function sendMailjetMail({
  from,
  to,
  subject,
  html,
  text,
}: MailOptions) {
  const credentials = btoa(
    `${process.env.MAILJET_API_KEY}:${process.env.MAILJET_API_SECRET}`,
  );

  await postJson(
    'https://api.mailjet.com/v3.1/send',
    { Authorization: `Basic ${credentials}` },
    {
      Messages: [
        {
          From: { Name: from.name, Email: from.email },
          To: to.map((email) => ({ Email: email })),
          Subject: iif(process.env.DEV, '[Mailjet] ', '') + subject,
          HTMLPart: html,
          TextPart: text,
        },
      ],
    },
  );
}
