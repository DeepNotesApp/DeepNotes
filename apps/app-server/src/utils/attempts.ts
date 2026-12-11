import type { RateLimitStore } from '@deeplib/data';
import { TRPCError } from '@trpc/server';

export interface Attempt {
  /** The attempt was a wrong guess: it stays counted. */
  keep(): void;

  /** Gives the attempt back unless it was kept. Safe to call twice. */
  settle(): Promise<void>;
}

export interface Counter {
  key: string;
  /** Wrong guesses allowed in one window */
  max: number;
  /** Asked once the counter is full: whether this caller may go on anyway */
  waived?: () => Promise<boolean>;
}

/**
 * Counts the attempt before anything is checked, in one atomic step per
 * counter, so that guesses sent all at once cannot all slip under the limit.
 * Only a wrong guess stays counted (`keep`): an attempt that gets in, or that
 * is refused for another reason, is given back by `settle`.
 *
 * The window is fixed by the first attempt. Attempts made while blocked are
 * not counted, so trying again and again does not extend the block.
 */
export async function reserveAttempt(input: {
  limits: RateLimitStore;
  counters: Counter[];
  windowSeconds: number;
  /** What was tried too often, for the message */
  what: string;
}): Promise<Attempt> {
  const keys = input.counters.map((counter) => counter.key);

  const counts = await Promise.all(
    keys.map((key) => input.limits.hit(key, input.windowSeconds)),
  );

  const release = () =>
    Promise.all(keys.map((key) => input.limits.release(key))).then(
      () => undefined,
    );

  const full = input.counters.filter(
    (counter, index) => counts[index] > counter.max,
  );
  const blocking = (
    await Promise.all(
      full.map(async (counter) =>
        (await counter.waived?.()) ? [] : [counter.key],
      ),
    )
  ).flat();

  if (blocking.length > 0) {
    const ttls = await Promise.all(
      blocking.map((key) => input.limits.peek(key)),
    );

    await release();

    throw new TRPCError({
      message: `Too many ${input.what}. Try again in ${Math.ceil(
        Math.max(...ttls.map((entry) => entry.ttlSeconds)) / 60,
      )} minutes.`,
      code: 'TOO_MANY_REQUESTS',
    });
  }

  let kept = false;
  let settled = false;

  return {
    keep: () => {
      kept = true;
    },

    settle: async () => {
      if (kept || settled) {
        return;
      }

      settled = true;

      await release();
    },
  };
}

const MAX_WRONG_PASSWORDS = 10;
const WRONG_PASSWORD_WINDOW_SECONDS = 15 * 60;

/**
 * Runs a password check of someone already signed in: whoever holds a stolen
 * session must not be able to try passwords for as long as they like. A check
 * refuses a wrong password with `BAD_REQUEST`; only that is counted.
 */
export async function limitWrongPasswords(
  limits: RateLimitStore,
  key: string,
  check: () => Promise<void>,
) {
  const attempt = await reserveAttempt({
    limits,
    counters: [{ key, max: MAX_WRONG_PASSWORDS }],
    windowSeconds: WRONG_PASSWORD_WINDOW_SECONDS,
    what: 'wrong passwords',
  });

  try {
    await check();
  } catch (error) {
    if (error instanceof TRPCError && error.code === 'BAD_REQUEST') {
      attempt.keep();
    }

    throw error;
  } finally {
    await attempt.settle();
  }
}
