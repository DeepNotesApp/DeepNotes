import type { RealtimeClient } from 'src/core/realtime/client';
import type { Pages } from 'src/features/pages/pages';
import type { tiptap } from 'src/features/text-editor/tiptap';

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
}

export const appRuntime = {} as AppRuntime;
