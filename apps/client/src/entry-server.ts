// Renders the public pages while building (scripts/prerender.mjs). Nobody is
// logged in and there is no request: a page is the same for everyone.
import 'src/css';

import { createHead, renderSSRHead } from '@unhead/vue/server';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';

import { createDeepNotes } from './app';
import appState from './boot/app-state.universal';
import helpers from './boot/helpers.universal';
import pages from './boot/pages.universal';
import sodium from './boot/sodium.universal';
import vue from './boot/vue.universal';
import { initialStateTag } from './shared/utils/initial-state';

export interface RenderedPage {
  /** What the page puts in the <head>, its title included */
  head: string;
  /** The content of #app */
  html: string;
  /** The data block that hydrating starts from */
  state: string;
  /** The components drawn, as named in Vite's SSR manifest */
  modules: Set<string>;
}

export async function render(url: string): Promise<RenderedPage> {
  const context = { modules: new Set<string>() };

  const { app, store, router } = createDeepNotes(createSSRApp);
  const head = createHead({ disableDefaults: true });

  app.use(head);

  for (const boot of [appState, helpers, sodium, vue, pages]) {
    await boot({ app, store });
  }

  app.use(router);

  await router.push(url);
  await router.isReady();

  if (router.currentRoute.value.fullPath !== url) {
    throw new Error(
      `${url} redirects to ${router.currentRoute.value.fullPath}`,
    );
  }

  const html = await renderToString(app, context);

  const { headTags } = renderSSRHead(head);

  return {
    head: headTags,
    html,
    state: initialStateTag(store.state.value),
    modules: context.modules,
  };
}
