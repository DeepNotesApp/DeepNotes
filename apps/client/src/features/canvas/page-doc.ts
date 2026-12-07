import syncedStore, { getYjsDoc, Y } from '@syncedstore/core';
import { mainLogger } from 'src/shared/utils/logger';

import type { IAppCollabStore } from './collab/collab';

export function createPageStore() {
  return syncedStore({
    page: {},
    notes: {},
    arrows: {},
  }) as IAppCollabStore;
}
export function createPageDoc() {
  return getYjsDoc(createPageStore());
}

export function applyDocUpdate(
  doc: Y.Doc,
  update: Uint8Array,
  origin?: unknown,
) {
  try {
    Y.applyUpdateV2(doc, update, origin);
  } catch (error) {
    mainLogger.error(error);
  }
}

export function revertToSnapshot(doc: Y.Doc, snapshotUpdate: Uint8Array) {
  const auxDoc = createPageDoc();

  applyDocUpdate(auxDoc, snapshotUpdate);

  const currentStateVector = Y.encodeStateVector(doc);

  const snapshotStateVector = Y.encodeStateVector(auxDoc);
  const forwardUpdate = Y.encodeStateAsUpdateV2(doc, snapshotStateVector);

  const undoManager = new Y.UndoManager(
    [auxDoc.getMap('page'), auxDoc.getMap('notes'), auxDoc.getMap('arrows')],
    { trackedOrigins: new Set([null]) },
  );

  applyDocUpdate(auxDoc, forwardUpdate, null);

  undoManager.undo();

  const backwardUpdate = Y.encodeStateAsUpdateV2(auxDoc, currentStateVector);

  applyDocUpdate(doc, backwardUpdate, null);
}
