import { mainLogger } from 'src/shared/utils/logger';
import type { AuthStore } from 'src/stores/auth';
import type { RouteLocationNormalized, Router } from 'vue-router';

import { trpcClient } from './trpc';

const moduleLogger = mainLogger.sub('core/routing.ts');

export async function redirectIfNecessary(input: {
  router: Router;
  route: RouteLocationNormalized;
  auth: AuthStore;
}) {
  const redirectDest = await getRedirectDest({
    route: input.route,
    auth: input.auth,
  });

  if (redirectDest != null) {
    moduleLogger.info(
      'redirectIfNecessary redirect: %s',
      JSON.stringify(redirectDest),
    );

    await input.router.replace(redirectDest);
  }
}

export async function getRedirectDest(input: {
  route: RouteLocationNormalized;
  auth: AuthStore;
}) {
  // Page requires auth

  if (
    !input.auth.loggedIn &&
    input.route.matched.some((record) => record.meta.requiresAuth)
  ) {
    return { name: 'login', query: { redirect: input.route.fullPath } };
  }

  // Page requires guest

  if (
    input.auth.loggedIn &&
    input.route.matched.some((record) => record.meta.requiresGuest)
  ) {
    return { name: 'home' };
  }

  // Starting page redirection

  if (input.auth.loggedIn && input.route.name === 'pages') {
    try {
      const startingPageId =
        await trpcClient.users.pages.getStartingPageId.query();

      return { name: 'page', params: { pageId: startingPageId } };
    } catch (error) {
      moduleLogger.error('getRedirectDest error: %o', error);

      return { name: 'home' };
    }
  }

  // Group main page redirection

  if (input.route.name === 'group') {
    const mainPageId = await trpcClient.groups.getMainPageId.query({
      groupId: input.route.params.groupId as string,
    });

    if (mainPageId != null) {
      return { name: 'page', params: { pageId: mainPageId } };
    }
  }
}
