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

  uiStore(store).currentPathExpanded =
    internals.localStorage.getItem('currentPathExpanded') !== 'false';
  uiStore(store).recentPagesExpanded =
    internals.localStorage.getItem('recentPagesExpanded') !== 'false';
  uiStore(store).favoritePagesExpanded =
    internals.localStorage.getItem('favoritePagesExpanded') === 'true';
  uiStore(store).selectedPagesExpanded =
    internals.localStorage.getItem('selectedPagesExpanded') === 'true';

  uiStore(store).currentPathWeight =
    parseFloat(internals.localStorage.getItem('currentPathWeight')!) || 1;
  uiStore(store).recentPagesWeight =
    parseFloat(internals.localStorage.getItem('recentPagesWeight')!) || 1;
  uiStore(store).favoritePagesWeight =
    parseFloat(internals.localStorage.getItem('favoritePagesWeight')!) || 1;
  uiStore(store).selectedPagesWeight =
    parseFloat(internals.localStorage.getItem('selectedPagesWeight')!) || 1;
});
