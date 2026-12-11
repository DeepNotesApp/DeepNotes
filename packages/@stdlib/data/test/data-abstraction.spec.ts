import { describe, expect, it, vi } from 'vitest';

import type { PubSub, PubSubListener } from '../src';
import { DataAbstraction, DataTransaction } from '../src';

/** One channel space shared by every instance, delivering at once */
function createBus() {
  const channels = new Map<string, Set<PubSubListener>>();
  const published: string[] = [];

  const pubsub: PubSub = {
    publish: async (channel, message) => {
      published.push(channel);

      for (const listener of channels.get(channel) ?? []) {
        listener(Buffer.from(message));
      }
    },
    subscribe: async (channel, listener) => {
      const set = channels.get(channel) ?? new Set<PubSubListener>();

      channels.set(channel, set.add(listener));

      return () => {
        set.delete(listener);
      };
    },
    onGap: () => () => undefined,
    close: async () => undefined,
  };

  return { pubsub, published, channels };
}

function createData(bus = createBus()) {
  const database = { reads: 0, down: false };

  const data = new DataAbstraction(
    {
      thing: {
        model: async () => class {},
        get: async () => {
          database.reads++;

          if (database.down) {
            throw new Error('database is down');
          }

          return { name: 'from the database' };
        },
        fields: { name: { columns: ['name'], notifyUpdates: true } },
      },
    } as any,
    bus.pubsub,
  );

  const write = (value: string, params?: object) =>
    data.hmset('thing', '1', { name: value } as any, {
      notifyOnly: true,
      ...params,
    });

  return { bus, data, database, write };
}

describe('DataAbstraction', () => {
  it('shares one query between reads at the same time, and keeps nothing', async () => {
    const { data, database } = createData();

    const values = await Promise.all([
      data.hget('thing', '1', 'name'),
      data.hget('thing', '1', 'name'),
    ]);

    expect(values).toEqual(Array(2).fill('from the database'));
    expect(database.reads).toBe(1);

    await data.hget('thing', '1', 'name');

    expect(database.reads).toBe(2);
  });

  it('does not hand a read that began before a write to a read after it', async () => {
    const { data, database, write } = createData();

    const before = data.hget('thing', '1', 'name');
    await write('new');
    await Promise.all([before, data.hget('thing', '1', 'name')]);

    expect(database.reads).toBe(2);
  });

  it('reads a row once for all the fields asked of it, keeping their order', async () => {
    const { data, database } = createData();

    const values = await data.mhget([
      ['thing', '1', 'name'],
      ['thing', '2', 'name'],
      ['thing', '1', 'other'],
    ] as any);

    expect(values).toEqual([
      'from the database',
      'from the database',
      undefined,
    ]);
    expect(database.reads).toBe(2);
  });

  it('fails a read it cannot make, rather than finding nothing', async () => {
    const { data, database } = createData();

    database.down = true;

    await expect(data.hget('thing', '1', 'name')).rejects.toThrow(/down/);
    await expect(data.mhget([['thing', '1', 'name']] as any)).rejects.toThrow(
      /down/,
    );
  });

  it('tells others only once the transaction commits', async () => {
    const { bus, write } = createData();
    const dtrx = new DataTransaction();

    await write('new', { dtrx });

    expect(bus.published).toEqual([]);

    await dtrx.commit();

    expect(bus.published).toEqual(['data-update|thing:1>name']);
  });

  it('hears other instances of the same process, and itself only once', async () => {
    const bus = createBus();
    const one = createData(bus);
    const two = createData(bus);
    const [heardByOne, heardByTwo] = [vi.fn(), vi.fn()];

    one.data.addUpdateListener('thing', '1', 'name', heardByOne);
    two.data.addUpdateListener('thing', '1', 'name', heardByTwo);

    await one.write('new');

    expect(heardByOne).toHaveBeenCalledTimes(1);
    expect(heardByTwo).toHaveBeenCalledTimes(1);
    expect(heardByTwo.mock.calls[0][0].value).toBe('new');
  });

  it('keeps one subscription per field until its last listener leaves', async () => {
    const { bus, data } = createData();
    const channel = 'data-update|thing:1>name';

    const first = data.addUpdateListener('thing', '1', 'name', vi.fn());
    const second = data.addUpdateListener('thing', '1', 'name', vi.fn());
    await Promise.all([first.ready, second.ready]);

    expect(bus.channels.get(channel)?.size).toBe(1);

    first.remove();
    expect(bus.channels.get(channel)?.size).toBe(1);

    second.remove();
    await Promise.resolve();
    expect(bus.channels.get(channel)?.size).toBe(0);
  });
});
