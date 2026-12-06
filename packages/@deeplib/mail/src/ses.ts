import { iif, required } from '@stdlib/misc';
import { AwsClient } from 'aws4fetch';
import { once } from 'lodash';

import type { MailOptions } from '.';
import { htmlToText } from './html-to-text';

// Amazon SES, through its v2 HTTPS API

// Mails are sent while a database transaction is open, so don't wait forever
const TIMEOUT = 10 * 1000;

const _getAwsClient = once(
  () =>
    new AwsClient({
      accessKeyId: required(
        process.env.SES_ACCESS_KEY_ID,
        'the SES_ACCESS_KEY_ID variable',
      ),
      secretAccessKey: required(
        process.env.SES_SECRET_ACCESS_KEY,
        'the SES_SECRET_ACCESS_KEY variable',
      ),
      region: process.env.SES_REGION,
      service: 'ses',
      retries: 2,
    }),
);

export async function sendSesMail({
  from,
  to,
  subject,
  html,
  text,
}: MailOptions) {
  const utf8 = (data: string) => ({ Data: data, Charset: 'UTF-8' });

  const response = await _getAwsClient().fetch(
    `https://email.${process.env.SES_REGION}.amazonaws.com/v2/email/outbound-emails`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT),
      body: JSON.stringify({
        FromEmailAddress: `"${from.name}" <${from.email}>`,
        Destination: { ToAddresses: to },
        Content: {
          Simple: {
            Subject: utf8(iif(process.env.DEV, '[SES] ', '') + subject),
            Body: {
              Html: utf8(html),
              Text: utf8(text ?? htmlToText(html)),
            },
          },
        },
        ConfigurationSetName: process.env.SES_CONFIGURATION_SET || undefined,
      }),
    },
  );

  if (!response.ok) {
    throw Object.assign(new Error(await response.text()), {
      status: response.status,
    });
  }
}
