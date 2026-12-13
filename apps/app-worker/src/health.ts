import { createWorkerKnex } from '@deeplib/workers/knex';

/**
 * For an outside uptime monitor: 200 while the Worker reaches the database, 503
 * otherwise. It says nothing about anybody.
 */
export async function handleHealth() {
  const headers = { 'Cache-Control': 'no-store' };
  const knex = createWorkerKnex();

  try {
    // `now()` is never answered from a query cache
    await knex.raw('SELECT now()');

    return new Response('Okay', { headers });
  } catch (error) {
    console.error('Health check failed:', error);

    return new Response('Database unreachable.', { status: 503, headers });
  } finally {
    await knex.destroy().catch(() => undefined);
  }
}
