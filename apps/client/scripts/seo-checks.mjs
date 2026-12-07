// What every prerendered public page must carry in its HTML for search engines
// and link previews, checked by scripts/prerender.mjs on each page it writes
// (and by test/seo-checks.spec.ts, so the checks themselves are tested).
//
// Plain JavaScript on purpose: it runs in the build, without the app's code.

const ATTRIBUTE = /([a-zA-Z:-]+)\s*=\s*(?:"([^"]*)"|([^\s">]+))/g;

function decode(text) {
  return text
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

function attributesOf(tag) {
  const attributes = {};

  for (const match of tag.matchAll(ATTRIBUTE)) {
    attributes[match[1].toLowerCase()] = decode(match[2] ?? match[3] ?? '');
  }

  return attributes;
}

/** Every <meta> and <link> of the page's head, as attribute objects */
export function headTags(html) {
  const head = html.split('</head>')[0] ?? html;

  return {
    meta: [...head.matchAll(/<meta\s[^>]*>/g)].map((m) => attributesOf(m[0])),
    link: [...head.matchAll(/<link\s[^>]*>/g)].map((m) => attributesOf(m[0])),
    title: decode(/<title>([^<]*)<\/title>/.exec(head)?.[1] ?? ''),
    jsonLd: [
      ...head.matchAll(
        /<script[^>]*type="?application\/ld\+json"?[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ].map((m) => m[1]),
  };
}

const OG = ['og:type', 'og:site_name', 'og:url', 'og:title', 'og:description'];
const OG_IMAGE = ['og:image', 'og:image:width', 'og:image:height', 'og:image:alt'];
const TWITTER = [
  'twitter:card',
  'twitter:title',
  'twitter:description',
  'twitter:image',
];

/**
 * @param {string} path the page's URL path ("/" or "/pricing")
 * @param {string} html the rendered page
 * @param {string} site the origin the canonical links must use
 * @returns {{ problems: string[], warnings: string[] }}
 */
export function checkSeo(path, html, site) {
  const problems = [];
  const warnings = [];
  const { meta, link, title, jsonLd } = headTags(html);

  const byProperty = (key) =>
    meta.find((tag) => tag.property === key)?.content;
  const byName = (key) => meta.find((tag) => tag.name === key)?.content;

  // Title and description: what a result shows
  if (title === '') problems.push('no <title>');
  else if (title.length > 70) {
    problems.push(`<title> is ${title.length} characters (max 70)`);
  }

  const description = byName('description');
  if (description == null || description === '') {
    problems.push('no meta description');
  } else if (description.length < 50 || description.length > 175) {
    problems.push(
      `meta description is ${description.length} characters (50 to 175)`,
    );
  }

  // One address per page
  const expected = `${site}${path === '/' ? '/' : path}`;
  const canonical = link.find((tag) => tag.rel === 'canonical')?.href;

  if (canonical == null) problems.push('no canonical link');
  else if (canonical !== expected) {
    problems.push(`canonical is ${canonical}, expected ${expected}`);
  }
  if (link.filter((tag) => tag.rel === 'canonical').length > 1) {
    problems.push('more than one canonical link');
  }

  // Open Graph is named by `property`, Twitter by `name`: a swapped one is
  // silently ignored by the scrapers that follow the specification
  for (const tag of meta) {
    if (tag.name?.startsWith('og:')) {
      problems.push(`${tag.name} is named by "name", Open Graph uses "property"`);
    }
  }
  for (const key of [...OG, ...OG_IMAGE]) {
    if (byProperty(key) == null) problems.push(`no ${key}`);
  }
  for (const key of TWITTER) {
    if (byName(key) == null) problems.push(`no ${key}`);
  }
  if (byProperty('og:url') !== expected) {
    problems.push(`og:url is not ${expected}`);
  }
  if (byProperty('og:title') !== title) {
    problems.push('og:title differs from <title>');
  }
  if (byProperty('og:description') !== description) {
    problems.push('og:description differs from the meta description');
  }
  for (const key of ['og:image', 'twitter:image']) {
    const value = byProperty(key) ?? byName(key);
    if (value != null && !value.startsWith(`${site}/`)) {
      problems.push(`${key} is not an absolute URL on ${site}`);
    }
  }

  // Structured data must be valid JSON that names its vocabulary
  for (const block of jsonLd) {
    try {
      const data = JSON.parse(block);

      if (data['@context'] !== 'https://schema.org' || data['@type'] == null) {
        problems.push('a JSON-LD block has no @context/@type');
      }
    } catch {
      problems.push('a JSON-LD block is not valid JSON');
    }
  }

  // A picture without alt text is invisible to search engines and screen
  // readers (a decorative one says so with alt="", which is allowed)
  const bodyImages = [...html.split('</head>').slice(1).join('').matchAll(/<img\s[^>]*>/g)];
  const withoutAlt = bodyImages.filter((m) => !/\salt\s*=/.test(m[0])).length;
  if (withoutAlt > 0) problems.push(`${withoutAlt} <img> without an alt attribute`);

  // Headings: a page needs an h1 saying what it is about. More than one is
  // allowed by HTML and by Google (the whitepaper's sections are h1s), so it
  // is only worth a look.
  const h1s = [...html.matchAll(/<h1[\s>]/g)].length;
  if (h1s === 0) warnings.push('no <h1>');

  return { problems, warnings };
}
