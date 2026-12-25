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
  'POSTGRES_PASSWORD',
  'SES_SECRET_ACCESS_KEY',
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

  // Imported when the variables above are set, because the config reads them
  const defineOf = async (command: 'build' | 'serve', isSsrBuild = false) => {
    const { default: configure } = await import('../vite.config');

    return configure({ command, isSsrBuild, mode: '' }).define as Record<
      string,
      string
    >;
  };

  it('include public addresses but no secrets', async () => {
    for (const define of [
      await defineOf('build'),
      await defineOf('build', true),
      await defineOf('serve'),
    ]) {
      expect(define['process.env.APP_SERVER_URL']).toBe(
        '"https://app.example.com/trpc"',
      );
      expect(JSON.stringify(define)).not.toContain('canary');
    }
  });

  it('say where the code runs', async () => {
    const client = await defineOf('build');
    const server = await defineOf('build', true);

    expect(client['process.env.CLIENT']).toBe('true');
    expect(client['process.env.SERVER']).toBe('false');
    expect(server['process.env.CLIENT']).toBe('false');
    expect(server['process.env.SERVER']).toBe('true');

    // A browser has no `process`: a name that is not listed is undefined
    expect(client['process.env']).toBe('{}');
  });

  it('turn development off in a production build, and on in the dev server', async () => {
    vi.stubEnv('DEV', '');

    expect((await defineOf('build'))['process.env.DEV']).toBe('""');
    expect((await defineOf('serve'))['process.env.DEV']).toBe('"true"');
    expect((await defineOf('serve'))['process.env.PROD']).toBe('false');
  });
});
