import { reportError } from 'src/shared/utils/report-error';

import { defineBoot } from '#q-app/wrappers';

export default defineBoot(({ app }) => {
  window.addEventListener('error', (event) =>
    reportError('window', event.error),
  );
  window.addEventListener('unhandledrejection', (event) =>
    reportError('promise', event.reason),
  );

  app.config.errorHandler = (error) => {
    console.error(error);
    reportError('vue', error);
  };
});
