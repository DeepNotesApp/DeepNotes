import { cipherContext } from '@deeplib/misc';
import { isNanoID } from '@stdlib/misc';
import { unpack } from 'msgpackr';
import { pagesStore } from 'src/core/stores';
import { authStore } from 'src/core/stores';
import { trpcClient } from 'src/core/trpc';
import { scrollIntoView } from 'src/features/canvas/camera/scroll-into-view';
import { bumpPage } from 'src/features/pages/api/bump';
import { router } from 'src/shared/utils/helpers';
import { mainLogger } from 'src/shared/utils/logger';
import { multiModePath } from 'src/shared/utils/misc';
import type { ComputedRef, ShallowRef, UnwrapNestedRefs } from 'vue';
import { computed, nextTick, reactive, shallowRef } from 'vue';

import { Page } from '../canvas/page';
import type { PageEnv } from '../canvas/page-env';
import type {
  ISerialArrowInput,
  ISerialObjectInput,
} from '../canvas/serial-format';
import {
  INITIAL_DEFAULT_ARROW,
  INITIAL_DEFAULT_NOTE,
} from '../canvas/serial-format';
import { OptimisticIds } from './optimistic-ids';
import { PageCache } from './page-cache';
import { PagePath } from './page-path';

export interface IAppReact {
  page: ShallowRef<Page | undefined>;
  pageId: ComputedRef<string | undefined>;
  pageIndex: ComputedRef<number>;

  loaded?: boolean;
}

export class Pages {
  readonly pageCache: PageCache;

  readonly react: UnwrapNestedRefs<IAppReact>;

  /** The page on screen. */
  /** The page on screen; none until the first one is set up. */
  get page(): Page | undefined {
    return this.react.page;
  }

  /** The note and the arrow the user makes new ones from. */
  defaultNote: ISerialObjectInput = INITIAL_DEFAULT_NOTE;
  defaultArrow: ISerialArrowInput = INITIAL_DEFAULT_ARROW;

  parentPageId?: string;

  /** The pages the user opened lately, newest first. */
  readonly recents: OptimisticIds;
  readonly favorites: OptimisticIds;

  /** The breadcrumb. */
  readonly path: PagePath;

  readonly env: PageEnv;

  constructor(input: { env: PageEnv }) {
    this.env = input.env;

    this.pageCache = new PageCache({ app: this });

    const userList = (field: 'recent-page-ids' | 'favorite-page-ids') =>
      this.env.services.realtime.globalCtx.hget(
        'user',
        this.env.services.userId,
        field,
      );

    this.recents = new OptimisticIds({
      server: () => userList('recent-page-ids'),
    });
    this.favorites = new OptimisticIds({
      server: () => userList('favorite-page-ids'),
    });

    this.path = new PagePath({
      source: {
        loggedIn: () => authStore().loggedIn,
        load: (initialPageId) =>
          trpcClient.users.pages.getCurrentPath.query({ initialPageId }),
        rootPageId: async () => {
          const groupId = this.env.services.personalGroupId;

          return groupId == null
            ? undefined
            : await this.env.services.realtime.hget(
                'group',
                groupId,
                'main-page-id',
              );
        },
        onError: (error) => mainLogger.error(error),
      },
    });

    this.react = reactive({
      page: shallowRef<Page>(),
      pageId: computed(() => this.react.page?.id),
      pageIndex: computed(() => this.path.indexOf(this.react.pageId)),
    });
  }

  async loadUserData() {
    if (!authStore().loggedIn) {
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the library or the caller decides the type
    const promises: PromiseLike<any>[] = [];

    promises.push(
      (async () => {
        pagesStore().notifications =
          await trpcClient.users.pages.notifications.load.query();
      })(),
    );

    promises.push(
      (async () => {
        const [encryptedDefaultNote, encryptedDefaultArrow, isNewUser] =
          await this.env.services.realtime.hmget(
            'user',
            this.env.services.userId,
            ['encrypted-default-note', 'encrypted-default-arrow', 'new'],
          );

        this.defaultNote = unpack(
          this.env.services.symmetricKeyring.decrypt(encryptedDefaultNote, {
            padding: true,
            associatedData: cipherContext('UserDefaultNote', {
              userId: this.env.services.userId,
            }),
          }),
        );
        this.defaultArrow = unpack(
          this.env.services.symmetricKeyring.decrypt(encryptedDefaultArrow, {
            padding: true,
            associatedData: cipherContext('UserDefaultArrow', {
              userId: this.env.services.userId,
            }),
          }),
        );

        if (isNewUser) {
          this.env.services.realtime.hset(
            'user',
            this.env.services.userId,
            'new',
            false,
          );
        }
      })(),
    );

    await Promise.all(promises);
  }

  async setupPage(pageId: string) {
    this.react.page?.deactivate();

    let page;

    const cached = this.pageCache.get(pageId);

    if (cached != null) {
      page = cached;
    } else {
      page = new Page({ host: this, id: pageId });

      this.pageCache.add(page);
    }

    this.react.page = page;

    pagesStore().loading = false;

    const parentPageId = this.parentPageId;
    this.parentPageId = undefined;

    // Activate page

    page.activate(parentPageId);

    // Update current path

    await this.path.enter(pageId, parentPageId);

    await nextTick();

    document
      .querySelector(`.current-path[data-page-id="${pageId}"]`)
      ?.scrollIntoView();
  }

  /** Moves a page to the front of the recent pages and tells the server. */
  async bump(pageId: string, parentPageId?: string) {
    // Bump on page cache

    this.pageCache.bump(pageId);

    // Bump on recent pages

    this.recents.bump(pageId);

    // Bump on server

    if (authStore().loggedIn) {
      await bumpPage({ pageId, parentPageId });
    }
  }

  async goToPage(
    pageId: string,
    params?: { fromParent?: boolean; openInNewTab?: boolean; elemId?: string },
  ) {
    mainLogger.sub('Pages.goToPage').info('pageId: %s', pageId);

    // Open in a new tab

    if (params?.openInNewTab) {
      window.open(
        multiModePath(
          `/pages/${pageId}${params?.elemId ? `?elem=${params?.elemId}` : ''}`,
        ),
        '_blank',
      );
      return;
    }

    if (params?.fromParent && this.react.pageId !== pageId) {
      this.parentPageId = this.react.pageId;
    }

    this.react.page?.editing.stop();

    await router().push({
      name: 'page',
      params: { pageId },
      query: { elem: params?.elemId },
    });

    const cachedPage = this.pageCache.get(pageId);
    const elemId = params?.elemId;

    if (
      cachedPage != null &&
      cachedPage.status === 'success' &&
      !cachedPage.loading &&
      elemId != null &&
      isNanoID(elemId)
    ) {
      const elem =
        cachedPage.notes.fromId(elemId) ?? cachedPage.arrows.fromId(elemId);

      if (elem != null) {
        cachedPage.selection.set(elem);

        const elemElem =
          elem.type === 'note'
            ? elem.getElem('note-frame')
            : elem.getHitboxElem();

        if (elemElem != null) {
          scrollIntoView(cachedPage, elemElem, { centerCamera: true });
        }
      }
    }
  }
  async goToGroup(
    groupId: string,
    params?: { fromParent?: boolean; openInNewTab?: boolean },
  ) {
    mainLogger.sub('Pages.goToGroup').info('groupId: %s', groupId);

    if (params?.openInNewTab) {
      window.open(multiModePath(`/groups/${groupId}`), '_blank');
    } else {
      if (params?.fromParent) {
        this.parentPageId = this.react.pageId;
      }

      await router().push({ name: 'group', params: { groupId } });
    }
  }

  async goBackward() {
    const pageId = this.path.before(this.react.pageId);

    if (pageId != null) {
      await this.goToPage(pageId);
    }
  }

  async goForward() {
    const pageId = this.path.after(this.react.pageId);

    if (pageId != null) {
      await this.goToPage(pageId);
    }
  }

  destroy() {
    this.recents.destroy();
    this.favorites.destroy();

    for (const page of this.pageCache.react.cache) {
      page.destroy();
    }
  }
}
