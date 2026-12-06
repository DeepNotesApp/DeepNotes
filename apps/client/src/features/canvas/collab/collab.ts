import type { Y } from '@syncedstore/core';
import { getYjsDoc } from '@syncedstore/core';
import { mainLogger } from 'src/boot/logger.client';
import type { Factories } from 'src/core/factories';
import type { PageWebsocket } from 'src/features/canvas/collab/websocket';
import type { Pages } from 'src/features/pages/pages';

import type { IArrowCollabOutput } from '../arrows/arrow';
import type { INoteCollabComplete } from '../notes/note-collab';
import type { IPageCollabOutput, Page } from '../page';
import { IPageCollab } from '../page';
import { createPageStore } from '../page-doc';
import type { PagePresence } from './presence';

export interface IAppCollabStore {
  page: IPageCollabOutput;
  notes: Record<string, INoteCollabComplete>;
  arrows: Record<string, IArrowCollabOutput>;
}

export class PageCollab {
  readonly app: Pages;

  readonly page: Page;

  readonly store: IAppCollabStore;

  readonly doc: Y.Doc;

  readonly presence: PagePresence;
  readonly websocket: PageWebsocket;

  constructor(input: { factories: Factories; page: Page }) {
    this.app = input.page.app;
    this.page = input.page;

    this.store = createPageStore();
    this.doc = getYjsDoc(this.store);

    this.presence = input.factories.PagePresence({ collab: this });
    this.websocket = input.factories.PageWebsocket({ collab: this });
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
