// Used by workers-deploy.sh: makes wrangler.generated.jsonc and the secrets file
import fs from 'node:fs';

const e = process.env;

const config = JSON.parse(
  fs
    .readFileSync('wrangler.jsonc', 'utf8')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/,(\s*[}\]])/g, '$1'),
);

config.name += e.SUFFIX;
config.vars ??= {};

const origins = e.CLIENT_URL;

const secretPatterns = {
  app: [
    /^(ACCESS_SECRET|REFRESH_SECRET|EMAIL_CASE_SENSITIVITY_EXCEPTIONS)$/,
    /^(USER|GROUP|STRIPE|BREVO|MAILJET|SES)_/,
  ],
  realtime: [
    /^(ACCESS_SECRET|EMAIL_CASE_SENSITIVITY_EXCEPTIONS)$/,
    /^USER_EMAIL_/,
    /^POSTGRES_(HOST|PORT|USER|PASSWORD|DATABASE)$/,
  ],
  collab: [/^ACCESS_SECRET$/, /^POSTGRES_(HOST|PORT|USER|PASSWORD|DATABASE)$/],
  scheduler: [
    /^(ACCESS_SECRET|EMAIL_CASE_SENSITIVITY_EXCEPTIONS)$/,
    /^(USER|GROUP)_/,
    /^POSTGRES_(HOST|PORT|USER|PASSWORD|DATABASE)$/,
  ],
}[e.PIECE];

// The queries of every Worker go through Hyperdrive, which caps what the shared
// database sees. (Only the realtime hubs' LISTEN connection goes direct.)
if (['app', 'realtime', 'collab'].includes(e.PIECE)) {
  if (!e.HYPERDRIVE_ID) throw new Error('Set HYPERDRIVE_ID');

  config.hyperdrive = [{ binding: 'HYPERDRIVE', id: e.HYPERDRIVE_ID }];
}

if (e.PIECE === 'app') {
  Object.assign(config.vars, {
    HOST: 'deepnotes.app',
    CLIENT_URL: e.CLIENT_URL,
    // Staging shares the production database: no mail to test addresses
    ...(e.ENVIRONMENT !== 'production' ? { SEND_EMAILS: 'false' } : {}),
  });
}

if (e.PIECE === 'realtime' || e.PIECE === 'collab') {
  Object.assign(config.vars, {
    ALLOWED_ORIGINS: origins,
    DO_LOCATION_HINT: e.LOCATION_HINT,
  });
}

if (e.PIECE === 'scheduler' && e.ENVIRONMENT !== 'production') {
  // Staging uses the production database: never purge from it
  delete config.triggers;
}

if (e.HOST_NAME) {
  config.routes = [{ pattern: e.HOST_NAME, custom_domain: true }];
}

fs.writeFileSync('wrangler.generated.jsonc', JSON.stringify(config, null, 2));

const secrets = {};

for (const line of fs.readFileSync(e.ENV_FILE, 'utf8').split(/\r?\n/)) {
  const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);

  if (match == null) continue;

  if (secretPatterns.some((pattern) => pattern.test(match[1]))) {
    secrets[match[1]] = match[2].replace(/^"(.*)"$/, '$1');
  }
}

fs.writeFileSync(e.SECRETS_OUT, JSON.stringify(secrets), { mode: 0o600 });
console.log(`${e.PIECE}: ${Object.keys(secrets).length} secrets`);
