// The realtime client and the page system pull in most of the app (crypto,
// serialization...). They are created here, through dynamic imports, so a
// visitor who only reads the public pages never downloads them.
import { appRuntime } from 'src/core/app-runtime-state';
import { route } from 'src/core/helpers';
import { clientServices } from 'src/core/services';
import { browserDom } from 'src/features/canvas/dom';

export async function initAppRuntime() {
  const { RealtimeClient } = await import('src/core/realtime/client');
  const { Pages } = await import('src/features/pages/pages');
  const { PageWebsocket } = await import(
    'src/features/canvas/collab/websocket'
  );
  const { RealtimeContext } = await import('src/core/realtime/context');
  const { pageGroupIds } = await import('src/core/computed/graph');

  // Same instances however many times this runs
  appRuntime.realtime ??= new (RealtimeClient())();
  appRuntime.pages ??= new Pages({
    env: {
      services: clientServices(),
      dom: browserDom,
      tiptap: () => appRuntime.tiptap(),
      createPageWebsocket: (collab) => new (PageWebsocket())({ collab }),
      createRealtimeContext: () => new (RealtimeContext())(),
      pageGroupId: (pageId) => pageGroupIds()(pageId).get(),
      routeElemId: () =>
        ((route().value.query.note ?? route().value.query.elem) as string) ??
        '',
      isGroupPublic: (groupId) =>
        appRuntime.realtime.globalCtx.hget('group', groupId, 'is-public'),
      isMobileAltKeyDown: () => appRuntime.mobileAltKey,
    },
  });
}
