import {
  type AccountDeletionOutcome,
  cleanAccountDeletions,
  cleanDeletedObjects,
  cleanUnverifiedUsers,
  createPubSub,
  dataHashes,
  purgeExpiredRows,
  sendFeedbackDigest,
  signupSilenceToReport,
  type WithUserLock,
} from '@deeplib/data';
import {
  accountDeletedMail,
  accountKeptMail,
  feedbackDigestMail,
  MAIL_FROM,
  sendMail,
  signupSilenceMail,
} from '@deeplib/mail';
import { createWorkerKnex, withKnex } from '@deeplib/workers/knex';
import { startSodium } from '@deeplib/workers/sodium';
import { DataAbstraction } from '@stdlib/data';
import { knexRunner } from '@stdlib/db';
import { PostgresLocker, usingLocks } from '@stdlib/locks';
import type { Knex } from 'knex';
import sodium from 'libsodium-wrappers-sumo';

import { withHeartbeat } from './heartbeat';
import { deleteStripeCustomer } from './stripe';

// Accounts whose deletion is due, unverified sign-ups and expired rows hourly; deleted objects, the feedback digest
// and the sign-up alert daily
const DAILY_CRON = '0 3 * * *';

const maintainerAddress = () =>
  process.env.FEEDBACK_DIGEST_TO || MAIL_FROM.email;

/** Returns false if the job failed */
async function mailSignupSilence(knex: Knex) {
  if (process.env.SEND_EMAILS === 'false') {
    return true;
  }

  try {
    const days = await signupSilenceToReport(knex);

    if (days != null) {
      await sendMail({
        ...signupSilenceMail(days),
        to: [maintainerAddress()],
      });
    }

    return true;
  } catch (error) {
    console.error('Failed to check for sign-ups:', error);

    return false;
  }
}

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
          to: [maintainerAddress()],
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

async function mailDeletionOutcome(
  email: string,
  outcome: AccountDeletionOutcome,
) {
  if (process.env.SEND_EMAILS === 'false') {
    return;
  }

  await sendMail({
    ...(outcome === 'deleted'
      ? accountDeletedMail()
      : accountKeptMail(outcome)),
    to: [email],
  });
}

async function run(jobs: 'all' | 'deleted' | 'hourly' = 'all') {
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

      if (jobs !== 'hourly') {
        results.push(await cleanDeletedObjects(dataAbstraction, withUserLock));
      }
      if (jobs !== 'deleted') {
        // Before the expired sessions go: they tell whether the account was used
        results.push(
          await cleanAccountDeletions(dataAbstraction, withUserLock, {
            deleteCustomer: deleteStripeCustomer,
            notify: mailDeletionOutcome,
          }),
        );
        results.push(await cleanUnverifiedUsers(dataAbstraction));
        results.push(await purgeExpiredRows(sql));
      }
      if (jobs !== 'hourly') {
        results.push(await mailFeedbackDigest(knex));
        results.push(await mailSignupSilence(knex));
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
        () => run(daily ? 'deleted' : 'hourly'),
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
