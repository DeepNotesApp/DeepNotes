// The one design shared by every mail DeepNotes sends. Mail programs need
// tables and inline styles, so the markup is spelled out here, once. Callers
// describe the content and get the HTML and the plain text from the same data.

export const SITE = 'https://deepnotes.app';

/** A mail's content. All strings are plain text: the layout escapes them */
export interface MailLayout {
  title: string;
  /** The preview some mail programs show next to the subject */
  preheader?: string;
  blocks: MailBlock[];
  /** Why the recipient is getting this mail. Shown below the card */
  reason: string;
}

export type MailBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'button'; label: string; href: string }
  /** A short value to type somewhere, such as a verification code */
  | { type: 'code'; code: string }
  /** Text written by someone else, shown as a quote with its line breaks */
  | { type: 'message'; text: string }
  | { type: 'callout'; title?: string; text: string }
  | { type: 'steps'; title: string; steps: { title: string; text: string }[] }
  /** A small line below a divider */
  | { type: 'note'; text: string; link?: { label: string; href: string } };

const COLORS = {
  page: '#eef1f5',
  header: '#181818',
  card: '#ffffff',
  primary: '#006dd2',
  primaryTint: '#e5f1fc',
  calloutBackground: '#f2f8fe',
  heading: '#181c23',
  body: '#3d4450',
  muted: '#6b7380',
  divider: '#e6e9ee',
};

const FONT =
  "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;";

const PARAGRAPH = `margin: 0; ${FONT} font-size: 16px; line-height: 24px; color: ${COLORS.body};`;

export function escapeHtml(text: string) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Only web links go into a mail: nothing like javascript: */
function safeHref(href: string) {
  if (!/^https?:\/\//i.test(href)) {
    throw new Error('Mail links must be http(s).');
  }

  return escapeHtml(href);
}

function renderBlock(block: MailBlock) {
  switch (block.type) {
    case 'paragraph':
      return `<p style="${PARAGRAPH} margin-bottom: 16px;">${escapeHtml(
        block.text,
      )}</p>`;

    case 'button':
      return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 10px 0 26px 0;">
                <tr>
                  <td bgcolor="${COLORS.primary}" style="border-radius: 8px;">
                    <a href="${safeHref(
                      block.href,
                    )}" style="display: inline-block; padding: 13px 28px; ${FONT} font-size: 16px; font-weight: 600; color: #ffffff; text-decoration: none;">${escapeHtml(
                      block.label,
                    )}</a>
                  </td>
                </tr>
              </table>`;

    case 'code':
      return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 10px 0 26px 0;">
                <tr>
                  <td bgcolor="${
                    COLORS.calloutBackground
                  }" style="border: 1px solid ${
                    COLORS.primaryTint
                  }; border-radius: 8px; padding: 14px 28px; font-family: 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace; font-size: 30px; line-height: 36px; font-weight: 700; letter-spacing: 8px; color: ${
                    COLORS.heading
                  };">${escapeHtml(block.code)}</td>
                </tr>
              </table>`;

    case 'message':
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 26px 0;">
                <tr>
                  <td bgcolor="#f6f7f9" style="border-left: 4px solid ${
                    COLORS.divider
                  }; border-radius: 6px; padding: 14px 18px; ${FONT} font-size: 15px; line-height: 23px; color: ${
                    COLORS.heading
                  }; white-space: pre-wrap;">${escapeHtml(block.text)}</td>
                </tr>
              </table>`;

    case 'callout':
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 30px 0;">
                <tr>
                  <td bgcolor="${
                    COLORS.calloutBackground
                  }" style="border-left: 4px solid ${
                    COLORS.primary
                  }; border-radius: 6px; padding: 14px 18px;">
                    <p style="${PARAGRAPH} font-size: 15px;">${
                      block.title ? `<b>${escapeHtml(block.title)}</b><br>` : ''
                    }${escapeHtml(block.text)}</p>
                  </td>
                </tr>
              </table>`;

    case 'steps':
      return `<h2 style="margin: 0 0 18px 0; ${FONT} font-size: 18px; line-height: 24px; color: ${
        COLORS.heading
      };">${escapeHtml(block.title)}</h2>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${block.steps
                .map(
                  (step, index) => `
                <tr>
                  <td width="44" valign="top" style="padding: 0 0 20px 0;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td width="30" height="30" align="center" valign="middle" bgcolor="${
                          COLORS.primaryTint
                        }" style="border-radius: 15px; ${FONT} font-size: 14px; font-weight: 700; color: ${
                          COLORS.primary
                        };">${index + 1}</td>
                      </tr>
                    </table>
                  </td>
                  <td valign="top" style="padding: 3px 0 20px 0;">
                    <p style="${PARAGRAPH} font-weight: 600; color: ${
                      COLORS.heading
                    };">${escapeHtml(step.title)}</p>
                    <p style="${PARAGRAPH} font-size: 15px; line-height: 23px;">${escapeHtml(
                      step.text,
                    )}</p>
                  </td>
                </tr>`,
                )
                .join('')}
              </table>`;

    case 'note':
      return `<p style="${PARAGRAPH} font-size: 14px; border-top: 1px solid ${
        COLORS.divider
      }; padding: 20px 0 8px 0; margin-top: 8px;">${escapeHtml(block.text)}${
        block.link
          ? ` <a href="${safeHref(block.link.href)}" style="color: ${
              COLORS.primary
            };">${escapeHtml(block.link.label)}</a>`
          : ''
      }</p>`;
  }
}

function renderBlockText(block: MailBlock) {
  switch (block.type) {
    case 'paragraph':
      return block.text;
    case 'button':
      return `${block.label}: ${block.href}`;
    case 'code':
      return block.code;
    case 'message':
      return block.text;
    case 'callout':
      return block.title ? `${block.title} ${block.text}` : block.text;
    case 'steps':
      return `${block.title}:\n\n${block.steps
        .map((step, index) => `${index + 1}. ${step.title}. ${step.text}`)
        .join('\n')}`;
    case 'note':
      return block.link
        ? `${block.text} ${block.link.label}: ${block.link.href}`
        : block.text;
  }
}

export function renderMail(layout: MailLayout): { html: string; text: string } {
  const title = escapeHtml(layout.title);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${COLORS.page};">${
    layout.preheader
      ? `
  <div style="display: none; max-height: 0; overflow: hidden;">${escapeHtml(
    layout.preheader,
  )}</div>`
      : ''
  }
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${
    COLORS.page
  }">
    <tr>
      <td align="center" style="padding: 32px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px;">
          <tr>
            <td align="center" bgcolor="${
              COLORS.header
            }" style="border-radius: 14px 14px 0 0; padding: 32px 24px 28px 24px;">
              <img src="${SITE}/icons/white-logo-transparent.png" width="72" height="72" alt="" style="display: block; border: 0;">
              <p style="margin: 12px 0 0 0; ${FONT} font-size: 22px; font-weight: 700; color: #ffffff;">DeepNotes</p>
            </td>
          </tr>
          <tr>
            <td bgcolor="${
              COLORS.card
            }" style="border-radius: 0 0 14px 14px; padding: 36px 32px 16px 32px;">
              <h1 style="margin: 0 0 14px 0; ${FONT} font-size: 26px; line-height: 32px; color: ${
                COLORS.heading
              };">${title}</h1>
              ${layout.blocks.map(renderBlock).join('\n              ')}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding: 20px 24px 0 24px;">
              <p style="margin: 0; ${FONT} font-size: 12px; line-height: 18px; color: ${
                COLORS.muted
              };">${escapeHtml(layout.reason)}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

  const text = [
    layout.title,
    ...layout.blocks.map(renderBlockText),
    layout.reason,
  ].join('\n\n');

  return { html, text };
}
