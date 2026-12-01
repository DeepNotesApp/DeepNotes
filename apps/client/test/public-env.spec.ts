// Needs the shared packages to be built (pnpm run repo:build)
import { createRequire } from 'module';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const SECRETS = [
  'ACCESS_SECRET',
  'REFRESH_SECRET',
  'USER_EMAIL_SECRET',
  'USER_EMAIL_ENCRYPTION_KEY',
  'USER_REHASHED_LOGIN_HASH_ENCRYPTION_KEY',
  'USER_AUTHENTICATOR_SECRET_ENCRYPTION_KEY',
  'USER_RECOVERY_CODES_ENCRYPTION_KEY',
  'GROUP_REHASHED_PASSWORD_HASH_ENCRYPTION_KEY',
  'EMAIL_CASE_SENSITIVITY_EXCEPTIONS',
  'KEYDB_PASSWORD',
  'POSTGRES_PASSWORD',
  'SES_SECRET_ACCESS_KEY',
  'BREVO_API_KEY',
  'MAILJET_API_SECRET',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'REVENUECAT_WEBHOOK_SECRET',
  'SOMETHING_ADDED_LATER',
];

describe('settings built into the web client', () => {
  beforeAll(() => {
    for (const name of SECRETS) vi.stubEnv(name, `canary-${name}`);
    vi.stubEnv('APP_SERVER_URL', 'https://app.example.com/trpc');
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it('include public addresses but no secrets', () => {
    const require = createRequire(path.resolve(__dirname, '../package.json'));
    const configure = require('./quasar.config.js');
    const { env } = configure({ mode: { ssr: true } }).build;

    expect(env.APP_SERVER_URL).toBe('https://app.example.com/trpc');
    expect(JSON.stringify(env)).not.toContain('canary');
  });
});
