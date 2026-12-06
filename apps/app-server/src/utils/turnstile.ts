// Cloudflare Turnstile tells people from bots without a puzzle. The browser
// gets a one-use token from the widget, and only Cloudflare can say whether it
// is genuine, so the server asks it.
// https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

export type TurnstileResult =
  /** The check passed */
  | 'passed'
  /** There is no token, or Cloudflare refused it (a bot, or an old token) */
  | 'failed'
  /** Cloudflare could not be asked, so nothing is known */
  | 'unavailable';

/**
 * The secret key, which is what turns the check on: without it (development,
 * tests, self-hosting) there is no check, and nothing to verify with.
 */
export function turnstileSecret(): string | undefined {
  return process.env.TURNSTILE_SECRET_KEY || undefined;
}

export async function verifyTurnstile(input: {
  secret: string;
  token: string | undefined;
  clientIp: string;
}): Promise<TurnstileResult> {
  const { secret, token, clientIp } = input;

  if (token == null || token === '') {
    return 'failed';
  }

  try {
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      body: new URLSearchParams({
        secret,
        response: token,
        remoteip: clientIp,
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      return 'unavailable';
    }

    const result = (await response.json()) as {
      success?: boolean;
      'error-codes'?: string[];
    };

    if (result.success === true) {
      return 'passed';
    }

    // Our own mistakes (a wrong secret, a malformed request) are not the
    // visitor's: they must not look like a bot, and must be noticed
    const codes = result['error-codes'] ?? [];

    return codes.some((code) =>
      ['missing-input-secret', 'invalid-input-secret', 'bad-request'].includes(
        code,
      ),
    )
      ? 'unavailable'
      : 'failed';
  } catch {
    return 'unavailable';
  }
}
