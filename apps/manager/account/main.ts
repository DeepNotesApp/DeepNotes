/**
 * `pnpm cli`: makes and manages test accounts straight in a database (see args.ts).
 *
 * This file only reads the command line and the env file. The rest is loaded
 * after the environment is set: the server's modules read it as they load.
 */
import { readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import dotenv from 'dotenv';

import { parseCommand, USAGE } from './args';
import { type TargetName, targetProblem } from './target';

const ROOT = path.resolve(__dirname, '../../..');

const ENV_FILE = { local: '.env', production: '.env.prod' };

/** Every variable the project's env files may set */
function projectVariables() {
  const template = readFileSync(path.join(ROOT, 'template.env'), 'utf8');

  return [
    ...[...template.matchAll(/^(?:# )?([A-Z0-9_]+)=/gm)].map(
      ([, name]) => name,
    ),
    'POSTGRES_DIRECT_URL',
  ];
}

/**
 * run.ts and what it uses, from the client's and the server's sources, as one
 * file. The tsconfig says where their `src/...` and the workspace packages are:
 * the same way they are type checked.
 */
async function load() {
  // A name of its own, removed once loaded: two runs never read each other's
  const bundle = path.join(
    ROOT,
    `apps/manager/dist/account-${process.pid}.cjs`,
  );
  const { build } = await import('esbuild');

  await build({
    entryPoints: [path.join(__dirname, 'run.ts')],
    tsconfig: path.join(__dirname, 'tsconfig.json'),
    outfile: bundle,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    // Loaded from node_modules: its optional database drivers are not installed
    external: ['knex'],
    logLevel: 'warning',
  });

  try {
    return createRequire(__filename)(bundle) as typeof import('./run');
  } finally {
    rmSync(bundle);
  }
}

/** The message of a failure, without the query or any address with a password */
function describe(error: unknown) {
  const { message, code, nativeError } = error as {
    message?: string;
    code?: string;
    nativeError?: Error;
  };

  let text = nativeError?.message ?? message ?? 'unknown error';

  // A database error's message starts with the whole query
  if (code != null && /^[0-9A-Z]{5}$/.test(code)) {
    text = text.split(' - ').at(-1) ?? text;
  }

  return text.replace(/postgres(ql)?:\/\/\S+/g, '<url>');
}

/** Which database the menu is for, when the command line does not say */
async function chooseTarget() {
  const { select } = await import('@inquirer/prompts');

  return await select<TargetName>({
    message: 'Environment',
    choices: [
      { name: 'local       (.env)', value: 'local' },
      { name: 'production  (.env.prod)', value: 'production' },
    ],
  });
}

async function main() {
  const parsed = parseCommand(process.argv.slice(2));

  if (parsed.kind === 'help') {
    console.log(USAGE);
    return;
  }

  if (parsed.kind === 'error') {
    console.error(`${parsed.message}\n\n${USAGE}`);
    process.exitCode = 2;
    return;
  }

  if (
    parsed.kind === 'menu' &&
    !(process.stdin.isTTY && process.stdout.isTTY)
  ) {
    console.error('The menu needs a terminal. For scripts: pnpm cli --help');
    process.exitCode = 2;
    return;
  }

  const command = parsed.kind === 'command' ? parsed.command : undefined;
  const given = parsed.kind === 'command' ? parsed.command : parsed;
  const target = given.target ?? (await chooseTarget());
  const envFile = given.envFile ?? path.join(ROOT, ENV_FILE[target]);

  let env: Record<string, string>;

  try {
    env = dotenv.parse(readFileSync(envFile));
  } catch {
    console.error(`Cannot read ${envFile}.`);
    process.exitCode = 1;
    return;
  }

  const problem = targetProblem(target, env);

  if (problem != null) {
    console.error(`Refused: ${problem}.`);
    process.exitCode = 1;
    return;
  }

  // Only the file decides: nothing left in the shell points elsewhere
  for (const name of projectVariables()) {
    delete process.env[name];
  }

  Object.assign(process.env, env);

  // Development logging would bury the answer
  process.env.DEV = '';

  await (await load()).run(target, command);
}

main().then(
  // Listening connections and the like must not keep the process alive
  () => process.exit(),
  (error) => {
    const { name } = error as Error;

    // Ctrl+C at a question
    if (name === 'ExitPromptError') {
      console.log('\nCancelled. Nothing is changed after the last step shown.');
      process.exit(130);
    }

    console.error(
      `${name === 'Refused' ? 'Refused' : 'Failed'}: ${describe(error)}`,
    );
    process.exit(1);
  },
);
