import { useAppStore } from 'src/stores/app';
import { useAuthStore } from 'src/stores/auth';
import { makeStoreFunc } from 'src/stores/make-store-func';
import { usePagesStore } from 'src/stores/pages';
import { useTutorialStore } from 'src/stores/tutorial';
import { useUIStore } from 'src/stores/ui';

export const appStore = makeStoreFunc(useAppStore);
export const authStore = makeStoreFunc(useAuthStore);
export const uiStore = makeStoreFunc(useUIStore);
export const pagesStore = makeStoreFunc(usePagesStore);
export const tutorialStore = makeStoreFunc(useTutorialStore);
