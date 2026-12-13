/** A monitor that is down must not fail, or hold up, the job it watches */
const PING_TIMEOUT_MS = 10_000;

async function ping(url: string) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(PING_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.warn(`Heartbeat ping answered ${response.status}.`);
    }
  } catch (error) {
    console.warn('Heartbeat ping failed:', error);
  }
}

/**
 * Runs a job and reports how it went to a heartbeat monitor (Healthchecks.io),
 * which alerts on a failure and on silence. Without a URL it only runs the job.
 */
export async function withHeartbeat(
  url: string | undefined,
  job: () => Promise<void>,
) {
  try {
    await job();
  } catch (error) {
    if (url) await ping(`${url}/fail`);

    throw error;
  }

  if (url) await ping(url);
}
