import { sleep } from '@stdlib/misc';
import { errorMessage } from 'src/shared/utils/error-message';
import { mainLogger } from 'src/shared/utils/logger';
import { ref } from 'vue';

/**
 * Runs a form's action: one at a time, with the failure kept to be shown in the
 * form.
 */
export function useSubmit(
  action: () => Promise<unknown>,
  options?: {
    /** Stays busy after succeeding: the action is leaving the page */
    leavesPage?: boolean;
  },
) {
  const busy = ref(false);
  const error = ref('');

  async function submit() {
    if (busy.value) {
      return;
    }

    busy.value = true;
    error.value = '';

    try {
      // Deriving the keys blocks the main thread: let the spinner be drawn
      // first. A timer, not a frame, so a hidden tab goes on too.
      await sleep(50);

      await action();

      if (options?.leavesPage) {
        return;
      }
    } catch (thrown) {
      // Nothing is thrown when the user cancels a dialog
      if (thrown != null) {
        error.value = errorMessage(thrown);

        mainLogger.error(thrown);
      }
    }

    busy.value = false;
  }

  /** For a page the browser brought back as it was left (back button) */
  function reset() {
    busy.value = false;
  }

  return { busy, error, submit, reset };
}
