/** Where the mail clients put what went wrong. */
interface MailFailure {
  status?: unknown;
  statusCode?: unknown;
  message?: unknown;
  response?: {
    status?: unknown;
    body?: { message?: unknown; ErrorMessage?: unknown };
  };
}

/**
 * What a mail provider answered, without the recipient's address: it ends up in
 * the logs.
 */
export function describeMailError(error: unknown) {
  const failure = error as MailFailure | null | undefined;

  const status =
    failure?.status ?? failure?.statusCode ?? failure?.response?.status ?? '';

  const body = failure?.response?.body;

  const message =
    body?.message ??
    body?.ErrorMessage ??
    failure?.message ??
    String(error ?? 'Unknown error');

  return `${status} ${message}`
    .replace(/[^\s<>"'(),:;]+@[^\s<>"'(),:;]+/g, '[email]')
    .trim()
    .slice(0, 500);
}
