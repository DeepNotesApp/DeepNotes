/** Plain text version of the simple HTML that the app's mails are made of */
export function htmlToText(html: string) {
  return html
    .replace(
      /<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi,
      (_, href: string, label: string) =>
        label.trim() === href ? href : `${label} (${href})`,
    )
    .replace(/<br\s*\/?>\s*/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .map((line) => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
