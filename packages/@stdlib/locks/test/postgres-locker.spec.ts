import Knex from 'knex';
import { afterAll, describe, expect, it, onTestFinished, vi } from 'vitest';

import { knexRunner } from '@stdlib/db';

import { assertLocksHeld, PostgresLocker, usingLocks } from '../src';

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
    // Only the locker's own timers are faked, so an extension happens when this
    // says, not when a busy database gets to it. The lease is too long to run
    // out in the database meanwhile, which keeps its real clock.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    onTestFinished(() => void vi.useRealTimers());

    const lease = 600_000;
    const extensions: Promise<unknown>[] = [];
    const watched: typeof run = (sql, params) => {
      const result = run(sql, params);
      if (sql.startsWith('UPDATE locks')) extensions.push(result);
      return result;
    };

    /** Moves to just before the lease would end, and lets it be extended. */
    async function extension() {
      const before = extensions.length;
      await vi.advanceTimersByTimeAsync(lease - 1000);
      expect(extensions).toHaveLength(before + 1);
      await extensions[before];
      // The locker takes the answer in
      await vi.advanceTimersByTimeAsync(0);
    }

    const expiresAt = async () => {
      const [row] = await run(
        `SELECT expires_at FROM locks WHERE resource = 'long'`,
        [],
      );
      return row.expires_at.getTime();
    };

    await new PostgresLocker(watched).using(['long'], lease, async (signal) => {
      let previous = await expiresAt();

      // Held for almost three leases: only extensions keep it ours
      for (let i = 0; i < 3; i++) {
        await extension();

        const next = await expiresAt();
        expect(next).toBeGreaterThan(previous);
        previous = next;
        expect(signal.aborted).toBe(false);
      }

      await run(`DELETE FROM locks WHERE resource = 'long'`, []);
      // The next extension notices
      await extension();

      expect(signal.error?.message).toBe('Lost locks (long)');
    });
  });

  it('aborts when the lease runs out because it could not be extended', async () => {
    const failing: typeof run = async (sql, params) => {
      if (sql.startsWith('UPDATE locks')) throw new Error('database blip');
      return await run(sql, params);
    };

    await new PostgresLocker(failing).using(['blip'], 600, async (signal) => {
      await sleep(900);

      expect(signal.error?.message).toMatch(/lease expired/);
      await expect(signal.assertHeld()).rejects.toThrow(/lease expired/);
    });
  });

  it('takes all the locks of a call at once', async () => {
    const locker = new PostgresLocker(run, { retryCount: 100, retryDelay: 10 });

    // Taken one at a time, these two orders would wait for each other
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        usingLocks(locker, i % 2 ? ['p', 'q'] : ['q', 'p'], () => sleep(5)),
      ),
    );
  });

  it('refuses to commit once the locks were taken over', async () => {
    const locker = new PostgresLocker(run);

    await run('CREATE TABLE IF NOT EXISTS fenced (value int)', []);

    await usingLocks(locker, ['fence'], async () => {
      await run(
        `UPDATE locks SET token = 'other' WHERE resource = 'fence'`,
        [],
      );

      await expect(
        knex.transaction(async (trx) => {
          await trx.raw('INSERT INTO fenced VALUES (1)');
          await assertLocksHeld(trx);
        }),
      ).rejects.toThrow(/Lost locks/);
    });

    expect(await run('SELECT * FROM fenced', [])).toEqual([]);
    await run(`DELETE FROM locks WHERE resource = 'fence'`, []);
  });

  it('keeps others out of an expired lock until the commit it let through', async () => {
    const locker = new PostgresLocker(run, { retryCount: 0 });
    const order: string[] = [];
    let other: Promise<unknown> | undefined;

    await usingLocks(locker, ['pinned'], async () => {
      await knex.transaction(async (trx) => {
        await assertLocksHeld(trx);

        // The lease runs out while the transaction is still open
        await trx.raw(
          `UPDATE locks SET expires_at = now() - interval '1 second'
           WHERE resource = 'pinned'`,
        );

        other = locker.using(['pinned'], 5000, async () => {
          order.push('other holder');
        });

        await sleep(300);
        order.push('commit');
      });
    });

    await other;
    expect(order).toEqual(['commit', 'other holder']);
  });
});
