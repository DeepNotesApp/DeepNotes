import { Cookies } from 'quasar';
import {
  loadAppModules,
  loadStripeNear,
  needsAppModules,
} from 'src/boot/app-modules';
import { getRedirectDest } from 'src/core/routing';
import { authStore } from 'src/core/stores';
import { router } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';
import type { RouteLocationRaw } from 'vue-router';
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router';

import { defineRouter } from '#q-app/wrappers';

import routes from './routes';

const moduleLogger = mainLogger.sub('router/index.ts');

moduleLogger.info('Running module');

/*
 * If not building with SSR mode, you can
 * directly export the Router instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Router instance.
 */

export default defineRouter(async function ({ store, ssrContext }) {
  const createHistory = process.env.SERVER
    ? createMemoryHistory
    : process.env.VUE_ROUTER_MODE === 'history'
    ? createWebHistory
    : createWebHashHistory;

  const Router = router(
    createRouter({
      scrollBehavior: (to) =>
        to.hash ? { el: to.hash, behavior: 'smooth' } : { left: 0, top: 0 },
      routes,

      // Leave this as is and make changes in quasar.conf.js instead!
      // quasar.conf.js -> build -> vueRouterMode
      // quasar.conf.js -> build -> publicPath
      history: createHistory(process.env.VUE_ROUTER_BASE),
    }),
  );

  const auth = authStore(store);

  const cookies = process.env.SERVER ? Cookies.parseSSR(ssrContext) : Cookies;

  Router.beforeEach(async (to, from, next) => {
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

    // Compute redirect

    let redirectDest: RouteLocationRaw | undefined = undefined;

    if (process.env.CLIENT && auth.redirect) {
      redirectDest = JSON.parse(auth.redirect);

      auth.redirect = '';
    } else {
      redirectDest = await getRedirectDest({
        route: to,
        auth,
        cookies,
      });
    }

    if (redirectDest != null) {
      // Redirect

      const redirectJSON = JSON.stringify(redirectDest);

      if (process.env.SERVER) {
        auth.redirect = redirectJSON;
      }

      moduleLogger.info('beforeEach redirect: %s', redirectJSON);

      next(redirectDest);
    } else {
      next();
    }
  });

  return Router;
});
