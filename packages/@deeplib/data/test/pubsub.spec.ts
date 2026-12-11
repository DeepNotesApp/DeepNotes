// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import { knexRunner } from '@stdlib/db';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe.skipIf(!enabled)('pub/sub', () => {
  let knex: any;
  let mod: typeof import('../src/pubsub');
  const open: { close(): Promise<void> }[] = [];

  const name = () => `test-channel:${randomBytes(6).toString('hex')}`;

  /** Two "processes": each has its own listening connection */
  function create() {
    const pubsub = mod.createPubSub(knexRunner(knex));

    open.push(pubsub);

    return pubsub;
  }

  beforeAll(async () => {
    mod = await import('../src/pubsub');

    const { getKnexConfig } = await import('../src/postgres');
    knex = (await import('knex')).default(getKnexConfig());
  });

  afterAll(async () => {
    await Promise.all(open.map((pubsub) => pubsub.close()));
    await knex.destroy();
  });

  it('delivers to subscribers of other processes, and to the sender', async () => {
    const [a, b] = [create(), create()];
    const [gotA, gotB] = [vi.fn(), vi.fn()];
    const channel = name();

    await Promise.all([a.subscribe(channel, gotA), b.subscribe(channel, gotB)]);
    await a.publish(channel, Buffer.from('hello'));
    await sleep(300);

    expect(gotA.mock.calls).toEqual([[Buffer.from('hello')]]);
    expect(gotB.mock.calls).toEqual([[Buffer.from('hello')]]);
  });

  it('keeps binary data intact and in order, with a message too big for NOTIFY', async () => {
    const [a, b] = [create(), create()];
    const got: Buffer[] = [];
    const channel = name();

    await b.subscribe(channel, (message) => got.push(message));

    // The big one needs a query to be read: the small one must still wait
    const big = randomBytes(300_000);
    const small = randomBytes(300);

    await a.publish(channel, big);
    await a.publish(channel, small);
    await sleep(500);

    expect(got).toEqual([big, small]);
  });

  it('ends one subscription without touching another to the same channel', async () => {
    const [a, b] = [create(), create()];
    const [first, second] = [vi.fn(), vi.fn()];
    const channel = name();

    const unsubscribeFirst = await b.subscribe(channel, first);
    await b.subscribe(channel, second);

    unsubscribeFirst();
    unsubscribeFirst();
    await a.publish(channel, Buffer.from('1'));
    await sleep(300);

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('delivers only the channels subscribed to', async () => {
    const [a, b] = [create(), create()];
    const got = vi.fn();

    await b.subscribe(name(), got);
    await a.publish(name(), Buffer.from('not for b'));
    await sleep(300);

    expect(got).not.toHaveBeenCalled();
  });

  it('listens again after losing its connection, and says so', async () => {
    const [a, b] = [create(), create()];
    const got = vi.fn();
    const gap = vi.fn();
    const channel = name();

    await b.subscribe(channel, got);
    b.onGap(gap);

    // As a database restart or a dropped network would
    await knex.raw(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
       WHERE query LIKE 'LISTEN %' AND datname = current_database()`,
    );

    await vi.waitFor(() => expect(gap).toHaveBeenCalledTimes(1), {
      timeout: 5000,
    });

    await a.publish(channel, Buffer.from('after'));
    await sleep(300);

    expect(got.mock.calls).toEqual([[Buffer.from('after')]]);
  });
});
