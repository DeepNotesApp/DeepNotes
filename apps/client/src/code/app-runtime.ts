// The realtime client and the page system pull in most of the app (crypto,
// serialization...). They are created here, through dynamic imports, so a
// visitor who only reads the public pages never downloads them.
export async function initAppRuntime() {
  const { RealtimeClient } = await import('src/code/areas/realtime/client');
  const { factories } = await import('src/code/factories');

  // Same instances however many times this runs
  internals.realtime ??= new (RealtimeClient())();
  internals.pages ??= factories().Pages({
    env: {
      tiptap: () => internals.tiptap(),
      isGroupPublic: (groupId) =>
        internals.realtime.globalCtx.hget('group', groupId, 'is-public'),
      isMobileAltKeyDown: () => internals.mobileAltKey,
    },
  });
}
