import {
  cleanDeletedObjects,
  cleanDemoUsers,
  createPubSub,
  createRedisInstance,
  dataHashes,
  modelSqlRunner,
} from '@deeplib/data';
import { createWorkerKnex, withKnex } from '@deeplib/workers/knex';
import { startSodium } from '@deeplib/workers/sodium';
import { DataAbstraction } from '@stdlib/data';
import sodium from 'libsodium-wrappers-sumo';

// The same two schedules as the Node scheduler: demo accounts hourly, deleted
// objects daily
const DAILY_CRON = '0 3 * * *';

async function run(jobs: 'all' | 'deleted' | 'demo' = 'all') {
  startSodium();
  await sodium.ready;

  const knex = createWorkerKnex();

  try {
    const redis = createRedisInstance();
    const dataAbstraction = new DataAbstraction(
      dataHashes,
      redis,
      createPubSub({
        publisher: () => redis,
        subscriber: () => redis,
        sql: modelSqlRunner,
      }),
    );

    // One after the other: they share one small connection pool
    const results = await withKnex(knex, async () => {
      const results: boolean[] = [];

      if (jobs !== 'demo') {
        results.push(await cleanDeletedObjects(dataAbstraction));
      }
      if (jobs !== 'deleted') {
        results.push(await cleanDemoUsers(dataAbstraction));
      }

      return results;
    });

    if (!results.every(Boolean)) {
      throw new Error('A scheduled job failed.');
    }
  } finally {
    await knex.destroy();
  }
}

export default {
  async scheduled(
    controller: { cron: string },
    _env: unknown,
    ctx: { waitUntil(promise: Promise<unknown>): void },
  ) {
    ctx.waitUntil(run(controller.cron === DAILY_CRON ? 'deleted' : 'demo'));
  },

  // For local tests only: `wrangler dev`, then GET /run. A deployed Worker has
  // no such route unless RUN_ENDPOINT is set, so nobody can trigger the jobs.
  async fetch(req: Request, env: { RUN_ENDPOINT?: string }) {
    if (env.RUN_ENDPOINT !== '1' || new URL(req.url).pathname !== '/run')
      return new Response('Not found', { status: 404 });
    try {
      await run();
      return new Response('ok');
    } catch (e: any) {
      console.error(e);
      return new Response(
        `ERR ${e?.message ?? String(e)}\n${e?.stack ?? JSON.stringify(e)}`,
        { status: 500 },
      );
    }
  },
};
