/**
 * iOS only opens the on-screen keyboard for a focus made while it is handling
 * a tap: a text field that is drawn later (a new note) gets none. So focus a
 * stand-in during the tap; the keyboard then stays open when the focus moves
 * on to the real field.
 *
 * Returns what removes the stand-in. If nothing else took the focus by then,
 * the keyboard closes with it.
 */
export function holdKeyboard(
  document: Pick<Document, 'body' | 'createElement'>,
): () => void {
  const input = document.createElement('input');

  input.tabIndex = -1;
  // On screen, so focusing it scrolls nothing; unseen; and with text large
  // enough that iOS does not zoom in on it
  input.style.cssText =
    'position: fixed; top: 0; left: 0; width: 1px; height: 1px; ' +
    'opacity: 0; pointer-events: none; font-size: 16px';

  document.body.append(input);
  input.focus({ preventScroll: true });

  return () => input.remove();
}
