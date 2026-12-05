const MAX_BODY_BYTES = 8 * 1024;
const MAX_LOGGED_CHARS = 2000;

/** One report in this many is logged: a busy page can send many per visit */
export const LOG_ONE_IN = 5;

/**
 * Browsers POST here what the site's Content-Security-Policy would block (the
 * policy's `report-uri`). The reports go to the Worker's log, where the
 * dashboard can search them, and nowhere else.
 */
export async function handleCspReport(
  request: Request,
  random: () => number = Math.random,
) {
  const declared = request.headers.get('content-length');
  const length = declared == null ? NaN : Number(declared);

  // Anyone can post here: never read a body that is not a small report. (A body
  // without a declared length could be any size.)
  if (!Number.isFinite(length) || length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }

  if (random() < 1 / LOG_ONE_IN) {
    const body = (await request.text()).slice(0, MAX_LOGGED_CHARS);

    // One line, so that it stays one log entry
    console.warn('CSP report:', body.replace(/\s+/g, ' '));
  }

  return new Response(null, { status: 204 });
}
