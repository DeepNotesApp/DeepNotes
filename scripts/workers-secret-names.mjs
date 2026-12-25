// The variables each Worker receives as secrets. Every name must exist as an
// environment variable (CI: a repository secret of the same name) or the deploy fails.
export const secretNamesByPiece = {
  app: [
    'ACCESS_SECRET',
    'REFRESH_SECRET',
    'EMAIL_CASE_SENSITIVITY_EXCEPTIONS',
    'USER_EMAIL_ENCRYPTION_KEY',
    'USER_EMAIL_SECRET',
    'USER_REHASHED_LOGIN_HASH_ENCRYPTION_KEY',
    'USER_AUTHENTICATOR_SECRET_ENCRYPTION_KEY',
    'USER_RECOVERY_CODES_ENCRYPTION_KEY',
    'GROUP_REHASHED_PASSWORD_HASH_ENCRYPTION_KEY',
    'SES_REGION',
    'SES_ACCESS_KEY_ID',
    'SES_SECRET_ACCESS_KEY',
    'STRIPE_SECRET_KEY',
    'STRIPE_WEBHOOK_SECRET',
    'STRIPE_MONTHLY_PRICE_ID',
    'STRIPE_YEARLY_PRICE_ID',
  ],
  realtime: [
    'ACCESS_SECRET',
    'EMAIL_CASE_SENSITIVITY_EXCEPTIONS',
    'USER_EMAIL_ENCRYPTION_KEY',
    'USER_EMAIL_SECRET',
    'POSTGRES_HOST',
    'POSTGRES_PORT',
    'POSTGRES_USER',
    'POSTGRES_PASSWORD',
    'POSTGRES_DATABASE',
  ],
  collab: [
    'ACCESS_SECRET',
    'POSTGRES_HOST',
    'POSTGRES_PORT',
    'POSTGRES_USER',
    'POSTGRES_PASSWORD',
    'POSTGRES_DATABASE',
  ],
  scheduler: [
    'ACCESS_SECRET',
    'EMAIL_CASE_SENSITIVITY_EXCEPTIONS',
    'USER_EMAIL_ENCRYPTION_KEY',
    'USER_EMAIL_SECRET',
    'USER_REHASHED_LOGIN_HASH_ENCRYPTION_KEY',
    'USER_AUTHENTICATOR_SECRET_ENCRYPTION_KEY',
    'USER_RECOVERY_CODES_ENCRYPTION_KEY',
    'GROUP_REHASHED_PASSWORD_HASH_ENCRYPTION_KEY',
    'SES_REGION',
    'SES_ACCESS_KEY_ID',
    'SES_SECRET_ACCESS_KEY',
    // Deleting an account ends its subscription
    'STRIPE_SECRET_KEY',
    'POSTGRES_HOST',
    'POSTGRES_PORT',
    'POSTGRES_USER',
    'POSTGRES_PASSWORD',
    'POSTGRES_DATABASE',
  ],
};

export const allSecretNames = [
  ...new Set(Object.values(secretNamesByPiece).flat()),
];

// Sent when set (CI: a repository secret of the same name, empty or missing
// means unset), never required: the email key fallback is only used while the
// key is replaced, and the SES configuration set is optional.
export const optionalSecretNamesByPiece = {
  app: [
    'USER_EMAIL_ENCRYPTION_KEY_FALLBACK',
    'SES_CONFIGURATION_SET',
    'TURNSTILE_SECRET_KEY',
  ],
  realtime: ['USER_EMAIL_ENCRYPTION_KEY_FALLBACK'],
  scheduler: [
    'USER_EMAIL_ENCRYPTION_KEY_FALLBACK',
    'SES_CONFIGURATION_SET',
    'FEEDBACK_DIGEST_TO',
    'HEALTHCHECK_HOURLY_URL',
    'HEALTHCHECK_DAILY_URL',
  ],
  // Built into the client, not sent to a Worker; listed so that .env.prod has it
  client: ['TURNSTILE_SITE_KEY'],
};

export const allOptionalSecretNames = [
  ...new Set(Object.values(optionalSecretNamesByPiece).flat()),
];
