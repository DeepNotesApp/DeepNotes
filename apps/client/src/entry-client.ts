import 'src/boot/array-at-polyfill';
import 'src/css';

import { createHead } from '@unhead/vue/client';
import { createApp, createSSRApp } from 'vue';

import { createDeepNotes } from './app';
import appState from './boot/app-state.universal';
import auth from './boot/auth.client';
import errors from './boot/errors.client';
import helpers from './boot/helpers.universal';
import icons from './boot/icons.universal';
import pages from './boot/pages.universal';
import pwa from './boot/pwa.client';
import signupSource from './boot/signup-source.client';
import sodium from './boot/sodium.universal';
import theme from './boot/theme.client';
import ui from './boot/ui.client';
import vue from './boot/vue.universal';
import { readInitialState } from './shared/utils/initial-state';

async function start() {
  const root = document.getElementById('app');

  if (root == null) {
    throw new Error('The page has no #app.');
  }

  // A prerendered page already has its content; the shell and the dev server's
  // page are empty
  const rendered = root.hasChildNodes();

  const { app, store, router } = createDeepNotes(
    rendered ? createSSRApp : createApp,
  );

  store.state.value = readInitialState(document) ?? store.state.value;

  app.use(createHead());

  for (const boot of [
    errors,
    appState,
    helpers,
    sodium,
    vue,
    pages,
    icons,
    auth,
    signupSource,
    theme,
    ui,
    pwa,
  ]) {
    await boot({ app, store });
  }

  // This starts the first navigation, whose guards read what the boots set
  app.use(router);

  // The route's components are there, so what hydrates is what was rendered
  await router.isReady();

  app.mount(root);
}

void start();
