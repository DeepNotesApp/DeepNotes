import type { Cluster, Redis, Result } from 'ioredis';

import { DEFAULT_REMOTE_TTL } from './cache-config';

declare module 'ioredis' {
  interface RedisCommander<Context> {
    hsetxx(key: string, ...fieldsAndValues: any[]): Result<string, Context>;

    expiremember(
      key: string,
      subkey: string,
      seconds: number,
    ): Result<number, Context>;
  }
}

export function defineRedisCommands(redis: Redis | Cluster) {
  // Expiring a single hash field isn't standard: KeyDB has EXPIREMEMBER, and
  // Valkey 9 (like Redis 7.4) has HEXPIRE. Both servers are supported.

  redis.defineCommand('expiremember', {
    numberOfKeys: 1,

    lua: `
      local result =
        redis.pcall('expiremember', KEYS[1], ARGV[1], ARGV[2])

      if type(result) == 'table' and result.err then
        return redis.call('hexpire', KEYS[1], ARGV[2], 'FIELDS', 1, ARGV[1])
      end

      return result
    `,
  });

  redis.defineCommand('hsetxx', {
    numberOfKeys: 1,

    lua: `
      local key = KEYS[1]

      for i = 1, #ARGV, 2 do
        local field = ARGV[i]
        local value = ARGV[i + 1]

        if redis.call('hexists', key, field) == 1 then
          redis.call('hset', key, field, value)

          -- Writing a field removes its expiration on Valkey, which would
          -- keep it forever. KeyDB doesn't know this command: ignore that.
          redis.pcall(
            'hexpire', key, ${DEFAULT_REMOTE_TTL}, 'FIELDS', 1, field
          )
        end
      end
    `,
  });
}
