import {
  addInterval,
  addTimestamp,
  capitalizeField,
  colorizeField,
  ConsoleOutput,
  LEVEL_SYMBOL,
  levels,
  Logger,
  type LogInfo,
  type LogLevel,
  markSlot,
  writeTo,
} from 'unilogr';

/**
 * A deployed server keeps its logs, so it only writes what needs attention.
 * Development, the tests and the browser (its console is the user's own) show
 * everything from `info` up.
 */
export function minimumLogLevel(): LogLevel {
  // Through `globalThis`: this package knows no Node types, and a browser has
  // no `process`
  const env = (
    globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env;
  const deployedServer =
    env != null && !env.CLIENT && !env.DEV && env.NODE_ENV !== 'test';

  return deployedServer ? 'warn' : 'info';
}

export const mainLogger = new Logger([
  // Not the library's `discardLessSevereThan`: it keeps the first level it is
  // told, and a Worker's settings are only there once it serves
  markSlot('filters', [
    (info: LogInfo) =>
      levels[info[LEVEL_SYMBOL]] > levels[minimumLogLevel()]
        ? false
        : undefined,
  ]),

  capitalizeField('level'),
  colorizeField('level'),
  addTimestamp(),
  addInterval(),

  markSlot(),

  ({ timestamp, level, message, ctx, interval }) =>
    `${timestamp} [${level}]${
      ctx ? ` (${ctx})` : ''
    }: ${message} (${interval})`,

  writeTo(new ConsoleOutput()),
]);
