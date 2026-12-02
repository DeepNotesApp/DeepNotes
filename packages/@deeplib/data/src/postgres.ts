import { base64ToText } from '@stdlib/base64';

/**
 * The Knex options shared by every service. `POSTGRES_URL` (what managed
 * providers such as Neon, Supabase or Aiven hand out) replaces the separate
 * host/port/user/password/database variables, which still work without it.
 */
export function getKnexConfig(env: NodeJS.ProcessEnv = process.env) {
  // Verified TLS unless explicitly disabled, as for a local database.
  // A `sslmode` inside POSTGRES_URL is applied by the driver and wins.
  const ssl =
    env.POSTGRES_SSL === 'false'
      ? false
      : env.POSTGRES_CA_CERTIFICATE
      ? { ca: base64ToText(env.POSTGRES_CA_CERTIFICATE) }
      : true;

  const connection = env.POSTGRES_URL
    ? { connectionString: env.POSTGRES_URL, ssl }
    : {
        host: env.POSTGRES_HOST,
        port: parseInt(env.POSTGRES_PORT ?? ''),
        user: env.POSTGRES_USER,
        password: env.POSTGRES_PASSWORD,
        database: env.POSTGRES_DATABASE,
        ssl,
      };

  return {
    client: 'pg',
    useNullAsDefault: true,
    connection,
    pool: {
      min: 0,
      // Small hosted plans cap connections: every service holds its own pool
      max: parseInt(env.POSTGRES_POOL_MAX ?? '') || 10,
    },
  };
}
