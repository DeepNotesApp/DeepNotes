const MAX_BODY_BYTES = 2048;

const SOURCES = ['window', 'promise', 'vue', 'page-load', 'sync'];
const NAME = /^[A-Za-z]{1,40}$/;
const FRAME = /^\/assets\/[\w.-]{1,100}\.js:\d{1,7}:\d{1,7}$/;
const MAX_FRAMES = 8;

/**
 * Only what the client is meant to send (its `error-report.ts`). Anything else
 * is refused, so that nothing a user wrote can get into the log.
 */
function parseReport(text: string) {
  let value: unknown;

  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }

  const { source, name, frames, ...rest } = (value ?? {}) as Record<
    string,
    unknown
  >;

  return typeof source === 'string' &&
    SOURCES.includes(source) &&
    typeof name === 'string' &&
    NAME.test(name) &&
    Array.isArray(frames) &&
    frames.length > 0 &&
    frames.length <= MAX_FRAMES &&
    frames.every((frame) => typeof frame === 'string' && FRAME.test(frame)) &&
    Object.keys(rest).length === 0
    ? { source, name, frames: frames as string[] }
    : undefined;
}

/**
 * Browsers POST here where the app failed. The reports go to the Worker's log,
 * where the dashboard can search them, and nowhere else.
 */
export async function handleClientError(request: Request) {
  const declared = request.headers.get('content-length');
  const length = declared == null ? NaN : Number(declared);

  // Anyone can post here: never read a body that is not a small report
  if (!Number.isFinite(length) || length > MAX_BODY_BYTES) {
    return new Response(null, { status: 413 });
  }

  const report = parseReport(await request.text());

  if (report == null) {
    return new Response(null, { status: 400 });
  }

  const { source, name, frames } = report;

  console.error(`Client error (${source}): ${name} ${frames.join(' ')}`);

  return new Response(null, { status: 204 });
}
