import { hashFNV1a } from '@stdlib/misc';
import Color from 'color';
import { cloneDeep, isEqual } from 'lodash';
import { nanoid } from 'nanoid';
import {
  adjectives,
  animals,
  uniqueNamesGenerator,
} from 'unique-names-generator';
import type { WatchStopHandle } from 'vue';
import { computed, reactive, watchEffect } from 'vue';
import * as awarenessProtocol from 'y-protocols/awareness';

import type { CollabPage, PageCollab } from './collab';
import type { PresenceState } from './presence-state';
import { localPresenceState, parsePresenceState } from './presence-state';

export interface IAwarenessChanges {
  added: number[];
  updated: number[];
  removed: number[];
}

export class PagePresence {
  readonly page: CollabPage;
  readonly collab: PageCollab;

  readonly awareness;

  /**
   * Who this client says it is. The awareness forgets it while the connection
   * is off, so the truth is kept here and put back when it is on.
   */
  private _user?: PresenceState['user'];

  /** The made-up identity shown on public pages, the same for the visit. */
  private _anonymousUser?: PresenceState['user'];

  unwatchUserName?: WatchStopHandle;

  readonly react = reactive({
    clientStates: new Map<number, PresenceState>(),

    userStates: computed(() => {
      const userStates = new Map<string, PresenceState>();

      for (const state of this.react.clientStates.values()) {
        userStates.set(state.user.id, state);
      }

      return userStates;
    }),
  });

  constructor(input: { collab: PageCollab }) {
    this.page = input.collab.page;
    this.collab = input.collab;

    this.awareness = new awarenessProtocol.Awareness(this.collab.doc);
    this.restoreLocalState();

    this.awareness.on(
      'update',
      ({ added, updated, removed }: IAwarenessChanges) => {
        for (const clientID of added.concat(updated)) {
          const state = parsePresenceState(
            cloneDeep(this.awareness.getStates().get(clientID)),
          );

          if (state != null) {
            this.react.clientStates.set(clientID, state);
          } else {
            this.react.clientStates.delete(clientID);
          }
        }

        for (const clientID of removed) {
          this.react.clientStates.delete(clientID);
        }
      },
    );
  }

  setup() {
    this.unwatchUserName = watchEffect(() => {
      const groupId = this.page.groupId;

      // Until the group is known, the user is shown as anonymous
      if (groupId == null || this.collab.env.isGroupPublic(groupId) !== false) {
        this._setUser((this._anonymousUser ??= createAnonymousUser()));
      } else {
        const userId = this.collab.env.userId();
        const groupMemberName = this.collab.env.groupMemberName(
          groupId,
          userId,
        );

        this._setUser({
          id: userId,

          name: groupMemberName ?? '?',

          color: Color(`hsl(${hashFNV1a(userId) % 360}, 100%, 35%)`).hex(),
        });
      }
    });
  }

  destroy() {
    this.unwatchUserName?.();
  }

  private _setUser(user: PresenceState['user']) {
    if (isEqual(user, this._user)) {
      return;
    }

    this._user = user;

    // While the connection is off the awareness holds no state of ours
    if (this.awareness.getLocalState() != null) {
      this.restoreLocalState();
    }
  }

  /**
   * Writes who we are into the awareness, keeping what others put there (the
   * editors' `cursor`).
   */
  restoreLocalState() {
    this.awareness.setLocalState({
      ...this.awareness.getLocalState(),
      ...(this._user == null ? {} : localPresenceState(this._user)),
    });
  }
}

function createAnonymousUser(): PresenceState['user'] {
  return {
    id: nanoid(),

    name: uniqueNamesGenerator({
      dictionaries: [adjectives, animals],
      style: 'capital',
      separator: ' ',
    }),

    color: Color(`hsl(${Math.random() * 360}, 100%, 45%)`).hex(),
  };
}
