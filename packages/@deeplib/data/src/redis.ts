import Redis from 'ioredis';

/**
 * A `subscriber` connection must not run the ready check: it sends `INFO`, and
 * with `lazyConnect` the first `subscribe` has already put the connection in
 * subscriber mode, which refuses it (an unhandled rejection that stops the
 * process).
 */
export function createRedisInstance(options: { subscriber?: boolean } = {}) {
  const enableReadyCheck = !options.subscriber;

  // One URL, as managed Redis/Valkey providers hand out. `rediss://` means TLS.
  // It replaces KEYDB_HOSTS and KEYDB_PASSWORD, which still work without it.
  if (process.env.REDIS_URL) {
    return new Redis(process.env.REDIS_URL, {
      // A provider across the internet needs more than the local 500 ms
      connectTimeout: 5000,
      // Connect on first use, so a deployment that never needs Redis never
      // dials it (every backend can be moved to Postgres)
      lazyConnect: true,
      enableReadyCheck,
      maxRetriesPerRequest: 1,

      showFriendlyErrorStack: !!process.env.DEV,
    });
  }

  const hosts = process.env.KEYDB_HOSTS ?? '';

  if (hosts.includes(',')) {
    return new Redis.Cluster(
      hosts.split(',').map((host) => ({
        host: host.split(':')[0],
        port: parseInt(host.split(':')[1]),
      })),

      {
        redisOptions: {
          password: process.env.KEYDB_PASSWORD,
          enableReadyCheck,

          connectTimeout: 500,
          maxRetriesPerRequest: 1,
        },

        lazyConnect: true,

        scaleReads: 'master',

        showFriendlyErrorStack: !!process.env.DEV,
      },
    );
  } else {
    return new Redis({
      host: hosts.split(':')[0],
      port: parseInt(hosts.split(':')[1]),
      password: process.env.KEYDB_PASSWORD,

      connectTimeout: 500,
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      enableReadyCheck,

      showFriendlyErrorStack: !!process.env.DEV,
    });
  }
}
