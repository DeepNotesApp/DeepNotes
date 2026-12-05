import { MAIL_FROM } from './from';
import type { MailOptions } from './index';
import { renderMail } from './layout';

// The wording of the mails the app sends. The design is in layout.ts

type Content = Omit<MailOptions, 'to'>;

export function registrationMail(link: string): Content {
  const title = 'Complete your registration';

  return {
    from: MAIL_FROM,
    subject: title,
    ...renderMail({
      title,
      preheader: 'Verify your email address to start using DeepNotes.',
      blocks: [
        {
          type: 'paragraph',
          text: 'Welcome to DeepNotes! Verify your email address to finish creating your account.',
        },
        { type: 'button', label: 'Verify email address', href: link },
        {
          type: 'note',
          text: 'The link expires in 1 hour. If the button does not work, copy this address into your browser:',
          link: { label: link, href: link },
        },
      ],
      reason:
        "You're receiving this because this email address was used to create a DeepNotes account. If that wasn't you, you can ignore this mail.",
    }),
  };
}

export function emailChangeMail(code: string): Content {
  const title = 'Verify your email address';

  return {
    from: MAIL_FROM,
    subject: title,
    ...renderMail({
      title,
      preheader: `Your verification code is ${code}.`,
      blocks: [
        {
          type: 'paragraph',
          text: 'Use the following code to verify your new email address:',
        },
        { type: 'code', code },
        {
          type: 'callout',
          text: 'If you did not request this change, you can safely ignore this mail. Your account stays as it is.',
        },
      ],
      reason:
        "You're receiving this because this address was entered as the new email of a DeepNotes account.",
    }),
  };
}

export function testMail(): Content {
  const title = 'Amazon SES test mail';

  return {
    from: MAIL_FROM,
    subject: title,
    ...renderMail({
      title,
      blocks: [
        {
          type: 'paragraph',
          text: 'If you can read this, DeepNotes can send mail through Amazon SES.',
        },
      ],
      reason: 'This is a test sent by a DeepNotes administrator.',
    }),
  };
}

/** Everything but `from` is untrusted text: the layout never reads it as markup */
export function feedbackMail(input: {
  id: string;
  from: string;
  message: string;
  replyEmail?: string;
  pagePath?: string;
  userAgent?: string;
}): Content {
  const title = 'DeepNotes feedback';

  const details = [
    `Reply to: ${input.replyEmail ?? 'not given'}`,
    input.pagePath != null ? `Page: ${input.pagePath}` : null,
    input.userAgent != null ? `Browser: ${input.userAgent}` : null,
    `Stored as feedback #${input.id}`,
  ].filter((line): line is string => line != null);

  return {
    from: MAIL_FROM,
    subject: title,
    ...renderMail({
      title,
      preheader: input.message.slice(0, 100),
      blocks: [
        { type: 'paragraph', text: `${input.from} sent feedback:` },
        { type: 'message', text: input.message },
        ...details.map((text) => ({ type: 'paragraph' as const, text })),
      ],
      reason: 'Sent from the feedback form in DeepNotes.',
    }),
  };
}

/** `excerpt` and `response` are untrusted text */
export function feedbackReviewedMail(input: {
  excerpt: string;
  response?: string;
}): Content {
  const title = 'We read your feedback';

  return {
    from: MAIL_FROM,
    subject: title,
    ...renderMail({
      title,
      preheader: 'Thank you for helping to improve DeepNotes.',
      blocks: [
        {
          type: 'paragraph',
          text: 'Thank you for your feedback. We have read it, and it helps us decide what to improve in DeepNotes.',
        },
        { type: 'message', text: input.excerpt },
        ...(input.response != null
          ? [
              { type: 'paragraph' as const, text: 'Our answer:' },
              { type: 'message' as const, text: input.response },
            ]
          : []),
      ],
      reason:
        'You are receiving this because you sent feedback from DeepNotes and gave this address, or sent it while signed in to this account. This is the only mail we send about it.',
    }),
  };
}
