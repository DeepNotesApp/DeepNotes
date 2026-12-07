import {
  cleanDeletedObjects,
  cleanDemoUsers,
  createPubSub,
  createRedisInstance,
  dataHashes,
  modelSqlRunner,
  sendFeedbackDigest,
  type WithUserLock,
} from '@deeplib/data';
import { feedbackDigestMail, MAIL_FROM, sendMail } from '@deeplib/mail';
import { createWorkerKnex, withKnex } from '@deeplib/workers/knex';
import { startSodium } from '@deeplib/workers/sodium';
import { DataAbstraction } from '@stdlib/data';
import { knexRunner, PostgresLocker, usingLocks } from '@stdlib/redlock';
import type { Knex } from 'knex';
import sodium from 'libsodium-wrappers-sumo';

// Demo accounts hourly; deleted objects and the feedback digest daily
const DAILY_CRON = '0 3 * * *';

/** Returns false if the job failed. Like the app, mails nothing when SEND_EMAILS is false */
async function mailFeedbackDigest(knex: Knex) {
  if (process.env.SEND_EMAILS === 'false') {
    return true;
  }

  try {
    const { sent, remaining } = await sendFeedbackDigest({
      knex,
      send: (items, remaining) =>
        sendMail({
          ...feedbackDigestMail(items, remaining),
          to: [process.env.FEEDBACK_DIGEST_TO || MAIL_FROM.email],
        }),
    });

    if (sent > 0) {
      console.log(`Mailed ${sent} feedbacks (${remaining} still waiting).`);
    }

    return true;
  } catch (error) {
    console.error('Failed to mail the feedback digest:', error);

    return false;
  }
}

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

    // The locks of the app Worker, whose requests the jobs must not overlap
    const locker = new PostgresLocker(knexRunner(knex));
    const withUserLock: WithUserLock = (userId, action) =>
      usingLocks(locker, [[`user-lock:${userId}`]], action);

    // One after the other: they share one small connection pool
    const results = await withKnex(knex, async () => {
      const results: boolean[] = [];

      if (jobs !== 'demo') {
        results.push(await cleanDeletedObjects(dataAbstraction, withUserLock));
      }
      if (jobs !== 'deleted') {
        results.push(await cleanDemoUsers(dataAbstraction));
      }
      if (jobs !== 'demo') {
        results.push(await mailFeedbackDigest(knex));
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
    } catch (e) {
      console.error(e);
      return new Response(
        e instanceof Error
          ? `ERR ${e.message}\n${e.stack}`
          : `ERR ${String(e)}`,
        { status: 500 },
      );
    }
  },
};
