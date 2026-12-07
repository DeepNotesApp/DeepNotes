import type { RealtimeClient } from 'src/core/realtime/client';
import type { Pages } from 'src/features/pages/pages';
import type { tiptap } from 'src/features/text-editor/tiptap';
import type { EffectScope } from 'vue';
import { effectScope } from 'vue';

/** What the app creates once, at startup (see `app-runtime.ts`). */
export interface AppRuntimeParts {
  realtime: InstanceType<ReturnType<typeof RealtimeClient>>;
  tiptap: typeof tiptap;
  createPages: () => Pages;
}

const parts: Partial<AppRuntimeParts> = {};

let openPages: { pages: Pages; scope: EffectScope } | undefined;

function started<K extends keyof AppRuntimeParts>(name: K): AppRuntimeParts[K] {
  const part: AppRuntimeParts[K] | undefined = parts[name];

  if (part == null) {
    throw new Error(`The app has not started its ${name} yet.`);
  }

  return part;
}

/** Keeps the first one: starting again does not replace what is in use. */
export function provideRuntimePart<K extends keyof AppRuntimeParts>(
  name: K,
  create: () => AppRuntimeParts[K],
) {
  parts[name] ??= create();
}

function createPagesInItsOwnScope() {
  // Detached: whoever asks first must not own the page system's reactivity
  const scope = effectScope(true);
  const pages = scope.run(started('createPages'));

  if (pages == null) {
    throw new Error('The page system could not be created.');
  }

  return { pages, scope };
}

/**
 * The long-lived objects of the running app. Reading one before the app has
 * started it is a mistake, and says so. Import this where you need one; page
 * and data code takes them as arguments instead (`app.env`, `ClientServices`).
 */
export const appRuntime = {
  get realtime() {
    return started('realtime');
  },

  get tiptap() {
    return started('tiptap');
  },

  /** The page system in use, or a new one if the last was closed. */
  get pages(): Pages {
    return (openPages ??= createPagesInItsOwnScope()).pages;
  },
};

export function closePages() {
  openPages?.pages.destroy();
  openPages?.scope.stop();
  openPages = undefined;
}
