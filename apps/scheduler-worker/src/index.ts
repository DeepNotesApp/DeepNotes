import {
  cleanDeletedObjects,
  cleanDemoUsers,
  cleanUnverifiedUsers,
  createPubSub,
  dataHashes,
  purgeExpiredRows,
  sendFeedbackDigest,
  type WithUserLock,
} from '@deeplib/data';
import { feedbackDigestMail, MAIL_FROM, sendMail } from '@deeplib/mail';
import { createWorkerKnex, withKnex } from '@deeplib/workers/knex';
import { startSodium } from '@deeplib/workers/sodium';
import { DataAbstraction } from '@stdlib/data';
import { knexRunner } from '@stdlib/db';
import { PostgresLocker, usingLocks } from '@stdlib/locks';
import type { Knex } from 'knex';
import sodium from 'libsodium-wrappers-sumo';

import { withHeartbeat } from './heartbeat';

// Demo accounts and expired rows hourly; deleted objects and the feedback
// digest daily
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
    const sql = knexRunner(knex);
    const dataAbstraction = new DataAbstraction(dataHashes, createPubSub(sql));

    // The locks of the app Worker, whose requests the jobs must not overlap
    const locker = new PostgresLocker(sql);
    const withUserLock: WithUserLock = (userId, action) =>
      usingLocks(locker, [`user-lock:${userId}`], action);

    // One after the other: they share one small connection pool
    const results = await withKnex(knex, async () => {
      const results: boolean[] = [];

      if (jobs !== 'demo') {
        results.push(await cleanDeletedObjects(dataAbstraction, withUserLock));
      }
      if (jobs !== 'deleted') {
        results.push(await cleanDemoUsers(dataAbstraction));
        results.push(await cleanUnverifiedUsers(dataAbstraction));
        results.push(await purgeExpiredRows(sql));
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
    env: { HEALTHCHECK_HOURLY_URL?: string; HEALTHCHECK_DAILY_URL?: string },
    ctx: { waitUntil(promise: Promise<unknown>): void },
  ) {
    const daily = controller.cron === DAILY_CRON;

    ctx.waitUntil(
      withHeartbeat(
        daily ? env.HEALTHCHECK_DAILY_URL : env.HEALTHCHECK_HOURLY_URL,
        () => run(daily ? 'deleted' : 'demo'),
      ),
    );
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
