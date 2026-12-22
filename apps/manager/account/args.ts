/** The command line of the account CLI (main.ts). Pure: nothing is read or written here. */
import { parseArgs } from 'node:util';

import type { TargetName } from './target';

export const USAGE = `Usage: pnpm cli [--env local|production]             a menu (needs a terminal)
       pnpm cli <command> --env local|production [options]   one command, for scripts

The maintainer's and agents' own test accounts, made without a mailbox. They are flagged
is_canary (left out of every count) and only addresses that no mail can reach are taken
(*.invalid, *.test, *.example, example.com/net/org). No other account is ever touched.

  list
  show <email>
  create [email] (--password-file <new file> | --password-stdin) --yes
         no email: canary-<random>@deepnotes.invalid
         --password-file makes a password and writes it to that file, readable by you only
  check <email> --password-stdin          (would that password sign in?)
  sign-out <email> --yes
  delete <email> --confirm <email>

--env local reads .env, --env production reads .env.prod (--env-path <path> reads another).
Without --yes or --confirm nothing changes. No password is printed or taken as an argument.
Exit codes: 0 done, 1 refused or failed, 2 bad usage or not confirmed.`;

const FLAGS = {
  env: { type: 'string' },
  'env-path': { type: 'string' },
  confirm: { type: 'string' },
  yes: { type: 'boolean' },
  'password-file': { type: 'string' },
  'password-stdin': { type: 'boolean' },
  help: { type: 'boolean' },
} as const;

type Flag = keyof typeof FLAGS;

// Not `--env-file`: Node takes that one for itself wherever it stands
const EVERY_COMMAND: Flag[] = ['env', 'env-path'];

/** How many words may follow each command, and the flags it takes */
const COMMANDS = {
  list: { words: [0, 0], flags: [] },
  show: { words: [1, 1], flags: [] },
  create: { words: [0, 1], flags: ['password-file', 'password-stdin', 'yes'] },
  check: { words: [1, 1], flags: ['password-stdin'] },
  'sign-out': { words: [1, 1], flags: ['yes'] },
  delete: { words: [1, 1], flags: ['confirm'] },
} satisfies Record<string, { words: [number, number]; flags: Flag[] }>;

export type CommandName = keyof typeof COMMANDS;

export interface Command {
  name: CommandName;
  target: TargetName;
  envFile: string | undefined;
  /** Lower case; empty when none was given */
  email: string;
  confirm: string | undefined;
  yes: boolean;
  passwordFile: string | undefined;
  passwordStdin: boolean;
}

export type Parsed =
  | { kind: 'help' }
  | { kind: 'menu'; target: TargetName | undefined; envFile?: string }
  | { kind: 'error'; message: string }
  | { kind: 'command'; command: Command };

const error = (message: string): Parsed => ({ kind: 'error', message });

const isTarget = (value: unknown): value is TargetName =>
  value === 'local' || value === 'production';

export function parseCommand(argv: string[]): Parsed {
  let parsed;

  try {
    parsed = parseArgs({ args: argv, options: FLAGS, allowPositionals: true });
  } catch (e) {
    // Node's message names the option, never its value
    return error((e as Error).message.split('. ')[0]);
  }

  const { values, positionals } = parsed;
  const [name, ...words] = positionals;

  if (values.help || name === 'help') {
    return { kind: 'help' };
  }

  if (name == null) {
    const extra = (Object.keys(values) as Flag[]).find(
      (flag) => !EVERY_COMMAND.includes(flag),
    );

    if (extra != null) {
      return error(`--${extra} needs a command.`);
    }

    if (values.env != null && !isTarget(values.env)) {
      return error('--env is local or production.');
    }

    return {
      kind: 'menu',
      target: values.env as TargetName | undefined,
      envFile: values['env-path'],
    };
  }

  if (!Object.prototype.hasOwnProperty.call(COMMANDS, name)) {
    return error('Unknown command.');
  }

  const spec: { words: number[]; flags: Flag[] } =
    COMMANDS[name as CommandName];

  const extra = (Object.keys(values) as Flag[]).find(
    (flag) => !EVERY_COMMAND.includes(flag) && !spec.flags.includes(flag),
  );

  if (extra != null) {
    return error(`${name} does not take --${extra}.`);
  }

  // The words are not repeated back: one may be a password typed by mistake
  if (words.length < spec.words[0] || words.length > spec.words[1]) {
    return error(`Wrong number of arguments for ${name}.`);
  }

  if (!isTarget(values.env)) {
    return error('--env local or --env production is required.');
  }

  const passwordStdin = values['password-stdin'] === true;
  const passwordFile = values['password-file'];

  if (name === 'create' && passwordStdin === (passwordFile != null)) {
    return error('Give exactly one of --password-file and --password-stdin.');
  }

  if (name === 'check' && !passwordStdin) {
    return error('check needs --password-stdin.');
  }

  return {
    kind: 'command',
    command: {
      name: name as CommandName,
      target: values.env,
      envFile: values['env-path'],
      email: (words[0] ?? '').toLowerCase(),
      confirm: values.confirm?.toLowerCase(),
      yes: values.yes === true,
      passwordFile,
      passwordStdin,
    },
  };
}
