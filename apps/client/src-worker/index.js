// Runs only for the routes listed in `assets.run_worker_first` (wrangler.jsonc):
// the ones that are not prerendered (accounts, pages, groups, login...). They
// get the empty page of the app (shell.html) and the browser does the rest.
// Everything else is served from the static files without running this code.
export default {
  async fetch(request, env) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', {
        status: 405,
        headers: { Allow: 'GET, HEAD' },
      });
    }

    const url = new URL(request.url);
    url.pathname = '/shell';
    url.search = '';

    return await env.ASSETS.fetch(new Request(url, request));
  },
};
