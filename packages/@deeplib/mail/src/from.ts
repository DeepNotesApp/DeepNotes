/**
 * The address every mail is sent from. Replies reach the owner through the
 * Cloudflare Email Routing catch-all. The sender must also be allowed by the
 * Amazon SES IAM policies (both IAM users).
 */
export const MAIL_FROM = { name: 'DeepNotes', email: 'contact@deepnotes.app' };
