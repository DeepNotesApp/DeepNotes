// The realtime client and the page system pull in most of the app (crypto,
// serialization...). They are created here, through dynamic imports, so a
// visitor who only reads the public pages never downloads them.
import { route } from 'src/core/helpers';
import { appRuntime } from 'src/core/app-runtime-state';
import { clientServices } from 'src/core/services';

export async function initAppRuntime() {
  const { RealtimeClient } = await import('src/core/realtime/client');
  const { factories } = await import('src/core/factories');
  const { RealtimeContext } = await import('src/core/realtime/context');
  const { pageGroupIds } = await import('src/core/computed/graph');

  // Same instances however many times this runs
  appRuntime.realtime ??= new (RealtimeClient())();
  appRuntime.pages ??= factories().Pages({
    env: {
      services: clientServices(),
      tiptap: () => appRuntime.tiptap(),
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
