import { defineBoot } from '#q-app/wrappers';

export default defineBoot(({ store }) => {
  if (internals.localStorage.getItem('leftSidebarExpanded') != null) {
    uiStore(store).leftSidebarExpanded =
      internals.localStorage.getItem('leftSidebarExpanded') === 'true';
  } else {
    uiStore(store).leftSidebarExpanded = window.innerWidth > 1000;
  }

  if (internals.localStorage.getItem('rightSidebarExpanded') != null) {
    uiStore(store).rightSidebarExpanded =
      internals.localStorage.getItem('rightSidebarExpanded') === 'true';
  } else {
    uiStore(store).rightSidebarExpanded = window.innerWidth > 1000;
  }

  if (internals.localStorage.getItem('leftSidebarWidth') != null) {
    uiStore(store).leftSidebarWidth = parseInt(
      internals.localStorage.getItem('leftSidebarWidth') as string,
    );
  }

  // Collapsed only when the user collapsed them
  for (const section of [
    'favoritePagesExpanded',
    'recentPagesExpanded',
    'selectedPagesExpanded',
  ] as const) {
    uiStore(store)[section] =
      internals.localStorage.getItem(section) !== 'false';
  }
});
