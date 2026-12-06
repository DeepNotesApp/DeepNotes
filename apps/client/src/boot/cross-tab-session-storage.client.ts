import { objEntries } from '@stdlib/misc';
import { appStorages } from 'src/core/app-storages';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(async () => {
  const originalSetItem = appStorages.session.setItem;
  const originalRemoveItem = appStorages.session.removeItem;
  const originalClear = appStorages.session.clear;

  window.addEventListener('storage', function (event) {
    if (event.oldValue != null) {
      return;
    }

    if (event.key === 'requestSessionStorage') {
      appStorages.local.setItem(
        'initSessionStorage',
        JSON.stringify(appStorages.session),
      );
      appStorages.local.removeItem('initSessionStorage');
    } else if (
      event.key === 'initSessionStorage' &&
      appStorages.session.length === 0
    ) {
      const data = JSON.parse(event.newValue ?? '{}');

      for (const [key, value] of objEntries(data)) {
        originalSetItem.call(appStorages.session, key, value);
      }
    } else if (event.key === 'updateSessionStorage') {
      const data = JSON.parse(event.newValue ?? '{}');

      originalSetItem.call(appStorages.session, data.key, data.value);
    } else if (event.key === 'removeSessionStorage') {
      originalRemoveItem.call(appStorages.session, event.newValue ?? '');
    } else if (event.key === 'clearSessionStorage') {
      originalClear.call(appStorages.session);
    }
  });

  if (appStorages.session.length === 0) {
    appStorages.local.setItem('requestSessionStorage', '');
    appStorages.local.removeItem('requestSessionStorage');
  }

  appStorages.session.setItem = (key, value) => {
    originalSetItem.call(appStorages.session, key, value);

    appStorages.local.setItem(
      'updateSessionStorage',
      JSON.stringify({ key, value }),
    );
    appStorages.local.removeItem('updateSessionStorage');
  };

  appStorages.session.removeItem = (key) => {
    originalRemoveItem.call(appStorages.session, key);

    appStorages.local.setItem('removeSessionStorage', key);
    appStorages.local.removeItem('removeSessionStorage');
  };

  appStorages.session.clear = () => {
    originalClear.call(appStorages.session);

    appStorages.local.setItem('clearSessionStorage', '');
    appStorages.local.removeItem('clearSessionStorage');
  };
});
