import type { RealtimeContext } from 'src/core/realtime/context';
import type { ClientServices } from 'src/core/services';
import type { PageCollab } from 'src/features/canvas/collab/collab';
import type { PageWebsocket } from 'src/features/canvas/collab/websocket';
import type { CanvasDom } from 'src/features/canvas/dom';
import type { tiptap } from 'src/features/text-editor/tiptap';

/**
 * What the page and note code needs from the app around it. `Pages` receives
 * it when it is created (see app-runtime.ts, the one place that binds it to
 * the real app), so this code never reaches for the app's global state and
 * tests can pass a small fake.
 */
export interface PageEnv {
  /** The signed-in session: realtime client, keys, user. */
  services: ClientServices;

  /** The text editor's schema and helpers (only exist in the browser). */
  tiptap(): ReturnType<typeof tiptap>;

  /** `undefined` while it is not known yet. */
  isGroupPublic(groupId: string): boolean | undefined;

  /** A realtime context for one page, released when the page is destroyed. */
  createRealtimeContext(): InstanceType<ReturnType<typeof RealtimeContext>>;

  /** The signed-in user's id. */
  userId(): string;

  /** The name of a group member as shown to others, once known. */
  groupMemberName(groupId: string, userId: string): string | undefined;

  /** Tells the user that something failed. */
  notifyError(message: string): void;

  /** Where the page is drawn (the browser's document, or a fake). */
  dom: CanvasDom;

  /**
   * Opens the on-screen keyboard ahead of a text field that is not drawn yet,
   * until the returned function is called (see `hold-keyboard.ts`).
   */
  holdKeyboard(): () => void;

  /** The connection that syncs a page's document with the server. */
  createPageWebsocket(collab: PageCollab): PageWebsocket;

  /** The id of the page's group, once known. */
  pageGroupId(pageId: string): string | undefined;

  /** The note or arrow the address asks for (`?note=` or `?elem=`), or ''. */
  routeElemId(): string;
}
