/** Connects and runs, with the environment already in `process.env` (main.ts). */
import { text } from 'node:stream/consumers';

import { createPubSub, dataHashes, getKnexConfig } from '@deeplib/data';
import { DataAbstraction } from '@stdlib/data';
import Knex from 'knex';
import { Model } from 'objection';

import { databaseProblem, Refused } from './accounts';
import {
  checkAction,
  type Context,
  createAction,
  deleteAction,
  listAction,
  showAction,
  signOutAction,
} from './actions';
import type { Command } from './args';
import { menu, menuConfirmations } from './menu';
import { databaseHost, type TargetName } from './target';

/** Only the line ending goes: a password may start or end with spaces */
const readStdin = async () => (await text(process.stdin)).replace(/\r?\n$/, '');

/** The flags of the command line answer what the menu asks */
function flagConfirmations(
  command: Command,
): Pick<Context, 'confirm' | 'confirmEmail'> {
  const unconfirmed = (how: string) => {
    console.log(`Nothing was changed. To do it, add ${how}.`);
    process.exitCode = 2;

    return false;
  };

  return {
    confirm: async () => command.yes || unconfirmed('--yes'),
    confirmEmail: async (email) =>
      command.confirm === email ||
      unconfirmed('--confirm with the email of the account'),
  };
}

async function runCommand(context: Context, command: Command) {
  switch (command.name) {
    case 'list':
      await listAction();
      break;

    case 'show':
      await showAction(context, command.email);
      break;

    case 'create':
      await createAction(context, {
        email: command.email,
        password:
          command.passwordFile != null
            ? { from: 'file', path: command.passwordFile }
            : { from: 'given', value: readStdin },
      });
      break;

    case 'check':
      await checkAction(command.email, await readStdin());
      break;

    case 'sign-out':
      await signOutAction(context, command.email);
      break;

    case 'delete':
      await deleteAction(context, command.email);
      break;
  }
}

/** One command, or the menu when there is none */
export async function run(target: TargetName, command: Command | undefined) {
  const knex = Knex({ ...getKnexConfig(), pool: { min: 0, max: 2 } });
  Model.knex(knex as never);

  try {
    console.log(
      `Target: ${target.toUpperCase()} (${databaseHost(process.env)})`,
    );

    const problem = await databaseProblem(knex);

    if (problem != null) {
      throw new Refused(`${problem}.`);
    }

    const connected = {
      knex,
      dataAbstraction: new DataAbstraction(dataHashes, createPubSub()),
    };

    if (command == null) {
      await menu({ ...connected, ...menuConfirmations(target) }, target);
    } else {
      await runCommand(
        { ...connected, ...flagConfirmations(command) },
        command,
      );
    }
  } finally {
    await knex.destroy();
  }
}
