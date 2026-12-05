import { mainLogger } from '@stdlib/misc';

import { describeMailError } from './describe-error';
import { sendSesMail } from './ses';

export { MAIL_FROM } from './from';
export * from './layout';
export * from './mails';
export { sendSesMail } from './ses';

export interface MailOptions {
  from: { name: string; email: string };
  to: string[];
  subject: string;
  html: string;
  /** Plain text version. Without it, one is derived from simple HTML or none */
  text?: string;
}

/** Amazon SES needs all three of these values */
function _isSesConfigured() {
  return !!(
    process.env.SES_REGION &&
    process.env.SES_ACCESS_KEY_ID &&
    process.env.SES_SECRET_ACCESS_KEY
  );
}

export async function sendMail(opts: MailOptions) {
  const funcLogger = mainLogger.sub('sendMail');

  if (!_isSesConfigured()) {
    funcLogger.error('Amazon SES is not configured.');

    throw new Error('Failed to send mail.');
  }

  try {
    await sendSesMail(opts);

    funcLogger.info('Mail sent via Amazon SES.');
  } catch (error) {
    funcLogger.error(
      `Sending via Amazon SES failed: ${describeMailError(error)}`,
    );

    throw new Error('Failed to send mail.');
  }
}
