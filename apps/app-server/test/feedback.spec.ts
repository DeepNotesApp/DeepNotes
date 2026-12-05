import { beforeEach, describe, expect, it, vi } from 'vitest';

const sendMail = vi.fn(async (_opts: any) => {});

vi.mock('@deeplib/mail', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@deeplib/mail')>()),
  MAIL_FROM: { name: 'DeepNotes', email: 'contact@example.test' },
  sendMail: (opts: any) => sendMail(opts),
}));

const IP = '203.0.113.9';

// Importing the procedure loads modules that read their secrets right away
const secret = (fill: number) => Buffer.alloc(32, fill).toString('base64');
for (const [index, name] of [
  'ACCESS_SECRET',
  'REFRESH_SECRET',
  'USER_REHASHED_LOGIN_HASH_ENCRYPTION_KEY',
  'GROUP_REHASHED_PASSWORD_HASH_ENCRYPTION_KEY',
  'USER_AUTHENTICATOR_SECRET_ENCRYPTION_KEY',
  'USER_RECOVERY_CODES_ENCRYPTION_KEY',
  'USER_EMAIL_ENCRYPTION_KEY',
  'USER_EMAIL_SECRET',
].entries()) {
  vi.stubEnv(name, secret(index + 1));
}

async function run(
  message: string,
  { count = 1, userId }: { count?: number; userId?: string } = {},
) {
  const hit = vi.fn(async () => count);
  const ctx = {
    userId,
    rateLimits: { hit },
    req: { headers: {}, socket: { remoteAddress: IP } },
  };

  const { sendFeedback } = await import('../src/trpc/api/feedback/send');

  return { hit, result: sendFeedback({ ctx, input: { message } } as any) };
}

describe('sending feedback', () => {
  beforeEach(() => {
    sendMail.mockClear();
    vi.stubEnv('SEND_EMAILS', 'true');
  });

  it('mails the message to the owner', async () => {
    const { hit, result } = await run('Great app', { userId: 'u1' });

    await result;

    expect(hit).toHaveBeenCalledWith('feedback:user:u1', 3600);
    expect(sendMail).toHaveBeenCalledOnce();
    expect(sendMail.mock.calls[0][0]).toMatchObject({
      to: ['contact@example.test'],
      text: expect.stringContaining('Great app'),
    });
  });

  it('limits visitors by network address', async () => {
    const { hit, result } = await run('hello');

    await result;

    expect(hit).toHaveBeenCalledWith(`feedback:ip:${IP}`, 3600);
  });

  it('never lets the message be read as markup', async () => {
    const { result } = await run('<img src=x onerror=alert(1)> & "q"');

    await result;

    const { html } = sendMail.mock.calls[0][0];

    expect(html).not.toContain('<img src=x');
    expect(html).toContain(
      '&lt;img src=x onerror=alert(1)&gt; &amp; &quot;q&quot;',
    );
  });

  it('is refused, and nothing is mailed, over the limit', async () => {
    const { result } = await run('spam', { count: 6 });

    await expect(result).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS' });
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('is not mailed when emails are turned off', async () => {
    vi.stubEnv('SEND_EMAILS', 'false');

    const { result } = await run('dev message');

    await result;

    expect(sendMail).not.toHaveBeenCalled();
  });
});
