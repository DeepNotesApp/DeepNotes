export type Plan = 'basic' | 'pro';

/** Pages a user may create on the Basic plan, besides the main page */
export const maxFreePages = 50;

/** What the server answers when an action needs a better plan. The client
 * recognizes them, to offer the pricing page. */
export const PRO_REQUIRED_MESSAGE =
  'This action requires a Pro plan subscription.';
export const FREE_PAGES_USED_MESSAGE = `You have reached your limit of ${maxFreePages} free pages.`;
