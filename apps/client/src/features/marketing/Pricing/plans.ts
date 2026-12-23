// What each plan includes: one list for the homepage and the pricing page.
// Prices are what is charged, per month or per year, in each currency. A year
// costs about 20% less than twelve months.

import { type Currency, maxFreePages } from '@deeplib/misc';

export type PlanFeature = {
  icon: string;
  text: string;
  tooltip?: string;
};

export type Plan = {
  id: 'basic' | 'pro';
  title: string;
  monthlyPrice: Record<Currency, number>;
  yearlyPrice: Record<Currency, number>;
  previous?: string;
  features: PlanFeature[];
};

export const PLANS: Plan[] = [
  {
    id: 'basic',
    title: 'Basic',
    monthlyPrice: { usd: 0, brl: 0, eur: 0, gbp: 0 },
    yearlyPrice: { usd: 0, brl: 0, eur: 0, gbp: 0 },
    features: [
      { icon: 'mdi-note', text: `Create up to ${maxFreePages} pages` },
      { icon: 'mdi-server-security', text: 'End-to-end encryption' },
      { icon: 'mdi-axis-arrow', text: 'Infinite canvas, notes inside notes' },
      { icon: 'mdi-graph-outline', text: 'Linked pages instead of folders' },
      { icon: 'mdi-cellphone-link', text: 'Sync across your devices' },
      { icon: 'mdi-shield-account', text: 'Two-factor authentication' },
    ],
  },
  {
    id: 'pro',
    title: 'Pro',
    monthlyPrice: { usd: 5, brl: 25, eur: 5, gbp: 4 },
    yearlyPrice: { usd: 48, brl: 240, eur: 48, gbp: 38 },
    previous: 'Basic',
    features: [
      { icon: 'mdi-note', text: 'Unlimited pages' },
      {
        icon: 'mdi-account-group',
        text: 'Shared groups, edited in real time',
        tooltip:
          'People on the free plan can join and read. Everyone who edits needs Pro.',
      },
      {
        icon: 'mdi-earth',
        text: 'Private and public groups',
        tooltip:
          'Public groups are viewable by anyone with a link to one of its pages, but only editable by its members.',
      },
      { icon: 'mdi-lock', text: 'Password protected groups' },
      { icon: 'mdi-account-supervisor', text: 'Manage user roles' },
      { icon: 'mdi-history', text: '14-day page history' },
    ],
  },
];

// The same plans side by side, for the pricing page. `true` is a check mark,
// `false` a dash, a string is shown as is.
export type ComparisonRow = {
  label: string;
  basic: boolean | string;
  pro: boolean | string;
};

export const COMPARISON: ComparisonRow[] = [
  { label: 'Pages', basic: `Up to ${maxFreePages}`, pro: 'Unlimited' },
  { label: 'End-to-end encryption', basic: true, pro: true },
  { label: 'Infinite canvas, notes inside notes', basic: true, pro: true },
  { label: 'Linked pages instead of folders', basic: true, pro: true },
  { label: 'Sync across your devices', basic: true, pro: true },
  { label: 'Two-factor authentication', basic: true, pro: true },
  { label: 'Join and read groups you are invited to', basic: true, pro: true },
  { label: 'Shared groups, edited in real time', basic: false, pro: true },
  { label: 'Private and public groups', basic: false, pro: true },
  { label: 'Password protected groups', basic: false, pro: true },
  { label: 'Manage user roles', basic: false, pro: true },
  { label: 'Page history', basic: false, pro: '14 days' },
];

export const FAQ: { question: string; answer: string }[] = [
  {
    question: 'Is my data encrypted on the free plan?',
    answer:
      'Yes. Every plan is end-to-end encrypted: your notes are encrypted in your browser before they are sent.',
  },
  {
    question: 'Do the people I collaborate with need Pro?',
    answer:
      'Only to edit. Anyone with a free account can join your group and read its notes, still end-to-end encrypted if the group is private. Everyone who edits them needs Pro.',
  },
  {
    question: 'How do I pay?',
    answer:
      'Payments are handled by Stripe. DeepNotes never sees your card details.',
  },
  {
    question: 'Can I change or cancel my plan?',
    answer:
      'Yes, from the billing portal. Open it with "Manage subscription" on this page, or from your account settings.',
  },
  {
    question: 'What happens to my pages if I stop paying?',
    answer:
      'Nothing is deleted. Pages created while you had Pro become read-only: you can still open and export them. The ones created on the free plan stay editable.',
  },
  {
    question: 'Can I get a refund?',
    answer:
      'Yes, in full within 7 days of paying. Write to contact@deepnotes.app.',
  },
  {
    question: 'What does the yearly plan save?',
    answer: 'Paying yearly takes 20% off the monthly price.',
  },
];
