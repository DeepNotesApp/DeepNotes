const field = (value: unknown, name: string): unknown =>
  typeof value === 'object' && value != null
    ? (value as Record<string, unknown>)[name]
    : undefined;

/** What to tell the user about something that was thrown. */
export function errorMessage(error: unknown): string {
  if (typeof error === 'string') {
    return error;
  }

  // An HTTP client puts what the server said under `response.data`
  const data = field(field(error, 'response'), 'data');
  const errors = field(data, 'errors');

  const message = [
    Array.isArray(errors) ? field(errors[0], 'message') : undefined,
    field(data, 'message'),
    field(error, 'message'),
  ].find((candidate) => typeof candidate === 'string');

  return typeof message === 'string' ? message : 'An error has occurred.';
}
