import { required } from '@stdlib/misc';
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

/** Off unless the secret key is set, as in development, tests and self-hosting */
export function isTurnstileEnabled() {
  return (process.env.TURNSTILE_SECRET_KEY ?? '') !== '';
}

export async function verifyTurnstile(
  token: string | undefined,
  clientIp: string,
): Promise<TurnstileResult> {
  if (token == null || token === '') {
    return 'failed';
  }

  const secret = required(
    process.env.TURNSTILE_SECRET_KEY,
    'the TURNSTILE_SECRET_KEY variable',
  );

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
