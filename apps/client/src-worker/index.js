// Runs only for the routes listed in `assets.run_worker_first` (wrangler.jsonc):
// the ones that are not prerendered (accounts, pages, groups, login...). They
// get the empty page of the app (shell.html) and the browser does the rest.
// Everything else is served from the static files without running this code.

// The shell routes worth finding in a search: the others (a code in the URL, a
// confirmation, the user's own pages) mean nothing to a stranger. robots.txt
// cannot say this: a crawler that may not fetch a URL never sees its noindex,
// and the URL may still be listed from links, so it is a header here instead.
const INDEXABLE = new Set(['/login', '/register']);

export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', {
        status: 405,
        headers: { Allow: 'GET, HEAD' },
      });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/(.)\/+$/, '$1');

    url.pathname = '/shell';
    url.search = '';

    const response = await env.ASSETS.fetch(new Request(url, request));

    if (INDEXABLE.has(path)) {
      return response;
    }

    // A response from `fetch` is immutable: copy it to add the header
    const result = new Response(response.body, response);

    result.headers.set('X-Robots-Tag', 'noindex');

    return result;
  },
};
