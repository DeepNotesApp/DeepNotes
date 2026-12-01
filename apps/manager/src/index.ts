import './env';
import './stripe';

import { deleteUser as deleteUserAndData, hashUserEmail } from '@deeplib/data';
import { UserModel } from '@deeplib/db';
import {
  sendBrevoMail,
  sendMail,
  sendMailjetMail,
  sendSendGridMail,
  sendSesMail,
} from '@deeplib/mail';
import { mainLogger } from '@stdlib/misc';
import { writeFileSync } from 'fs';
import { resolve } from 'path';
import readline from 'readline';

import { dataAbstraction } from './data/data-abstraction';
import { initKnex } from './data/knex';
import { checkRotationKeys, rotateUserEmailKey } from './rotate-user-email-key';
import { stripe } from './stripe';
import { findBillingMismatches } from './stripe-reconcile';
import { getNoticeRecipients, sendWebOnlyNotice } from './web-only-notice';
import { webOnlyNotice } from './web-only-notice-mail';

// Relative to this app's folder, like the env files. Ignored by git
const NOTICE_SENT_LOG = '../../web-only-notice-sent.log';
const NOTICE_PREVIEW = '../../web-only-notice-preview.html';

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
  console.log('- send-sendgrid-test-mail <from> <to>');
  console.log('- send-ses-test-mail <from> <to>');
  console.log('- send-brevo-test-mail <from> <to>');
  console.log('- send-mailjet-test-mail <from> <to>');
  console.log('- rotate-email-key [apply]');
  console.log('- web-only-notice [test <to> | send [limit]]');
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
        mainLogger.info(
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

      case 'hash-email':
        mainLogger.info(
          `Result: '\\x${Buffer.from(hashUserEmail(args[0])).toString('hex')}'`,
        );
        break;

      case 'send-sendgrid-test-mail':
        await sendSendGridMail({
          from: { name: 'DeepNotes', email: args[0] },
          to: [args[1]],

          subject: 'SendGrid test mail',
          html: 'SendGrid test mail',
        });
        break;
      case 'send-ses-test-mail':
        await sendSesMail({
          from: { name: 'DeepNotes', email: args[0] },
          to: [args[1]],

          subject: 'Amazon SES test mail',
          html: 'Amazon SES test mail',
        });
        break;
      case 'send-brevo-test-mail':
        await sendBrevoMail({
          from: { name: 'DeepNotes', email: args[0] },
          to: [args[1]],

          subject: 'Brevo test mail',
          html: 'Brevo test mail',
        });
        break;
      case 'send-mailjet-test-mail':
        await sendMailjetMail({
          from: { name: 'DeepNotes', email: args[0] },
          to: [args[1]],

          subject: 'Mailjet test mail',
          html: 'Mailjet test mail',
        });
        break;
      case 'rotate-email-key':
        await rotateEmailKey(args[0]);
        break;
      case 'web-only-notice':
        await webOnlyNoticeCommand(args[0], args[1]);
        break;
      default:
        mainLogger.error('Command unknown.');
        return;
    }

    mainLogger.info('Command executed successfully.');
  } catch (error) {
    mainLogger.error('Command failed with error: %o', error);
  }
}

async function rotateEmailKey(mode?: string) {
  if (mode != null && mode !== 'apply') {
    throw new Error('Use `rotate-email-key` or `rotate-email-key apply`.');
  }

  checkRotationKeys();

  const knex = UserModel.knex() as any;
  const apply = mode === 'apply';

  const report = await rotateUserEmailKey({ knex, apply });

  mainLogger.info(
    `${report.users} users checked. ${report.outdated} ${
      apply ? 'moved to the new key' : 'would be moved to the new key'
    }.`,
  );

  for (const { userId, column } of report.unreadable) {
    mainLogger.error(`Neither key can read ${column} of user ${userId}.`);
  }

  if (!apply) {
    mainLogger.info('Nothing was changed.');
    return;
  }

  const check = await rotateUserEmailKey({ knex, apply: false });

  if (check.outdated > 0 || check.unreadable.length > 0) {
    throw new Error(
      `Keep the old key: ${check.outdated} users still need it and ${check.unreadable.length} values are unreadable.`,
    );
  }

  mainLogger.info('Verified: every address is readable with the new key.');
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

    mainLogger.info('Result: %o', result);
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

/** Compares Stripe's subscriptions with users' plans. Changes nothing. */
async function checkStripe() {
  const subscriptions: { id: string; customerId: string; status: string }[] =
    [];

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
