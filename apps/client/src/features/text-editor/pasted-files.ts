/**
 * Copying an image on a web page puts both its address and its bytes in the
 * clipboard; the bytes need no download, which the image's host may refuse.
 * They stand for the pasted image only when there is one of each: with more,
 * nothing says which file belongs to which image.
 */
export function fileForPastedImage<T extends { type: string }>(
  files: T[],
  numImages: number,
): T | undefined {
  const images = files.filter((file) => file.type.startsWith('image/'));

  return numImages === 1 && images.length === 1 ? images[0] : undefined;
}
