// What a link preview (Open Graph, Twitter/X), a search engine and a crawler
// read from a page's <head>. Pure functions of the route and the page's own
// options, so a spec can check them; `use-meta.ts` is the thin Vue wrapper.

type MetaTag =
  | { name: string; property?: undefined; content: string }
  | { property: string; name?: undefined; content: string };

/** What a page puts in the <head>. The keys only tell the tags apart. */
export interface PageHead {
  title?: string;
  meta?: Record<string, MetaTag>;
  link?: Record<string, { rel: 'canonical'; href: string }>;
  script?: Record<string, { type: 'application/ld+json'; innerHTML: string }>;
}

export const SITE_URL = 'https://deepnotes.app';
export const SITE_NAME = 'DeepNotes';
export const SITE_TITLE = 'DeepNotes - Private notes on an infinite canvas';

/** What the site says about itself, wherever a page has nothing more specific */
export const SITE_DESCRIPTION =
  'An open-source, end-to-end encrypted infinite canvas for notes. Put notes inside notes, connect them, and build mind maps, diagrams and boards. Free plan.';

/** public/meta-image.png: its real size, and what it shows */
export const SHARE_IMAGE = {
  url: `${SITE_URL}/meta-image.png`,
  width: 1200,
  height: 628,
  alt: 'DeepNotes: notes nested inside notes on an infinite canvas',
} as const;

/** The one address search engines should index: no query string or hash, no trailing slash */
export function canonicalUrl(path: string): string {
  return `${SITE_URL}${path.replace(/(.)\/+$/, '$1')}`;
}

// Open Graph tags are named by `property` (the protocol, and what Facebook and
// LinkedIn read); Twitter/X and the rest are named by `name`
const og = (property: string, content: string): MetaTag => ({
  property,
  content,
});
const named = (name: string, content: string): MetaTag => ({ name, content });

export interface SocialMetaInput {
  /** The route's `path` */
  path: string;
  /** `website` unless the page is an article */
  type?: 'website' | 'article';
}

/**
 * The page's own options, plus the tags every page shares. What the page set
 * itself (a title, a description, its own tags) is kept and drives the
 * title/description copies.
 */
export function withSocialMeta(
  options: PageHead,
  { path, type = 'website' }: SocialMetaInput,
): PageHead {
  const url = canonicalUrl(path);

  const meta: NonNullable<PageHead['meta']> = { ...options.meta };

  // Search engines index this URL, not the ones with query strings
  const link = {
    ...options.link,
    canonical: { rel: 'canonical' as const, href: url },
  };

  meta['og:type'] = og('og:type', type);
  meta['og:site_name'] = og('og:site_name', SITE_NAME);
  meta['og:locale'] = og('og:locale', 'en_US');
  meta['og:url'] = og('og:url', url);
  meta['og:image'] = og('og:image', SHARE_IMAGE.url);
  meta['og:image:width'] = og('og:image:width', String(SHARE_IMAGE.width));
  meta['og:image:height'] = og('og:image:height', String(SHARE_IMAGE.height));
  meta['og:image:alt'] = og('og:image:alt', SHARE_IMAGE.alt);

  meta['twitter:card'] = named('twitter:card', 'summary_large_image');
  meta['twitter:url'] = named('twitter:url', url);
  meta['twitter:image'] = named('twitter:image', SHARE_IMAGE.url);
  meta['twitter:image:alt'] = named('twitter:image:alt', SHARE_IMAGE.alt);

  if (typeof options.title === 'string') {
    meta['og:title'] = og('og:title', options.title);
    meta['twitter:title'] = named('twitter:title', options.title);
  }

  const description = options.meta?.description?.content;

  if (typeof description === 'string') {
    meta['og:description'] = og('og:description', description);
    meta['twitter:description'] = named('twitter:description', description);
  }

  return { ...options, meta, link };
}

/**
 * A block of structured data for search engines (schema.org, JSON-LD), as a
 * `script` entry of a page's head. The Content-Security-Policy ignores data blocks.
 */
export function jsonLdScript(
  id: string,
  data: Record<string, unknown>,
): NonNullable<PageHead['script']> {
  return {
    [id]: {
      type: 'application/ld+json',
      // `<` can never end the script early, whatever the text holds
      innerHTML: JSON.stringify(data).replaceAll('<', '\\u003c'),
    },
  };
}
