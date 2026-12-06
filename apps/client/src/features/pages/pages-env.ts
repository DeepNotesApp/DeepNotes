import type { tiptap } from 'src/boot/tiptap.client';
import type { ClientServices } from 'src/core/services';

/**
 * What the page and note code needs from the app around it. `Pages` receives
 * it when it is created (see app-runtime.ts, the one place that binds it to
 * the real app), so this code never reaches for the app's global state and
 * tests can pass a small fake.
 */
export interface PagesEnv {
  /** The signed-in session: realtime client, keys, user. */
  services: ClientServices;

  /** The text editor's schema and helpers (only exist in the browser). */
  tiptap(): ReturnType<typeof tiptap>;

  /** `undefined` while it is not known yet. */
  isGroupPublic(groupId: string): boolean | undefined;

  /** The on-screen Alt button of touch devices is held down. */
  isMobileAltKeyDown(): boolean;
}
