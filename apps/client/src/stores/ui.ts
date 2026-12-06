import { negateProp } from '@stdlib/misc';
import { defineStore } from 'pinia';
import { appStorages } from 'src/core/app-storages';
import { reactive, toRefs, watch } from 'vue';

function trackProp<State>(state: State, prop: Extract<keyof State, string>) {
  watch(
    () => state[prop],
    (value) => {
      appStorages.local.setItem(prop, String(value));
    },
  );
}

// Same as the right sidebar's width, so the page looks symmetric
export const DEFAULT_LEFT_SIDEBAR_WIDTH = 300;

export const useUIStore = defineStore('ui', () => {
  const state = reactive({
    loggedIn: false,

    leftSidebarExpanded: false,
    rightSidebarExpanded: false,

    leftSidebarWidth: DEFAULT_LEFT_SIDEBAR_WIDTH,

    favoritePagesExpanded: true,
    recentPagesExpanded: true,
    selectedPagesExpanded: true,

    headerHeight: 0,

    tableContextMenu: false,
    tableContextMenuPos: { x: 0, y: 0 },

    width: 0,
    height: 0,
  });

  trackProp(state, 'leftSidebarExpanded');
  trackProp(state, 'rightSidebarExpanded');

  trackProp(state, 'leftSidebarWidth');

  trackProp(state, 'favoritePagesExpanded');
  trackProp(state, 'recentPagesExpanded');
  trackProp(state, 'selectedPagesExpanded');

  return {
    ...toRefs(state),

    toggleLeftSidebar() {
      negateProp(state, 'leftSidebarExpanded');

      if (state.leftSidebarExpanded && window.innerWidth < 1065) {
        state.rightSidebarExpanded = false;
      }
    },
    toggleRightSidebar() {
      negateProp(state, 'rightSidebarExpanded');

      if (state.rightSidebarExpanded && window.innerWidth < 1065) {
        state.leftSidebarExpanded = false;
      }
    },

    resetLeftSidebarWidth() {
      state.leftSidebarWidth = DEFAULT_LEFT_SIDEBAR_WIDTH;
    },
  };
});

export type UIStore = ReturnType<typeof useUIStore>;
