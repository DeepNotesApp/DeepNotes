// What goes into a document as an image, by whatever way it comes in. An image
// is stored inside the page, as text: every update, snapshot and download of
// the page carries it, so its size is limited.

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const IMAGE_TOO_LARGE = 'Cannot upload images larger than 5MB.';

/** A `data:` address is about a third longer than the bytes it stands for. */
export const isOversizeDataUrl = (src: string) =>
  src.startsWith('data:') && (src.length * 3) / 4 > MAX_IMAGE_BYTES;

export function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.addEventListener('load', () => resolve(reader.result as string));
    reader.addEventListener('error', () => reject(reader.error));

    reader.readAsDataURL(blob);
  });
}

/** What this needs of a `DataTransfer`. */
export interface Clipboard {
  files: ArrayLike<File>;
  getData(type: string): string;
}

/** Whether markup says anything, beyond holding pictures. */
const hasText = (html: string) =>
  html
    .replace(/<(style|script)[\s\S]*?<\/\1>|<!--[\s\S]*?-->|<[^>]*>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .trim() !== '';

/**
 * The image files a paste is meant to insert. Spreadsheets and word processors
 * also put a picture of what was copied in the clipboard: when there is text,
 * the text is what was copied. (An image copied on a web page comes with
 * markup that holds only the image.)
 */
export function pastedImageFiles(clipboard: Clipboard | null): File[] {
  if (clipboard == null) {
    return [];
  }

  const images = Array.from(clipboard.files).filter((file) =>
    file.type.startsWith('image/'),
  );

  return hasText(clipboard.getData('text/html')) ? [] : images;
}
