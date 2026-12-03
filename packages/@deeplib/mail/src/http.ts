// Mails are sent while a database transaction is open, so don't wait forever
export const MAIL_TIMEOUT = 10 * 1000;

/** POSTs JSON, and throws an error that carries the status when it fails. */
export async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    signal: AbortSignal.timeout(MAIL_TIMEOUT),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw Object.assign(new Error(await response.text()), {
      status: response.status,
    });
  }
}
