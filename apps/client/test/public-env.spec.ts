// Needs the shared packages to be built (pnpm run repo:build)
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// The config is an ES module that imports Quasar's wrapper, which only exists
// inside Quasar's own build: here it just returns the function it is given.
vi.mock('#q-app/wrappers', () => ({
  defineConfig: (configure: unknown) => configure,
}));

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

  it('include public addresses but no secrets', async () => {
    // Imported here, after the variables above are set, because the config
    // reads them when it loads
    const { default: configure } = await import('../quasar.config.js');
    const { env } = configure({ mode: { ssr: true } }).build;

    expect(env.APP_SERVER_URL).toBe('https://app.example.com/trpc');
    expect(JSON.stringify(env)).not.toContain('canary');
  });
});
