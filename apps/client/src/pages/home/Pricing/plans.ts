// What each plan includes: one list for the homepage and the pricing page.
// Prices are shown per month; the yearly price is the monthly one with 20% off.

export type PlanFeature = {
  icon: string;
  text: string;
  tooltip?: string;
};

export type Plan = {
  id: 'basic' | 'pro';
  title: string;
  monthlyPrice: number;
  yearlyPrice: number;
  previous?: string;
  features: PlanFeature[];
};

export const PLANS: Plan[] = [
  {
    id: 'basic',
    title: 'Basic',
    monthlyPrice: 0,
    yearlyPrice: 0,
    features: [
      { icon: 'mdi-note', text: 'Create up to 50 pages' },
      { icon: 'mdi-server-security', text: 'End-to-end encryption' },
      { icon: 'mdi-axis-arrow', text: 'Spatial note-taking' },
      { icon: 'mdi-graph-outline', text: 'Graph-based navigation' },
      { icon: 'mdi-cellphone-link', text: 'Collaborate between devices' },
      { icon: 'mdi-shield-account', text: 'Two-factor authentication' },
    ],
  },
  {
    id: 'pro',
    title: 'Pro',
    monthlyPrice: 4.99,
    yearlyPrice: 3.99,
    previous: 'Basic',
    features: [
      { icon: 'mdi-note', text: 'Unlimited pages' },
      {
        icon: 'mdi-account-group',
        text: 'Collaborative groups',
        tooltip: 'Collaborate with other subscribed members.',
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
