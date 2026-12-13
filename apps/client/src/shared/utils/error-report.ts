// What is told about an error that happened in someone's browser. Notes are
// private, and an error's message (or the address it happened at) can quote
// them, so neither is ever sent: only the kind of error and where in our own
// built code it went through.

export interface ErrorReport {
  /** Where it was caught, from a fixed list (see the API Worker). */
  source: ErrorSource;
  /** `TypeError`, `RangeError`... */
  name: string;
  /** `/assets/<file>.js:<line>:<column>`, innermost first. */
  frames: string[];
}

export type ErrorSource = 'window' | 'promise' | 'vue' | 'page-load' | 'sync';

export const MAX_FRAMES = 8;

// Only files of the build: an extension's frames, or a data: address, are not ours
const FRAME = /(\/assets\/[\w.-]+\.js):(\d+):(\d+)/;

/** What `fetch` throws when no answer came. */
function isNoAnswer(cause: unknown) {
  const { name } = (cause ?? {}) as { name?: unknown };

  return name === 'TypeError' || name === 'AbortError';
}

export function errorReport(
  source: ErrorSource,
  error: unknown,
): ErrorReport | undefined {
  const { name, stack, cause } = (error ?? {}) as {
    name?: unknown;
    stack?: unknown;
    cause?: unknown;
  };

  // A request that got no answer (offline, or the page was left meanwhile) is
  // no fault of the code
  if (name === 'TRPCClientError' && isNoAnswer(cause)) {
    return undefined;
  }

  const frames = (typeof stack === 'string' ? stack.split('\n') : [])
    .flatMap((line) => {
      const match = FRAME.exec(line);

      return match == null ? [] : [`${match[1]}:${match[2]}:${match[3]}`];
    })
    .slice(0, MAX_FRAMES);

  // Without a place in our code there is nothing to act on
  if (frames.length === 0) {
    return undefined;
  }

  return {
    source,
    name:
      typeof name === 'string' && /^[A-Za-z]{1,40}$/.test(name)
        ? name
        : 'Error',
    frames,
  };
}

/** A page view sends this many at most: one fault can repeat without end. */
export const MAX_REPORTS = 5;

export function createErrorReporter(send: (report: ErrorReport) => void) {
  const sent = new Set<string>();

  return (source: ErrorSource, error: unknown) => {
    const report = errorReport(source, error);

    if (report == null || sent.size >= MAX_REPORTS) {
      return;
    }

    const key = `${report.name} ${report.frames[0]}`;

    if (!sent.has(key)) {
      sent.add(key);
      send(report);
    }
  };
}

/**
 * Where the app Worker takes reports: at its root, not under the tRPC path that
 * the app server's address ends with.
 */
export function clientErrorUrl(appServerUrl: string) {
  return new URL('/client-error', appServerUrl).href;
}
