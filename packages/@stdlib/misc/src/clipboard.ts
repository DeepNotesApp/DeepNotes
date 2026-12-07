declare global {
  interface Window {
    /** Old Internet Explorer only. */
    clipboardData?: DataTransfer;
  }
}

export async function getClipboardText(): Promise<string> {
  try {
    if (navigator.clipboard?.readText != null) {
      return await navigator.clipboard.readText();
    }

    if (window.clipboardData != null) {
      return window.clipboardData.getData('Text');
    }

    if (document.queryCommandSupported?.('paste')) {
      const elem = document.createElement('textarea');

      document.body.appendChild(elem);

      elem.focus();

      document.execCommand('paste');

      const text = elem.value;

      document.body.removeChild(elem);

      return text;
    }
  } catch (error) {
    // The browser refuses clipboard access: report it as empty
  }

  return '';
}

export async function setClipboardText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText != null) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    if (window.clipboardData != null) {
      window.clipboardData.setData('Text', text);
      return true;
    }

    if (document.queryCommandSupported?.('copy')) {
      const elem = document.createElement('span');

      elem.textContent = text;

      elem.style.whiteSpace = 'pre';
      elem.style.webkitUserSelect = 'auto';
      elem.style.userSelect = 'all';

      document.body.appendChild(elem);

      const selection = window.getSelection();
      const range = document.createRange();
      selection?.removeAllRanges();
      range.selectNode(elem);
      selection?.addRange(range);

      document.execCommand('copy');

      selection?.removeAllRanges();
      document.body.removeChild(elem);

      return (await getClipboardText()) === text;
    }
  } catch (error) {
    // The browser refuses clipboard access: report it as not copied
  }

  return false;
}
