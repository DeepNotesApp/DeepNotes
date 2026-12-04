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
    'MAILJET_API_KEY',
    'MAILJET_API_SECRET',
    'BREVO_API_KEY',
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
    'POSTGRES_HOST',
    'POSTGRES_PORT',
    'POSTGRES_USER',
    'POSTGRES_PASSWORD',
    'POSTGRES_DATABASE',
  ],
};

export const allSecretNames = [...new Set(Object.values(secretNamesByPiece).flat())];

// Sent when set (CI: a repository secret of the same name, empty or missing
// means unset), never required: the email key fallback is only used while the
// key is replaced, and Amazon SES is used (first) only when its first three
// values are all set.
export const optionalSecretNamesByPiece = {
  app: [
    'USER_EMAIL_ENCRYPTION_KEY_FALLBACK',
    'SES_REGION',
    'SES_ACCESS_KEY_ID',
    'SES_SECRET_ACCESS_KEY',
    'SES_CONFIGURATION_SET',
  ],
  realtime: ['USER_EMAIL_ENCRYPTION_KEY_FALLBACK'],
  scheduler: ['USER_EMAIL_ENCRYPTION_KEY_FALLBACK'],
};

export const allOptionalSecretNames = [
  ...new Set(Object.values(optionalSecretNamesByPiece).flat()),
];
