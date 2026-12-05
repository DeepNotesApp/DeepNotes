import { describe, expect, it } from 'vitest';

import { escapeHtml, renderMail } from '../src/layout';
import { emailChangeMail, registrationMail, testMail } from '../src/mails';

describe('mail layout', () => {
  it('escapes everything it is given', () => {
    const { html, text } = renderMail({
      title: '<script>x</script>',
      preheader: '"quoted"',
      blocks: [
        { type: 'paragraph', text: 'a <b>&</b> c' },
        { type: 'code', code: '<1>' },
      ],
      reason: "<i>it's</i>",
    });

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>&</b>');
    expect(html).not.toContain('<i>');
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');
    expect(text).toContain('a <b>&</b> c'); // plain text is not HTML
  });

  it('refuses links that are not http(s)', () => {
    for (const href of ['javascript:alert(1)', 'data:text/html,x', '//x.com']) {
      expect(() =>
        renderMail({
          title: 't',
          blocks: [{ type: 'button', label: 'x', href }],
          reason: 'r',
        }),
      ).toThrow();
    }
  });

  it('keeps links with quotes from breaking out of the attribute', () => {
    const { html } = renderMail({
      title: 't',
      blocks: [
        { type: 'button', label: 'x', href: 'https://a.com/"onclick="x' },
      ],
      reason: 'r',
    });

    expect(html).not.toContain('"onclick=');
    expect(escapeHtml(`"'<>&`)).toBe('&quot;&#39;&lt;&gt;&amp;');
  });

  it('has a plain text version with the same links and code', () => {
    const registration = registrationMail(
      'https://deepnotes.app/verify-email/abc',
    );
    const change = emailChangeMail('012345');

    expect(registration.text).toContain(
      'https://deepnotes.app/verify-email/abc',
    );
    expect(registration.html).toContain(
      'href="https://deepnotes.app/verify-email/abc"',
    );
    expect(registration.html).toContain('<table');
    expect(change.text).toContain('012345');
    expect(change.html).toContain('012345');
    expect(testMail().subject).toBe('Amazon SES test mail');
  });
});

describe('feedback mail', () => {
  it('shows the message as text with its line breaks', async () => {
    const { feedbackMail } = await import('../src/mails');
    const mail = feedbackMail({
      id: '7',
      from: 'A visitor',
      message: '<b>hi</b>\nsecond line',
      replyEmail: 'a@example.test',
      pagePath: '/pages/<x>',
    });

    expect(mail.html).toContain('white-space: pre-wrap');
    expect(mail.html).toContain('&lt;b&gt;hi&lt;/b&gt;\nsecond line');
    expect(mail.text).toContain('<b>hi</b>\nsecond line');
    expect(mail.text).toContain('Reply to: a@example.test');
    expect(mail.text).toContain('feedback #7');
    expect(mail.html).toContain('/pages/&lt;x&gt;');
  });
});

describe('feedback reviewed mail', () => {
  it('quotes the feedback and the answer as text, never as markup', async () => {
    const { feedbackReviewedMail } = await import('../src/mails');
    const mail = feedbackReviewedMail({
      excerpt: '<i>my idea</i>',
      response: 'Done & shipped',
    });

    expect(mail.subject).toBe('We read your feedback');
    expect(mail.html).toContain('&lt;i&gt;my idea&lt;/i&gt;');
    expect(mail.html).not.toContain('<i>my idea');
    expect(mail.html).toContain('Done &amp; shipped');
    expect(mail.text).toContain('Our answer:');
  });

  it('has no answer section when there is no answer', async () => {
    const { feedbackReviewedMail } = await import('../src/mails');

    expect(feedbackReviewedMail({ excerpt: 'x' }).text).not.toContain(
      'Our answer:',
    );
  });
});
