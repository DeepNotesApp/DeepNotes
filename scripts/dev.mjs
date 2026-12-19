// `pnpm run dev`: prepares and runs everything for local development.
//
//   pnpm run dev            Postgres (Docker), the four Workers and the client
//   pnpm run dev -- --no-db use your own Postgres: skip Docker (set POSTGRES_* in .env)
//
// What it does, in order (it never overwrites a file you edited):
//   1. checks for Node 22
//   2. creates .env from template.env, and checks the ports the Workers use
//   3. writes apps/*-worker/.dev.vars from .env (only ones it generated itself)
//   4. starts Postgres with docker compose and waits for it
//   5. builds the workspace packages (incremental)
//   6. runs the database migrations (pnpm db:migrate)
//   7. refuses to start if a port is already taken
//   8. runs the Workers (turbo) and the client (Quasar, SPA mode)
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import { parseEnv } from 'node:util';

const root = new URL('..', import.meta.url).pathname;
process.chdir(root);

const noDb = process.argv.includes('--no-db');

function fail(message) {
  console.error(`\n[dev] ${message}\n`);
  process.exit(1);
}

function info(message) {
  console.log(`[dev] ${message}`);
}

// 1. Node ------------------------------------------------------------------

const nodeMajor = Number(process.versions.node.split('.')[0]);

if (nodeMajor !== 22) {
  // Re-run under an nvm-installed Node 22, if there is one (child processes
  // such as pnpm and turbo inherit it through PATH).
  const nvmDir = process.env.NVM_DIR ?? `${process.env.HOME}/.nvm`;
  const versionsDir = `${nvmDir}/versions/node`;
  const v22 = fs.existsSync(versionsDir)
    ? fs
        .readdirSync(versionsDir)
        .filter((name) => name.startsWith('v22.'))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .at(-1)
    : undefined;

  if (v22 != null && !process.env.DEV_NODE_REEXEC) {
    const binDir = `${versionsDir}/${v22}/bin`;
    info(`Node ${process.versions.node} found, switching to ${v22} (nvm)`);

    const result = spawnSync(
      `${binDir}/node`,
      [new URL(import.meta.url).pathname, ...process.argv.slice(2)],
      {
        stdio: 'inherit',
        env: {
          ...process.env,
          PATH: `${binDir}:${process.env.PATH}`,
          DEV_NODE_REEXEC: '1',
        },
      },
    );
    process.exit(result.status ?? 1);
  }

  fail(
    `Node 22 is required (this is ${process.versions.node}). ` +
      'With nvm: nvm install 22 && nvm use 22',
  );
}

// 2. .env ------------------------------------------------------------------

// Fixed in apps/*-worker/package.json (wrangler dev --port ...)
const WORKER_PORTS = {
  APP_SERVER_PORT: 3000,
  REALTIME_SERVER_PORT: 3001,
  COLLAB_SERVER_PORT: 3002,
};
const SCHEDULER_PORT = 3004;

if (!fs.existsSync('.env')) {
  fs.copyFileSync('template.env', '.env');
  info('Created .env from template.env');
}

function readEnv() {
  const values = parseEnv(fs.readFileSync('.env', 'utf8'));

  // Nothing substitutes ${NAME}: a .env made from an earlier template has it
  const references = Object.keys(values).filter((name) =>
    /\$\{\w+\}/.test(values[name]),
  );

  if (references.length > 0) {
    fail(
      `Write the values out in .env (no \${...}), as template.env does: ${references.join(
        ', ',
      )}`,
    );
  }

  return values;
}

const env = readEnv();

for (const [name, port] of Object.entries(WORKER_PORTS)) {
  if (Number(env[name]) !== port) {
    fail(
      `${name} in .env is "${env[name]}", but the Worker's dev script listens on ${port}. ` +
        `Set ${name}=${port} (and the matching *_URL).`,
    );
  }
}

if (!env.CLIENT_PORT || !env.CLIENT_URL) {
  fail('CLIENT_PORT and CLIENT_URL must be set in .env');
}

// 3. .dev.vars -------------------------------------------------------------

// Same variables as each Worker gets in e2e/compose.yml (DEV_VARS) to its Worker
const POSTGRES = [
  'POSTGRES_HOST',
  'POSTGRES_PORT',
  'POSTGRES_USER',
  'POSTGRES_PASSWORD',
  'POSTGRES_DATABASE',
  'POSTGRES_SSL',
];
const USER_KEYS = [
  'USER_EMAIL_SECRET',
  'USER_EMAIL_ENCRYPTION_KEY',
  'USER_REHASHED_LOGIN_HASH_ENCRYPTION_KEY',
  'USER_AUTHENTICATOR_SECRET_ENCRYPTION_KEY',
  'USER_RECOVERY_CODES_ENCRYPTION_KEY',
  'GROUP_REHASHED_PASSWORD_HASH_ENCRYPTION_KEY',
];
const WORKER_VARS = {
  'app-worker': [
    'ACCESS_SECRET',
    'REFRESH_SECRET',
    'HOST',
    'CLIENT_URL',
    'SEND_EMAILS',
    'EMAIL_CASE_SENSITIVITY_EXCEPTIONS',
    ...USER_KEYS,
    ...POSTGRES,
  ],
  'realtime-worker': [
    'ACCESS_SECRET',
    'EMAIL_CASE_SENSITIVITY_EXCEPTIONS',
    'USER_EMAIL_SECRET',
    'USER_EMAIL_ENCRYPTION_KEY',
    ...POSTGRES,
  ],
  'collab-worker': ['ACCESS_SECRET', ...POSTGRES],
  'scheduler-worker': [
    'ACCESS_SECRET',
    'EMAIL_CASE_SENSITIVITY_EXCEPTIONS',
    ...USER_KEYS,
    'SEND_EMAILS',
    'SES_REGION',
    'SES_ACCESS_KEY_ID',
    'SES_SECRET_ACCESS_KEY',
    'SES_CONFIGURATION_SET',
    'FEEDBACK_DIGEST_TO',
    ...POSTGRES,
  ],
};
const GENERATED =
  '# Generated by scripts/dev.mjs from .env. Delete this line to keep your edits.';

for (const [worker, names] of Object.entries(WORKER_VARS)) {
  const file = `apps/${worker}/.dev.vars`;

  if (
    fs.existsSync(file) &&
    !fs.readFileSync(file, 'utf8').startsWith(GENERATED)
  ) {
    continue; // written by hand: leave it alone
  }

  const lines = [GENERATED];

  for (const name of names) {
    if (env[name] !== undefined)
      lines.push(`${name}=${JSON.stringify(env[name])}`);
  }

  // Lets you run the scheduler's jobs once with GET /run. Local only.
  if (worker === 'scheduler-worker') lines.push('RUN_ENDPOINT=1');

  const text = lines.join('\n') + '\n';

  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) {
    fs.writeFileSync(file, text);
    info(`Wrote ${file}`);
  }
}

// 4. Postgres --------------------------------------------------------------

function run(command, args, options = {}) {
  return spawnSync(command, args, { encoding: 'utf8', ...options });
}

if (!noDb) {
  if (run('docker', ['info']).status !== 0) {
    fail(
      'Docker is not running. Start it, or use --no-db with your own Postgres.',
    );
  }

  info('Starting Postgres...');

  if (
    run('docker', ['compose', 'up', '-d', 'postgres'], { stdio: 'inherit' })
      .status !== 0
  ) {
    fail('docker compose up failed');
  }

  // Postgres only listens on TCP once its first start has finished
  let ready = false;

  for (let i = 0; i < 120 && !ready; i++) {
    ready =
      run('docker', [
        'exec',
        'postgres',
        'pg_isready',
        '-h',
        '127.0.0.1',
        '-U',
        env.POSTGRES_USER ?? 'postgres',
        '-d',
        env.POSTGRES_DATABASE ?? 'deepnotes',
        '-q',
      ]).status === 0;

    if (!ready)
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }

  if (!ready) fail('Postgres did not become ready. See: docker logs postgres');
}

// 5. Workspace packages ----------------------------------------------------

info('Building workspace packages...');

const build = run('pnpm', ['run', 'repo:build']);

if (build.status !== 0) {
  process.stdout.write(build.stdout);
  process.stderr.write(build.stderr);
  fail('pnpm run repo:build failed');
}

// 6. Migrations ------------------------------------------------------------

info('Migrating the database...');

const migrateEnv = { ...process.env, ...env };
let migrate = run('pnpm', ['run', 'db:migrate'], { env: migrateEnv });

// The Docker database of a checkout from before migrations was built by
// postgres-init.sql: it has the baseline schema and no history. It is local
// data, so record the baseline for it, unless a column that file once lacked
// is missing (then it is too old to adopt: recreate it).
if (
  migrate.status !== 0 &&
  !noDb &&
  /--adopt (\S+\.sql)/.test(migrate.stderr + migrate.stdout)
) {
  const baseline = /--adopt (\S+\.sql)/.exec(
    migrate.stderr + migrate.stdout,
  )[1];

  const hasColumn = run('docker', [
    'exec',
    'postgres',
    'psql',
    '-U',
    env.POSTGRES_USER ?? 'postgres',
    '-d',
    env.POSTGRES_DATABASE ?? 'deepnotes',
    '-tAc',
    "select 1 from information_schema.columns where table_name = 'users' and column_name = 'favorite_page_ids'",
  ]).stdout.trim();

  if (hasColumn !== '1') {
    fail(
      'Your local database predates migrations and is out of date. If it holds nothing you need, recreate it: docker compose down -v, delete postgres_data, run again.',
    );
  }

  info(`Local database predates migrations: recording ${baseline}...`);
  run('pnpm', ['run', 'db:migrate', '--adopt', baseline], { env: migrateEnv });
  migrate = run('pnpm', ['run', 'db:migrate'], { env: migrateEnv });
}

if (migrate.status !== 0) {
  // The runner explains itself
  process.stdout.write(migrate.stdout);
  process.stderr.write(migrate.stderr);
  fail('pnpm run db:migrate failed');
}

process.stdout.write(migrate.stdout.replace(/^>.*\n|^\s*\n/gm, ''));

// 7. Ports -----------------------------------------------------------------

function isListening(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => (socket.destroy(), resolve(true)));
    socket.once('error', () => resolve(false));
  });
}

const ports = [
  ...Object.values(WORKER_PORTS),
  SCHEDULER_PORT,
  Number(env.CLIENT_PORT),
];
const busy = [];

for (const port of ports) if (await isListening(port)) busy.push(port);

if (busy.length > 0) {
  fail(
    `Port(s) already in use: ${busy.join(
      ', ',
    )}. Is another dev server running?`,
  );
}

// 8. Run -------------------------------------------------------------------

info(
  `Open ${env.CLIENT_URL} (other URLs won't work). Ctrl+C stops everything.`,
);

const children = [
  spawn('pnpm', ['run', 'workers:dev'], { stdio: 'inherit', detached: true }),
  spawn('pnpm', ['--filter', '@deepnotes/client', 'run', 'dev:spa'], {
    stdio: 'inherit',
    detached: true,
  }),
];

let exiting = false;

function stopAll(code) {
  if (exiting) return;
  exiting = true;

  for (const child of children) {
    try {
      process.kill(-child.pid, 'SIGTERM'); // the whole process group
    } catch {
      // already gone
    }
  }

  setTimeout(() => process.exit(code), 1500).unref();
}

for (const child of children) {
  child.on('exit', (code) => {
    if (!exiting) info('A process exited: stopping the others.');
    stopAll(code ?? 1);
  });
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
