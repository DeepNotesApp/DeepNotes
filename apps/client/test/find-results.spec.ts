import { Schema } from 'prosemirror-model';
import { EditorState } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';

import { findResultsOf } from '../src/features/text-editor/find-results';

describe('findResultsOf', () => {
  it('finds nothing in an editor without the find plugin', () => {
    const schema = new Schema({
      nodes: { doc: { content: 'text*' }, text: {} },
    });

    expect(findResultsOf(EditorState.create({ schema }))).toEqual([]);
  });
});
