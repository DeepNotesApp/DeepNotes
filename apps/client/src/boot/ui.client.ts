import { appStorages } from 'src/code/app-storages';
import { uiStore } from 'src/code/stores';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(({ store }) => {
  if (appStorages.local.getItem('leftSidebarExpanded') != null) {
    uiStore(store).leftSidebarExpanded =
      appStorages.local.getItem('leftSidebarExpanded') === 'true';
  } else {
    uiStore(store).leftSidebarExpanded = window.innerWidth > 1000;
  }

  if (appStorages.local.getItem('rightSidebarExpanded') != null) {
    uiStore(store).rightSidebarExpanded =
      appStorages.local.getItem('rightSidebarExpanded') === 'true';
  } else {
    uiStore(store).rightSidebarExpanded = window.innerWidth > 1000;
  }

  if (appStorages.local.getItem('leftSidebarWidth') != null) {
    uiStore(store).leftSidebarWidth = parseInt(
      appStorages.local.getItem('leftSidebarWidth') as string,
    );
  }

  // Collapsed only when the user collapsed them
  for (const section of [
    'favoritePagesExpanded',
    'recentPagesExpanded',
    'selectedPagesExpanded',
  ] as const) {
    uiStore(store)[section] = appStorages.local.getItem(section) !== 'false';
  }
});
