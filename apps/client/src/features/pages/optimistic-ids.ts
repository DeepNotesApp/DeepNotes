import { isEqual } from 'lodash';
import type { ComputedRef } from 'vue';
import { computed, shallowRef, watch } from 'vue';

/**
 * A list of ids that the server owns, which the client may overwrite for the
 * moment between a change and the server's answer.
 *
 * The overwrite holds while the server's list is the one it was made against.
 * When the server's list changes, the server wins and the overwrite is gone for
 * good, even if the server later comes back to that same list. Reading writes
 * nothing, so it is safe anywhere.
 */
export class OptimisticIds {
  private readonly server: () => readonly string[] | undefined;

  private readonly override = shallowRef<
    { base: readonly string[]; ids: readonly string[] } | undefined
  >();

  private readonly current: ComputedRef<readonly string[]>;
  private readonly stopWatching: () => void;

  constructor(input: { server: () => readonly string[] | undefined }) {
    this.server = input.server;

    this.current = computed(() => {
      const server = this.server() ?? [];
      const override = this.override.value;

      return override != null && isEqual(override.base, server)
        ? override.ids
        : server;
    });

    // Synchronous, so that a change is seen even if the server's list goes
    // somewhere and back before anyone reads
    this.stopWatching = watch(
      () => (this.server() ?? []).slice(),
      (server) => {
        const override = this.override.value;

        if (override != null && !isEqual(override.base, server)) {
          this.override.value = undefined;
        }
      },
      { flush: 'sync' },
    );
  }

  destroy() {
    this.stopWatching();
  }

  get ids(): readonly string[] {
    return this.current.value;
  }

  includes(id: string): boolean {
    return this.current.value.includes(id);
  }

  /** Replaces the list until the server's list changes. */
  set(ids: readonly string[]) {
    // Compared by value later, so a copy: the server's array is a live proxy
    this.override.value = {
      base: (this.server() ?? []).slice(),
      ids: ids.slice(),
    };
  }

  /** Puts `id` at the front. */
  bump(id: string) {
    this.set([id, ...this.current.value.filter((other) => other !== id)]);
  }

  remove(ids: readonly string[]) {
    this.set(this.current.value.filter((id) => !ids.includes(id)));
  }

  clear() {
    this.set([]);
  }
}
