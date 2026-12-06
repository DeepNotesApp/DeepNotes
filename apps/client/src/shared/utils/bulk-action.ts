import { pluralS } from '@stdlib/misc';
import type { QNotifyUpdateOptions } from 'quasar';

export interface BulkLabels {
  /** One item, "page". */
  noun: string;
  /** "move" */
  verb: string;
  /** "moved" */
  past: string;
}

/**
 * What to tell the user after a bulk action: one line when everything worked,
 * and how many did and did not when something failed.
 */
export function bulkResultMessage(
  labels: BulkLabels,
  numSuccess: number,
  numFailed: number,
): QNotifyUpdateOptions {
  const { noun, verb, past } = labels;

  if (numFailed === 0) {
    return {
      message: `${noun[0].toUpperCase()}${noun.slice(1)}${pluralS(
        numSuccess,
      )} ${past} successfully.`,
      color: 'positive',
    };
  }

  return {
    message: `${numSuccess > 0 ? numSuccess : 'No'} ${noun}${
      numSuccess === 1 ? ' was' : 's were'
    } ${past} successfully.<br/>Failed to ${verb} ${numFailed} ${noun}${pluralS(
      numFailed,
    )}.`,
    color: 'negative',
    html: true,
  };
}

/**
 * Runs `action` on each item in turn, with one notification that shows the
 * progress and ends as the result. A failing item does not stop the rest.
 */
export async function runBulkAction<T>(
  items: T[],
  action: (item: T) => Promise<unknown>,
  labels: BulkLabels & { progress: string },
  notify: (
    options: Record<string, unknown>,
  ) => (update: QNotifyUpdateOptions) => void,
) {
  const notif = notify({
    group: false,
    timeout: 0,
    message: labels.progress,
  });

  let numSuccess = 0;
  let numFailed = 0;

  for (const [index, item] of items.entries()) {
    try {
      notif({ caption: `${index} of ${items.length}` });

      await action(item);

      numSuccess++;
    } catch (error) {
      numFailed++;
    }
  }

  notif({
    timeout: undefined,
    caption: undefined,
    ...bulkResultMessage(labels, numSuccess, numFailed),
  });

  return { numSuccess, numFailed };
}
