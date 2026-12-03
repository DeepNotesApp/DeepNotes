import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { sendMail } from '../src';
import { describeMailError } from '../src/describe-error';
import { htmlToText } from '../src/html-to-text';

const mail = {
  from: { name: 'DeepNotes', email: 'account@example.com' },
  to: ['someone@example.com'],
  subject: 'Subject',
  html: 'Hello<br/><a href="https://example.com/x">https://example.com/x</a>',
};

describe('sendMail', () => {
  const fetch = vi.fn();

  // Which provider received each request
  const hosts = () =>
    fetch.mock.calls.map((call) => new URL(call[0].url ?? call[0]).hostname);

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', fetch);

    for (const name of [
      'BREVO_API_KEY',
      'MAILJET_API_KEY',
      'MAILJET_API_SECRET',
      'SES_REGION',
      'SES_ACCESS_KEY_ID',
      'SES_SECRET_ACCESS_KEY',
      'SES_CONFIGURATION_SET',
      'DEV',
    ]) {
      vi.stubEnv(name, '');
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const configureSes = () => {
    vi.stubEnv('SES_REGION', 'eu-west-1');
    vi.stubEnv('SES_ACCESS_KEY_ID', 'AKIAEXAMPLE');
    vi.stubEnv('SES_SECRET_ACCESS_KEY', 'secret');
  };

  it('fails when no provider is configured', async () => {
    await expect(sendMail(mail)).rejects.toThrow('Failed to send mail.');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends Brevo the mail through its API', async () => {
    vi.stubEnv('BREVO_API_KEY', 'brevo-key');
    fetch.mockResolvedValue(new Response('{}'));

    await sendMail({ ...mail, text: 'Own text' });

    const [url, init] = fetch.mock.calls[0];

    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.headers['api-key']).toBe('brevo-key');
    expect(JSON.parse(init.body)).toEqual({
      sender: { name: 'DeepNotes', email: 'account@example.com' },
      to: [{ email: 'someone@example.com' }],
      subject: 'Subject',
      htmlContent: mail.html,
      textContent: 'Own text',
    });
  });

  it('sends Mailjet the mail through its API', async () => {
    vi.stubEnv('MAILJET_API_KEY', 'key');
    vi.stubEnv('MAILJET_API_SECRET', 'secret');
    fetch.mockResolvedValue(new Response('{}'));

    await sendMail(mail);

    const [url, init] = fetch.mock.calls[0];

    expect(url).toBe('https://api.mailjet.com/v3.1/send');
    expect(init.headers.Authorization).toBe(`Basic ${btoa('key:secret')}`);
    expect(JSON.parse(init.body)).toEqual({
      Messages: [
        {
          From: { Name: 'DeepNotes', Email: 'account@example.com' },
          To: [{ Email: 'someone@example.com' }],
          Subject: 'Subject',
          HTMLPart: mail.html,
        },
      ],
    });
  });

  it('falls back to another provider', async () => {
    vi.stubEnv('BREVO_API_KEY', 'key');
    vi.stubEnv('MAILJET_API_KEY', 'key');
    vi.stubEnv('MAILJET_API_SECRET', 'secret');
    fetch.mockImplementation(async (url: string) =>
      url.includes('brevo')
        ? new Response('{"message":"down"}', { status: 503 })
        : new Response('{}'),
    );

    for (let i = 0; i < 20; i++) await sendMail(mail);

    expect(hosts().filter((host) => host === 'api.mailjet.com')).toHaveLength(
      20,
    );
  });

  it('sends a signed request to Amazon SES first', async () => {
    configureSes();
    vi.stubEnv('BREVO_API_KEY', 'key');
    fetch.mockResolvedValue(new Response('{"MessageId":"1"}'));

    await sendMail(mail);

    expect(hosts()).toEqual(['email.eu-west-1.amazonaws.com']);

    const request: Request = fetch.mock.calls[0][0];

    expect(request.url).toBe(
      'https://email.eu-west-1.amazonaws.com/v2/email/outbound-emails',
    );
    expect(request.headers.get('authorization')).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIAEXAMPLE\/\d{8}\/eu-west-1\/ses\/aws4_request,/,
    );
    await expect(request.json()).resolves.toEqual({
      FromEmailAddress: '"DeepNotes" <account@example.com>',
      Destination: { ToAddresses: ['someone@example.com'] },
      Content: {
        Simple: {
          Subject: { Data: 'Subject', Charset: 'UTF-8' },
          Body: {
            Html: { Data: mail.html, Charset: 'UTF-8' },
            Text: { Data: 'Hello\nhttps://example.com/x', Charset: 'UTF-8' },
          },
        },
      },
    });
  });

  it('falls back when Amazon SES rejects the mail', async () => {
    configureSes();
    vi.stubEnv('BREVO_API_KEY', 'key');
    fetch.mockImplementation(async (url: any) =>
      String(url.url ?? url).includes('amazonaws')
        ? new Response('{"message":"Email address is not verified."}', {
            status: 400,
          })
        : new Response('{}'),
    );

    await sendMail(mail);

    expect(hosts()).toEqual([
      'email.eu-west-1.amazonaws.com',
      'api.brevo.com',
    ]);
  });

  it('sends the plain text version that the mail provides', async () => {
    vi.stubEnv('SES_REGION', 'us-east-1');
    vi.stubEnv('SES_ACCESS_KEY_ID', 'id');
    vi.stubEnv('SES_SECRET_ACCESS_KEY', 'secret');
    fetch.mockResolvedValue(new Response('{}'));

    await sendMail({ ...mail, text: 'Own text' });

    const body = await fetch.mock.calls[0][0].json();

    expect(body.Content.Simple.Body.Text.Data).toBe('Own text');
  });
});

describe('describeMailError', () => {
  it('keeps the status and reason, without addresses', () => {
    expect(
      describeMailError({
        status: 400,
        response: { body: { message: 'someone@example.com is not valid' } },
      }),
    ).toBe('400 [email] is not valid');
    expect(describeMailError(new Error('Rejected: <a.b+c@mail.co>'))).toBe(
      'Rejected: <[email]>',
    );
  });
});

describe('htmlToText', () => {
  it('keeps link targets and line breaks', () => {
    expect(
      htmlToText(`
        Use this code: <b>123</b>.<br/>
        <a href="https://example.com">Open</a>
      `),
    ).toBe('Use this code: 123.\nOpen (https://example.com)');
  });
});
