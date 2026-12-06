import Knex from 'knex';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { knexRunner, PostgresLocker } from '../src/postgres-locker';

describe.skipIf(!process.env.INTEGRATION_TESTS)('PostgresLocker', () => {
  const knex = Knex({
    client: 'pg',
    connection: {
      host: process.env.POSTGRES_HOST,
      port: parseInt(process.env.POSTGRES_PORT ?? ''),
      user: process.env.POSTGRES_USER,
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DATABASE,
      ssl: false,
    },
    pool: { min: 0, max: 5 },
  });
  const run = knexRunner(knex);
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  beforeAll(() => run('DROP TABLE IF EXISTS locks', []));
  afterAll(() => knex.destroy());

  it('never lets two holders in at once', async () => {
    const locker = new PostgresLocker(run, { retryCount: 100, retryDelay: 10 });
    let inside = 0;
    let maxInside = 0;
    let counter = 0;

    await Promise.all(
      Array.from({ length: 20 }, () =>
        locker.using(['a'], 5000, async () => {
          inside++;
          maxInside = Math.max(maxInside, inside);
          const read = counter;
          await sleep(5);
          counter = read + 1; // lost updates if the lock is not exclusive
          inside--;
        }),
      ),
    );

    expect(maxInside).toBe(1);
    expect(counter).toBe(20);
  });

  it('does not deadlock on overlapping sets in opposite order', async () => {
    const locker = new PostgresLocker(run, { retryCount: 100, retryDelay: 10 });

    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        locker.using(i % 2 ? ['x', 'y'] : ['y', 'x'], 5000, () => sleep(5)),
      ),
    );
  });

  it('gives up after the retries and releases partial sets', async () => {
    const holder = new PostgresLocker(run);
    const waiter = new PostgresLocker(run, {
      retryCount: 2,
      retryDelay: 10,
      retryJitter: 0,
    });

    await holder.using(['busy'], 5000, async () => {
      await expect(
        waiter.using(['free', 'busy'], 5000, async () => 1),
      ).rejects.toThrow(/Could not acquire/);
      // 'free' was taken first and must have been given back
      await expect(
        waiter.using(['free'], 5000, async () => 'ok'),
      ).resolves.toBe('ok');
    });
  });

  it('releases on error and lets an expired lease be taken over', async () => {
    const locker = new PostgresLocker(run, { retryCount: 0 });

    await expect(
      locker.using(['e'], 5000, async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    await locker.using(['e'], 5000, async () => undefined);

    await run(
      `INSERT INTO locks VALUES ('stale', 'dead-server', now() - interval '1 second')`,
      [],
    );
    await locker.using(['stale'], 5000, async () => undefined);
  });

  it('extends the lease while the routine runs, and aborts if it is lost', async () => {
    // An extension runs at max(lease - 2 * threshold, lease / 2) after the
    // last one. With a 4000 ms lease and a 2000 ms threshold that is 2000 ms,
    // so a stall of the event loop has to outlast 2000 ms to lose the lease
    // (a 150 ms threshold left 300 ms and failed on busy machines).
    const long = new PostgresLocker(run, {
      retryCount: 0,
      extensionThreshold: 2000,
    });

    // Held longer than the lease: only extensions keep it ours
    await long.using(['long'], 4000, async (signal) => {
      await sleep(4600);
      expect(signal.aborted).toBe(false);
      await expect(
        new PostgresLocker(run, { retryCount: 0 }).using(
          ['long'],
          4000,
          async () => 1,
        ),
      ).rejects.toThrow(/Could not acquire/);
    });

    const locker = new PostgresLocker(run, {
      retryCount: 0,
      extensionThreshold: 150,
    });

    await locker.using(['lost'], 400, async (signal) => {
      await run(`DELETE FROM locks WHERE resource = 'lost'`, []);

      // The next extension notices; wait for it instead of guessing when
      const deadline = Date.now() + 5000;
      while (!signal.aborted && Date.now() < deadline) await sleep(25);

      expect(signal.aborted).toBe(true);
      expect(signal.error?.message).toMatch(/Lost locks/);
    });
  });
});
