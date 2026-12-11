import type { Y } from '@syncedstore/core';
import Collaboration from '@tiptap/extension-collaboration';
import * as tiptapModule from '@tiptap/vue-3';
import { once } from 'lodash';
import { appRuntime, provideRuntimePart } from 'src/core/app-runtime-state';
import { SafeCollaborationCursor } from 'src/features/text-editor/safe-attributes';
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProsemirrorJSON,
} from 'y-prosemirror';

import { extensions } from './extensions';

export function swapXmlFragments(frag1: Y.XmlFragment, frag2: Y.XmlFragment) {
  const json1 = yXmlFragmentToProsemirrorJSON(frag1);
  const json2 = yXmlFragmentToProsemirrorJSON(frag2);

  prosemirrorJSONToYXmlFragment(appRuntime.tiptap().schema, json2, frag1);
  prosemirrorJSONToYXmlFragment(appRuntime.tiptap().schema, json1, frag2);
}

export const tiptap = once(() => ({
  ...tiptapModule,

  extensions,
  schema: tiptapModule.getSchema(extensions()),

  Collaboration,
  CollaborationCursor: SafeCollaborationCursor,

  swapXmlFragments,
}));

provideRuntimePart('tiptap', () => tiptap);
