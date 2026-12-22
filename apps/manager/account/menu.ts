/** The interactive mode: `pnpm cli` with no command. */
import { confirm, input, password, select } from '@inquirer/prompts';

import { listAccounts, Refused } from './accounts';
import {
  checkAction,
  type Context,
  createAction,
  deleteAction,
  listAction,
  type NewPassword,
  showAction,
  signOutAction,
} from './actions';
import type { TargetName } from './target';
import { isReservedEmail, MIN_PASSWORD_LENGTH } from './target';

const cancelled = () => console.log('Cancelled. Nothing was changed.');

export function menuConfirmations(
  target: TargetName,
): Pick<Context, 'confirm' | 'confirmEmail'> {
  const where = target.toUpperCase();

  return {
    async confirm(question) {
      const answer = await confirm({
        message: `${question} (${where})`,
        default: false,
      });

      if (!answer) {
        cancelled();
      }

      return answer;
    },
    async confirmEmail(email, warning) {
      console.log(`\n${warning}\nTarget: ${where}`);

      const answer = await input({
        message: 'Type the email of the account (anything else cancels):',
      });

      if (answer.trim().toLowerCase() === email) {
        return true;
      }

      cancelled();

      return false;
    },
  };
}

async function askNewPassword(): Promise<NewPassword> {
  const from = await select<NewPassword['from']>({
    message: 'Password',
    choices: [
      { name: 'Generate one and show it once', value: 'shown' },
      { name: 'Generate one into a new file', value: 'file' },
      { name: 'Type one', value: 'given' },
    ],
  });

  if (from === 'shown') {
    return { from };
  }

  if (from === 'file') {
    return { from, path: await input({ message: 'File to create:' }) };
  }

  for (;;) {
    const value = await password({
      message: `Password (${MIN_PASSWORD_LENGTH} characters or more):`,
      mask: '*',
      validate: (typed) => typed.length >= MIN_PASSWORD_LENGTH || 'Too short',
    });

    if ((await password({ message: 'Again:', mask: '*' })) === value) {
      return { from, value: async () => value };
    }

    console.log('They differ.');
  }
}

async function create(context: Context) {
  const email = await input({
    message: 'Email of the new account (empty: a random one):',
    validate: (typed) =>
      typed === '' ||
      isReservedEmail(typed) ||
      'Only *.invalid, *.test, *.example or example.com',
  });

  await createAction(context, { email, password: await askNewPassword() });
}

/** A refusal is told and the menu goes on; anything else ends it */
async function attempt(action: () => Promise<unknown>) {
  try {
    return await action();
  } catch (error) {
    if (!(error instanceof Refused)) {
      throw error;
    }

    console.log(`Refused: ${error.message}`);
  }
}

/** One account, one action after another, until "Back" or it is gone */
async function manage(context: Context) {
  const accounts = (await listAccounts()).flatMap(({ email }) =>
    email == null ? [] : [email],
  );

  if (accounts.length === 0) {
    console.log('No test account yet.');
    return;
  }

  const email = await select<string>({
    message: 'Account',
    choices: accounts.map((value) => ({ value })),
  });

  for (;;) {
    console.log('');

    const action = await select({
      message: email,
      choices: [
        { name: 'Back', value: 'back' as const },
        { name: 'Show', value: 'show' as const },
        { name: 'Check a password', value: 'check' as const },
        { name: 'Sign out everywhere', value: 'sign-out' as const },
        { name: 'Delete the account', value: 'delete' as const },
      ],
    });

    if (action === 'back') {
      return;
    }

    if (action === 'show') {
      await attempt(() => showAction(context, email));
    } else if (action === 'check') {
      const value = await password({ message: 'Password:', mask: '*' });

      await attempt(() => checkAction(email, value));
    } else if (action === 'sign-out') {
      await attempt(() => signOutAction(context, email));
    } else if (await attempt(() => deleteAction(context, email))) {
      return;
    }
  }
}

export async function menu(context: Context, target: TargetName) {
  for (;;) {
    console.log('');

    const chosen = await select({
      message: `Command (${target.toUpperCase()})`,
      choices: [
        { name: 'Create a test account', value: 'create' as const },
        { name: 'Manage a test account', value: 'manage' as const },
        { name: 'List test accounts', value: 'list' as const },
        { name: 'Exit', value: 'exit' as const },
      ],
    });

    if (chosen === 'exit') {
      return;
    }

    if (chosen === 'create') {
      await attempt(() => create(context));
    } else if (chosen === 'manage') {
      await manage(context);
    } else {
      await listAction();
    }
  }
}
