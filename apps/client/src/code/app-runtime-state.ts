import type { RealtimeClient } from 'src/code/areas/realtime/client';
import type { Pages } from 'src/code/pages/pages';

import type { tiptap } from '../boot/tiptap.client';

/**
 * The long-lived objects of the running app. They are created at startup (see
 * `app-runtime.ts` and the boot files), so a field holds nothing before that.
 * Import this where you need one; page and data code takes them as arguments
 * instead (`app.env`, `ClientServices`).
 */
export interface AppRuntime {
  realtime: InstanceType<ReturnType<typeof RealtimeClient>>;
  pages: Pages;
  tiptap: typeof tiptap;

  /** The on-screen Alt button of touch devices is held down. */
  mobileAltKey: boolean;
}

export const appRuntime = {} as AppRuntime;
