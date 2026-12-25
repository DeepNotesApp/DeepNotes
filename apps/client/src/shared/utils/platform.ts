/** Whether the keyboard has Cmd and Option where others have Ctrl and Alt. */
export function isApple(): boolean {
  return /Mac|iPhone|iPad/.test(globalThis.navigator?.userAgent ?? '');
}
