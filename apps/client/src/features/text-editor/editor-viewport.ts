import type { InjectionKey } from 'vue';
import { inject } from 'vue';

/**
 * What an editor's node views (images, videos) need to know about the surface
 * the editor is drawn on: whether it can be edited and how much it is zoomed.
 * The editor does not know what that surface is (the page's canvas); the app
 * provides it at startup (boot/pages.universal.ts), at app level because Vue
 * mounts node views outside the component tree.
 */
export interface EditorViewport {
  readonly readOnly: boolean;
  readonly zoom: number;
}

export const EDITOR_VIEWPORT_KEY: InjectionKey<EditorViewport> =
  Symbol('editor-viewport');

export function useEditorViewport(): EditorViewport {
  const viewport = inject(EDITOR_VIEWPORT_KEY);

  if (viewport == null) {
    throw new Error('The editor viewport is not provided.');
  }

  return viewport;
}
