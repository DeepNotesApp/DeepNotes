import type { Range } from '@tiptap/core';
import type { EditorState } from 'prosemirror-state';
import { PluginKey } from 'prosemirror-state';
import type { DecorationSet } from 'prosemirror-view';

/** What the find and replace plugin keeps in the editor's state. */
export interface FindAndReplaceState {
  findTerm: string;
  lastFindTerm: string;
  results: Range[];

  decorationSet: DecorationSet;
}

export const findAndReplacePluginKey = new PluginKey<FindAndReplaceState>(
  'findAndReplace',
);

/** What the editor found for the term: nothing, if it has no such plugin. */
export function findResultsOf(state: EditorState): Range[] {
  return findAndReplacePluginKey.getState(state)?.results ?? [];
}
