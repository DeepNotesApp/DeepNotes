/* eslint-disable @typescript-eslint/no-explicit-any -- reaches into what the library does not type */
import './env';
import './stripe';

import {
  deleteUser as deleteUserAndData,
  formatUsageReport,
  getProProductIds,
  hashUserEmail,
  isProSubscription,
  readUsage,
  reviewFeedback,
  sealReadablePageKeyrings,
} from '@deeplib/data';
import { UserModel } from '@deeplib/db';
import {
  feedbackReviewedMail,
  sendMail,
  sendSesMail,
  testMail,
} from '@deeplib/mail';
import { isNanoID } from '@stdlib/misc';
import { mkdirSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import readline from 'readline';

import { dataAbstraction } from './data/data-abstraction';
import { initKnex } from './data/knex';
import { checkRotationKeys, rotateUserEmailKey } from './rotate-user-email-key';
import { stripe } from './stripe';
import {
  findBillingMismatches,
  type StripeSubscriptionInfo,
} from './stripe-reconcile';
import { getNoticeRecipients, sendWebOnlyNotice } from './web-only-notice';
import { webOnlyNotice } from './web-only-notice-mail';

// Relative to this app's folder, like the env files. Ignored by git
const NOTICE_SENT_LOG = '../../web-only-notice-sent.log';
const NOTICE_PREVIEW = '../../web-only-notice-preview.html';
// Next to the repositories: the marketing project, which reads the numbers (counts only)
const DEFAULT_USAGE_FOLDER = '../../../apps-marketing/numbers';

initKnex();

const readlineInterface = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function showHelp() {
  console.log('Available commands:');
  console.log('- hget <prefix> <suffix> <field>');
  console.log('- hset <prefix> <suffix> <field> <value>');
  console.log('- delete-user <userId>');
  console.log('- hash-email <email>');
  console.log('- check-stripe');
  console.log('- feedback-list [all]');
  console.log('- feedback-review <id> [answer]');
  console.log('- send-ses-test-mail <from> <to>');
  console.log('- rotate-email-key [apply]');
  console.log('- seal-page-keyrings [apply <page id | how many | all>]');
  console.log('- web-only-notice [test <to> | send [limit]]');
  console.log('- usage-report [folder]');
  console.log('- mark-canary <email>');
  console.log('Enter your commands:');
}

async function handleCommand(command: string) {
  const [commandName, ...args] = command.split(' ');

  try {
    switch (commandName) {
      case 'help':
        showHelp();
        break;
      case 'hget':
        console.log(
          `Result: ${await dataAbstraction().hget(
            args[0] as any,
            args[1],
            args[2],
          )}`,
        );
        break;
      case 'hset':
        await dataAbstraction().hmset(args[0] as any, args[1], {
          [args[2]]: eval(args[3]),
        });
        break;

      case 'delete-user':
        await deleteUser(args[0]);
        break;

      case 'check-stripe':
        await checkStripe();
        break;

      case 'feedback-list':
        await listFeedback(args[0] === 'all');
        break;

      case 'feedback-review':
        await reviewFeedbackCommand(args[0], args.slice(1).join(' '));
        break;

      case 'hash-email':
        console.log(
          `Result: '\\x${Buffer.from(hashUserEmail(args[0])).toString('hex')}'`,
        );
        break;

      case 'send-ses-test-mail':
        await sendSesMail({
          ...testMail(),
          from: { name: 'DeepNotes', email: args[0] },
          to: [args[1]],
        });
        break;
      case 'rotate-email-key':
        await rotateEmailKey(args[0]);
        break;
      case 'seal-page-keyrings':
        await sealPageKeyrings(args[0], args[1]);
        break;
      case 'web-only-notice':
        await webOnlyNoticeCommand(args[0], args[1]);
        break;
      case 'mark-canary':
        await markCanary(args[0]);
        break;
      case 'usage-report':
        await usageReport(args[0]);
        break;
      default:
        console.error('Command unknown.');
        return;
    }

    console.log('Command executed successfully.');
  } catch (error) {
    console.error('Command failed with error: %o', error);
  }
}

/**
 * Counts for judging growth, read-only (see `@deeplib/data` usage-report.ts): printed, and
 * written as `<folder>/YYYY-MM-DD-deepnotes-usage.md`. No id, email or name is in it.
 */
// The daily canary's account: kept out of the usage report and the sign-up alarm
async function markCanary(email?: string) {
  if (!email) throw new Error('Use `mark-canary <email>`.');

  const count = await UserModel.query()
    .where('email_hash', Buffer.from(hashUserEmail(email)))
    .patch({ is_canary: true });

  if (count !== 1) throw new Error(`No account found for that email.`);
}

async function usageReport(folder = DEFAULT_USAGE_FOLDER) {
  const now = new Date();
  const text = formatUsageReport({
    usage: await readUsage(UserModel.knex() as any, now),
    now,
  });

  console.log(`\n${text}`);

  mkdirSync(resolve(folder), { recursive: true });

  const file = resolve(
    folder,
    `${now.toISOString().slice(0, 10)}-deepnotes-usage.md`,
  );

  writeFileSync(file, text);
  console.log(`Written: ${file}`);
}

async function rotateEmailKey(mode?: string) {
  if (mode != null && mode !== 'apply') {
    throw new Error('Use `rotate-email-key` or `rotate-email-key apply`.');
  }

  checkRotationKeys();

  const knex = UserModel.knex() as any;
  const apply = mode === 'apply';

  const report = await rotateUserEmailKey({ knex, apply });

  console.log(
    `${report.users} users checked. ${report.outdated} ${
      apply ? 'moved to the new key' : 'would be moved to the new key'
    }.`,
  );

  for (const { userId, column } of report.unreadable) {
    console.error(`Neither key can read ${column} of user ${userId}.`);
  }

  if (!apply) {
    console.log('Nothing was changed.');
    return;
  }

  const check = await rotateUserEmailKey({ knex, apply: false });

  if (check.outdated > 0 || check.unreadable.length > 0) {
    throw new Error(
      `Keep the old key: ${check.outdated} users still need it and ${check.unreadable.length} values are unreadable.`,
    );
  }

  console.log('Verified: every address is readable with the new key.');
}

/** Locks page keyrings that are stored readable. Reports only, without `apply` */
async function sealPageKeyrings(mode?: string, which?: string) {
  const usage =
    'Use `seal-page-keyrings` or `seal-page-keyrings apply <page id | how many | all>`.';

  // `apply` alone would change every page: that has to be asked for
  if (mode != null && (mode !== 'apply' || !which)) {
    throw new Error(usage);
  }

  const isCount = which != null && /^[1-9]\d{0,8}$/.test(which);

  if (which != null && which !== 'all' && !isCount && !isNanoID(which)) {
    throw new Error(usage);
  }

  const knex = UserModel.knex() as any;

  // `.env` wins over `.env.prod`, so it is easy to look at the wrong one
  const { rows } = await knex.raw(
    'select current_database() as name, (select count(*) from public.users) as users',
  );
  console.log(
    `Database: ${rows[0].name} at ${
      process.env.POSTGRES_URL
        ? new URL(process.env.POSTGRES_URL).hostname
        : process.env.POSTGRES_HOST
    }, ${rows[0].users} users`,
  );

  const report = await sealReadablePageKeyrings({
    knex,
    apply: mode === 'apply',
    limit: isCount ? Number(which) : undefined,
    pageId: which != null && which !== 'all' && !isCount ? which : undefined,
  });

  console.log(`${report.pages} pages checked.`);
  console.log(`Readable by the server: ${report.readable}`);
  console.log(`  in public groups, left alone: ${report.inPublicGroups}`);
  console.log(
    `  ${mode === 'apply' ? 'sealed' : 'that would be sealed'}: ${
      report.sealed
    }`,
  );
  console.log(`  changed meanwhile, run again: ${report.changed}`);
  console.log(`  failed, left alone: ${report.failed.length}`);
  report.failed.forEach(({ pageId, reason }) =>
    console.log(`    page ${pageId}: ${reason}`),
  );

  if (mode !== 'apply') {
    console.log(
      'Nothing was changed. Apply only once every open client can open a sealed page (README).',
    );
  }
}

async function webOnlyNoticeCommand(mode?: string, argument?: string) {
  const knex = UserModel.knex() as any;

  if (mode === 'test') {
    if (!argument?.includes('@')) {
      throw new Error('Use `web-only-notice test <to>`.');
    }

    await sendMail({ ...webOnlyNotice, to: [argument] });
  } else if (mode === 'send') {
    const limit = Number(argument ?? 200);

    if (!Number.isInteger(limit) || limit < 1) {
      throw new Error('The limit must be a positive whole number.');
    }

    const result = await sendWebOnlyNotice({
      knex,
      sentLogPath: NOTICE_SENT_LOG,
      limit,
      delayMs: 1100,
      send: sendMail,
    });

    console.log('Result:', result);
  } else if (mode == null) {
    const { recipients, alreadySent, unreadableUserIds } =
      await getNoticeRecipients(knex, NOTICE_SENT_LOG);

    const [{ count }] = await knex('users')
      .where('plan', 'pro')
      .whereNull('customer_id')
      .count();

    writeFileSync(NOTICE_PREVIEW, webOnlyNotice.html);

    console.log(`Subject: ${webOnlyNotice.subject}\n`);
    console.log(`${webOnlyNotice.text}\n`);
    console.log(
      `Design preview, to open in a browser: ${resolve(NOTICE_PREVIEW)}`,
    );
    console.log(`Still to send: ${recipients.length}`);
    console.log(`Already sent: ${alreadySent}`);
    console.log(`Unreadable addresses: ${unreadableUserIds.length}`);
    console.log(`Pro users without a Stripe customer: ${count}`);
    console.log('Nothing was sent. Send only once the new version is live.');
  } else {
    throw new Error('Unknown option.');
  }
}

/** Prints the feedback not read yet, or all of it. Changes nothing. */
async function listFeedback(all: boolean) {
  const knex = UserModel.knex() as any;

  const rows = await knex('feedback')
    .modify((query: any) => (all ? query : query.whereNull('reviewed_at')))
    .orderBy('id')
    .limit(100);

  for (const row of rows) {
    const status =
      row.thanked_at != null
        ? 'sender told'
        : row.reviewed_at != null
        ? 'read'
        : 'new';

    console.log(
      `#${row.id} ${new Date(row.created_at).toISOString()} [${status}] ` +
        `${row.user_id ?? 'not linked to an account'}` +
        `${row.reply_email != null ? `, reply to ${row.reply_email}` : ''}` +
        `${row.page_path != null ? `, on ${row.page_path}` : ''}`,
    );
    console.log(`${row.message}\n`);
  }

  console.log(`${rows.length} shown.`);
}

/** Marks a feedback as read and tells the sender, if there is a way to */
async function reviewFeedbackCommand(id?: string, response?: string) {
  if (id == null || !/^\d+$/.test(id)) {
    throw new Error('Use `feedback-review <id> [answer]`.');
  }

  const result = await reviewFeedback({
    knex: UserModel.knex() as any,
    id,
    response,
    send: (mail) =>
      sendMail({
        ...feedbackReviewedMail({
          excerpt: mail.message.slice(0, 300),
          response: mail.response ?? undefined,
        }),
        to: [mail.to],
      }),
  });

  console.log(
    result.status === 'thanked'
      ? `Marked as read, and the sender was told at ${result.to}.`
      : 'Marked as read. There is no address to tell the sender at.',
  );
}

/** Compares Stripe's subscriptions with users' plans. Changes nothing. */
async function checkStripe() {
  const subscriptions: StripeSubscriptionInfo[] = [];
  const proProductIds = await getProProductIds(stripe);

  for await (const subscription of stripe.subscriptions.list({
    status: 'all',
    limit: 100,
  })) {
    subscriptions.push({
      id: subscription.id,
      customerId:
        typeof subscription.customer === 'string'
          ? subscription.customer
          : subscription.customer.id,
      status: subscription.status,
      isPro: isProSubscription(subscription, proProductIds),
    });
  }

  const users = (
    await UserModel.query()
      .where((builder) =>
        builder
          .whereNotNull('customer_id')
          .orWhereNotNull('subscription_id')
          .orWhere('plan', 'pro'),
      )
      .select('id', 'plan', 'customer_id', 'subscription_id')
  ).map((user) => ({
    id: user.id,
    plan: user.plan,
    customerId: user.customer_id ?? null,
    subscriptionId: user.subscription_id ?? null,
  }));

  const result = findBillingMismatches(subscriptions, users);

  console.log(`Stripe subscriptions: ${subscriptions.length}`);
  console.log(`Accounts with billing data: ${users.length}`);
  console.log(
    `Pro without Stripe (Apple or manual, not checked): ${result.proWithoutStripe}`,
  );
  console.log(`Paying on Stripe but not Pro: ${result.shouldBePro.length}`);
  result.shouldBePro.forEach((item) =>
    console.log(`  user ${item.userId}, subscription ${item.subscriptionId}`),
  );
  console.log(
    `Pro through a Stripe subscription that is not paid: ${result.shouldBeBasic.length}`,
  );
  result.shouldBeBasic.forEach((item) =>
    console.log(
      `  user ${item.userId}, subscription ${item.subscriptionId} (${item.status})`,
    ),
  );
  console.log(
    `Paying subscriptions whose customer has no account: ${result.noAccount.length}`,
  );
  result.noAccount.forEach((item) =>
    console.log(
      `  subscription ${item.subscriptionId}, customer ${item.customerId}`,
    ),
  );
  console.log('Nothing was changed.');
}

async function deleteUser(userId: string) {
  await deleteUserAndData(dataAbstraction(), userId, {
    deleteCustomer: (customerId) => stripe.customers.del(customerId),
  });
}

function requestCommand() {
  readlineInterface.question('', async (command) => {
    if (command === 'exit') {
      readlineInterface.close();
      return;
    }

    await handleCommand(command);

    requestCommand();
  });
}

showHelp();

requestCommand();
