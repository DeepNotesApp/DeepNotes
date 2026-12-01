/**
 * What a mail provider answered, without the recipient's address: it ends up in
 * the logs.
 */
export function describeMailError(error: any) {
  const status =
    error?.status ?? error?.statusCode ?? error?.response?.status ?? '';

  const body = error?.response?.body;

  const message =
    body?.message ??
    body?.ErrorMessage ??
    error?.message ??
    String(error ?? 'Unknown error');

  return `${status} ${message}`
    .replace(/[^\s<>"'(),:;]+@[^\s<>"'(),:;]+/g, '[email]')
    .trim()
    .slice(0, 500);
}
