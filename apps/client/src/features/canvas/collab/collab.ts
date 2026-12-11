import type { Y } from '@syncedstore/core';
import { getYjsDoc } from '@syncedstore/core';
import type { PageWebsocket } from 'src/features/canvas/collab/websocket';
import type { PageEnv } from 'src/features/canvas/page-env';
import { mainLogger } from 'src/shared/utils/logger';

import type { IArrowCollabOutput } from '../arrows/arrow-collab';
import type { INoteCollabComplete } from '../notes/note-collab';
import type { Page } from '../page';
import { createPageStore } from '../page-doc';
import type { IPageCollabOutput } from '../regions/region';
import { IPageCollab } from '../regions/region';
import { PagePresence } from './presence';

export interface IAppCollabStore {
  page: IPageCollabOutput;
  notes: Record<string, INoteCollabComplete>;
  arrows: Record<string, IArrowCollabOutput>;
}

/** What syncing a page needs from the app around it. */
type CollabEnv = Pick<
  PageEnv,
  'createPageWebsocket' | 'groupMemberName' | 'isGroupPublic' | 'userId'
>;

/** What this needs from the page: its coupling, in one line. */
type PageDeps = Pick<Page, 'groupId' | 'id'>;

/** What the page's sync (presence, websocket) needs from the page. */
export type CollabPage = PageDeps;

export class PageCollab {
  readonly env: CollabEnv;

  readonly page: CollabPage;

  readonly store: IAppCollabStore;

  readonly doc: Y.Doc;

  readonly presence: PagePresence;
  readonly websocket: PageWebsocket;

  constructor(input: { page: CollabPage; env: CollabEnv }) {
    this.env = input.env;
    this.page = input.page;

    this.store = createPageStore();
    this.doc = getYjsDoc(this.store);

    this.presence = new PagePresence({ collab: this });
    this.websocket = this.env.createPageWebsocket(this);
  }

  async setup() {
    const logger = mainLogger.sub('page.collab.setup');

    this.presence.setup();

    logger.info('Presence setup finished');

    this.websocket.connect();

    await this.websocket.connectPromise;

    logger.info('connectPromise finished');

    this.websocket.enableLocalAwareness();

    logger.info('Local awareness enabled');

    await this.websocket.syncPromise;

    logger.info('syncPromise finished');

    if (this.store.page.noteIds == null) {
      // Laying out an empty page writes to the document: over a page whose own
      // content could not be read, that would overwrite it
      if (this.websocket.incomplete) {
        throw new Error('The page could not be read.');
      }

      this.reset();
    }
  }

  reset() {
    this.doc.transact(() => {
      // Object.assign because cannot directly assign root elements

      Object.assign(this.store.page, IPageCollab().parse({}));
    });
  }

  destroy() {
    this.websocket.destroy();

    this.presence.destroy();
  }
}
