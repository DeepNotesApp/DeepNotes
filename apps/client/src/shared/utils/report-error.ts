import { clientErrorUrl, createErrorReporter } from './error-report';

/**
 * Tells the API Worker's log of an error (see `error-report.ts` for what is
 * sent). Does nothing in development.
 */
export const reportError = createErrorReporter((report) => {
  if (!process.env.PROD || !process.env.APP_SERVER_URL) {
    return;
  }

  // A plain string: sent without a preflight, and outlives the page
  navigator.sendBeacon(
    clientErrorUrl(process.env.APP_SERVER_URL),
    JSON.stringify(report),
  );
});
