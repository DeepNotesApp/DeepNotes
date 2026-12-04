import { mainLogger } from '@stdlib/misc';

import { sendBrevoMail } from './brevo';
import { describeMailError } from './describe-error';
import { sendMailjetMail } from './mailjet';
import { sendSesMail } from './ses';

export { sendBrevoMail } from './brevo';
export { sendMailjetMail } from './mailjet';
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
 * Amazon SES IAM policy and be a valid sender at Brevo and Mailjet, the fallbacks.
 */
export const MAIL_FROM = { name: 'DeepNotes', email: 'contact@deepnotes.app' };

export type MailSendFunc = (opts: MailOptions) => Promise<void>;

/** The configured providers, in the order in which to try them */
function _getMailProviders() {
  const providers: [string, MailSendFunc][] = [];

  if (process.env.BREVO_API_KEY) {
    providers.push(['Brevo', sendBrevoMail]);
  }

  if (process.env.MAILJET_API_KEY && process.env.MAILJET_API_SECRET) {
    providers.push(['Mailjet', sendMailjetMail]);
  }

  // These two share the load
  providers.sort(() => Math.random() - 0.5);

  // Amazon SES goes first when it's configured; the others are its fallback
  if (
    process.env.SES_REGION &&
    process.env.SES_ACCESS_KEY_ID &&
    process.env.SES_SECRET_ACCESS_KEY
  ) {
    providers.unshift(['Amazon SES', sendSesMail]);
  }

  return providers;
}

export async function sendMail(opts: MailOptions) {
  const funcLogger = mainLogger.sub('sendMail');

  const providers = _getMailProviders();

  if (providers.length === 0) {
    funcLogger.error('No mail provider is configured.');
  }

  for (const [serviceName, sendFunc] of providers) {
    try {
      await sendFunc(opts);

      funcLogger.info(`Mail sent via ${serviceName}.`);

      return;
    } catch (error) {
      funcLogger.error(
        `Sending via ${serviceName} failed: ${describeMailError(error)}`,
      );
    }
  }

  throw new Error('Failed to send mail.');
}
