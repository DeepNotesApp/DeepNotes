import type { Pinia } from 'pinia';
import {
  loadAppModules,
  loadStripeNear,
  needsAppModules,
} from 'src/boot/app-modules';
import { getRedirectDest } from 'src/core/routing';
import { authStore } from 'src/core/stores';
import { router } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';
import {
  createMemoryHistory,
  createRouter,
  createWebHistory,
} from 'vue-router';

import routes from './routes';

const moduleLogger = mainLogger.sub('router/index.ts');

export function createAppRouter(store: Pinia) {
  const Router = router(
    createRouter({
      scrollBehavior: (to) =>
        to.hash ? { el: to.hash, behavior: 'smooth' } : { left: 0, top: 0 },
      routes,
      history: process.env.SERVER ? createMemoryHistory() : createWebHistory(),
    }),
  );

  const auth = authStore(store);

  Router.beforeEach(async (to, from) => {
    moduleLogger.info(
      'beforeEach (from: %s, to: %s)',
      from.fullPath,
      to.fullPath,
    );

    // The editor stack is not part of the first load of the public pages

    if (process.env.CLIENT) {
      loadStripeNear(to.path);

      if (needsAppModules(to.path, auth.loggedIn)) {
        await loadAppModules();
      }
    }

    const redirectDest = await getRedirectDest({ route: to, auth });

    if (redirectDest != null) {
      moduleLogger.info(
        'beforeEach redirect: %s',
        JSON.stringify(redirectDest),
      );

      return redirectDest;
    }
  });

  return Router;
}
