// The realtime client and the page system pull in most of the app (crypto,
// serialization...). They are created here, through dynamic imports, so a
// visitor who only reads the public pages never downloads them.
import { appRuntime, provideRuntimePart } from 'src/core/app-runtime-state';
import { clientServices } from 'src/core/services';
import { authStore, pagesStore } from 'src/core/stores';
import { userSession } from 'src/core/user-session';
import { isSessionReady } from 'src/features/auth/session-ready';
import { browserPendingEdits } from 'src/features/canvas/collab/pending-edits';
import { browserDom } from 'src/features/canvas/dom';
import { $quasar, route } from 'src/shared/utils/helpers';

/** What every socket waits for before it connects. */
export function sessionReady() {
  return isSessionReady({
    loggedIn: () => authStore().loggedIn,
    refresh: async () =>
      (await import('src/features/auth/refresh')).tryRefreshTokens(),
    accessTokenValid: async () =>
      (await import('src/features/auth/tokens')).isClientTokenValid('access'),
  });
}

export async function initAppRuntime() {
  const { RealtimeClient } = await import('src/core/realtime/client');
  const { receiveNotification } = await import(
    'src/features/notifications/receive'
  );
  const { Pages } = await import('src/features/pages/pages');
  const { PageWebsocket } = await import(
    'src/features/canvas/collab/websocket'
  );
  const { RealtimeContext } = await import('src/core/realtime/context');
  const { groupMemberNames, pageGroupIds } = await import(
    'src/core/computed/graph'
  );

  provideRuntimePart(
    'realtime',
    () =>
      new (RealtimeClient())(
        (notification) =>
          receiveNotification(notification, {
            decryptKey: (sealed) => userSession.keyPair.decrypt(sealed),
            addToList: (item) => pagesStore().notifications.items.unshift(item),
            addGroupUser: (groupId, userId) =>
              pagesStore().groups[groupId]?.userIds.add(userId),
            pages: () => appRuntime.pages,
            show: (info) => $quasar().notify(info),
          }),
        sessionReady,
        async () => {
          try {
            // Imported when needed: the client reads its address as it loads
            const { trpcClient } = await import('src/core/trpc');

            pagesStore().notifications =
              await trpcClient.users.pages.notifications.load.query();
          } catch (error) {
            // The list stays as it was until it is next loaded
            console.error(error);
          }
        },
        () =>
          $quasar().notify({
            message:
              'A change could not be saved. You may no longer have access.',
            type: 'negative',
          }),
      ),
  );

  const createPages = () =>
    new Pages({
      env: {
        services: clientServices(),
        dom: browserDom,
        userId: () => authStore().userId,
        groupMemberName: (groupId, userId) => {
          const name = groupMemberNames()(`${groupId}:${userId}`).get();

          return name.status === 'success' ? name.text : undefined;
        },
        notifyError: (message) =>
          $quasar().notify({ message, type: 'negative' }),
        tiptap: () => appRuntime.tiptap(),
        createPageWebsocket: (collab) =>
          new (PageWebsocket())({
            collab,
            pendingEdits: browserPendingEdits(),
            userId: authStore().userId,
            beforeConnect: sessionReady,
            notifyError: (message) =>
              $quasar().notify({ message, type: 'negative' }),
          }),
        createRealtimeContext: () => new (RealtimeContext())(),
        pageGroupId: (pageId) => pageGroupIds()(pageId).get(),
        routeElemId: () =>
          ((route().value.query.note ?? route().value.query.elem) as string) ??
          '',
        isGroupPublic: (groupId) =>
          appRuntime.realtime.globalCtx.hget('group', groupId, 'is-public'),
      },
    });

  provideRuntimePart('createPages', () => createPages);
}
