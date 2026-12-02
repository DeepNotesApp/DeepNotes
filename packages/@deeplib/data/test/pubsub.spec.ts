// Needs a throwaway KeyDB and Postgres: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import { RedisPubSub } from '@stdlib/data';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe.skipIf(!enabled)('pub/sub', () => {
  let redisA: any;
  let redisB: any;
  let knex: any;
  let mod: typeof import('../src/pubsub');
  let rate: typeof import('../src/rate-limit');
  const closers: (() => Promise<unknown>)[] = [];

  const name = () => `test-channel:${randomBytes(6).toString('hex')}`;

  beforeAll(async () => {
    mod = await import('../src/pubsub');
    rate = await import('../src/rate-limit');

    const { createRedisInstance } = await import('../src/redis');
    redisA = createRedisInstance();
    redisB = createRedisInstance();

    const { getKnexConfig } = await import('../src/postgres');
    knex = (await import('knex')).default(getKnexConfig());
  });

  afterAll(async () => {
    await Promise.all(closers.map((close) => close()));
    await Promise.all([redisA.quit(), redisB.quit(), knex.destroy()]);
  });

  // Two "processes" per backend: each has its own subscriber connection
  const backends = [
    [
      'redis',
      () => {
        const publisher = redisA.duplicate();
        const subscriber = redisB.duplicate();
        closers.push(async () => {
          publisher.disconnect();
          subscriber.disconnect();
        });
        return new RedisPubSub(publisher, subscriber);
      },
    ],
    [
      'postgres',
      () => {
        process.env.PUBSUB_BACKEND = 'postgres';
        const pubsub = mod.createPubSub({
          publisher: () => redisA,
          subscriber: () => redisB,
          sql: rate.knexSqlRunner(knex),
        });
        delete process.env.PUBSUB_BACKEND;
        closers.push(() => (pubsub as any).close());
        return pubsub;
      },
    ],
  ] as const;

  describe.each(backends)('%s', (_name, create) => {
    function listen(pubsub: ReturnType<typeof create>) {
      const received: [string, Buffer][] = [];
      pubsub.on('messageBuffer', (channel, message) => {
        received.push([channel.toString(), message]);
      });
      return received;
    }

    it('delivers to subscribers of other processes, and to the sender', async () => {
      const [a, b] = [create(), create()];
      const [gotA, gotB] = [listen(a), listen(b)];
      const channel = name();

      await Promise.all([a.subscribe(channel), b.subscribe(channel)]);
      await a.publish(channel, Buffer.from('hello'));
      await sleep(300);

      expect(gotA).toEqual([[channel, Buffer.from('hello')]]);
      expect(gotB).toEqual([[channel, Buffer.from('hello')]]);
    });

    it('keeps binary data intact, including a message too big for NOTIFY', async () => {
      const [a, b] = [create(), create()];
      const got = listen(b);
      const channel = name();

      await b.subscribe(channel);

      const small = randomBytes(300);
      const big = randomBytes(300_000);

      await a.publish(channel, small);
      await a.publish(channel, big);
      await sleep(500);

      expect(got.map(([, message]) => message)).toEqual([small, big]);
    });

    it('delivers only channels that were subscribed to, and stops after unsubscribing', async () => {
      const [a, b] = [create(), create()];
      const got = listen(b);
      const [mine, other] = [name(), name()];

      await b.subscribe(mine);

      await a.publish(other, Buffer.from('not for b'));
      await a.publish(mine, Buffer.from('1'));
      await sleep(300);

      await b.unsubscribe(mine);
      await a.publish(mine, Buffer.from('2'));
      await sleep(300);

      expect(got).toEqual([[mine, Buffer.from('1')]]);
    });

    it('stops calling a listener that was removed', async () => {
      const [a, b] = [create(), create()];
      const channel = name();
      const seen: Buffer[] = [];
      const listener = (_c: Buffer, m: Buffer) => seen.push(m);

      b.on('messageBuffer', listener);
      await b.subscribe(channel);

      await a.publish(channel, Buffer.from('1'));
      await sleep(300);
      b.off('messageBuffer', listener);
      await a.publish(channel, Buffer.from('2'));
      await sleep(300);

      expect(seen).toEqual([Buffer.from('1')]);
    });
  });
});
