// schema.org descriptions of the public pages, for search engines (JSON-LD).
// Pure: prices come from `plans.ts` and the wording from `claims.md`; nothing
// here may say more than those do (no ratings, no company, no awards).
import {
  canonicalUrl,
  SHARE_IMAGE,
  SITE_NAME,
} from 'src/shared/utils/social-meta';

import type { Plan } from './Pricing/plans';

const REPO_URL = 'https://github.com/DeepNotesApp/DeepNotes';

const money = (amount: number) => amount.toFixed(2);

export function softwareApplication(input: {
  description: string;
  plans: Plan[];
}) {
  const offers = input.plans.flatMap((plan) => {
    if (plan.monthlyPrice === 0) {
      return [
        {
          '@type': 'Offer',
          name: `${plan.title} (free)`,
          price: '0',
          priceCurrency: 'USD',
          url: canonicalUrl('/pricing'),
        },
      ];
    }

    return [
      {
        '@type': 'Offer',
        name: `${plan.title}, billed monthly`,
        price: money(plan.monthlyPrice),
        priceCurrency: 'USD',
        url: canonicalUrl('/pricing'),
      },
      {
        '@type': 'Offer',
        // "$4 per month billed yearly" is $48 a year: say the amount charged
        name: `${plan.title}, billed yearly`,
        price: money(plan.yearlyPrice * 12),
        priceCurrency: 'USD',
        url: canonicalUrl('/pricing'),
      },
    ];
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    url: canonicalUrl('/'),
    description: input.description,
    image: SHARE_IMAGE.url,
    applicationCategory: 'ProductivityApplication',
    operatingSystem: 'Any (in a web browser)',
    license: 'https://www.gnu.org/licenses/agpl-3.0.html',
    codeRepository: REPO_URL,
    sameAs: [REPO_URL],
    offers,
  };
}

export function article(input: {
  path: string;
  headline: string;
  description: string;
  /** ISO date, as shown on the page */
  datePublished: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.headline,
    description: input.description,
    image: SHARE_IMAGE.url,
    datePublished: input.datePublished,
    mainEntityOfPage: canonicalUrl(input.path),
    author: { '@type': 'Person', name: 'Gustavo Toyota' },
  };
}
