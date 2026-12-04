import { mainLogger } from '@stdlib/misc';

import { describeMailError } from './describe-error';
import { sendSesMail } from './ses';

export { sendSesMail } from './ses';

export interface MailOptions {
  from: { name: string; email: string };
  to: string[];
  subject: string;
  html: string;
  /** Plain text version. Without it, one is derived from simple HTML or none */
  text?: string;
}

/**
 * The address every mail is sent from. Replies reach the owner through the
 * Cloudflare Email Routing catch-all. The sender must also be allowed by the
 * Amazon SES IAM policies (both IAM users).
 */
export const MAIL_FROM = { name: 'DeepNotes', email: 'contact@deepnotes.app' };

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
