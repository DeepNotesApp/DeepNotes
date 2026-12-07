import { saveAs } from 'file-saver';

// The File System Access API (Chromium) is not in TypeScript's DOM types: this
// is the part of it the app uses, and the one place that says so.

interface PickerType {
  description: string;
  accept: Record<string, string[]>;
}

interface FileSystemAccessWindow {
  showSaveFilePicker?: (options: { types: PickerType[] }) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;

  showOpenFilePicker?: (options: {
    multiple: boolean;
    types: PickerType[];
  }) => Promise<{ getFile: () => Promise<File> }[]>;
}

function pickerWindow(): FileSystemAccessWindow {
  return window as FileSystemAccessWindow;
}

const MARKDOWN_TYPES: PickerType[] = [
  { description: 'Markdown file', accept: { 'text/markdown': ['.md'] } },
];

/** Asks where to save a Markdown file, or downloads it where it cannot ask. */
export async function saveMarkdownFile(blob: Blob, fallbackName: string) {
  const { showSaveFilePicker } = pickerWindow();

  if (showSaveFilePicker == null) {
    saveAs(blob, fallbackName);

    return;
  }

  const fileHandle = await showSaveFilePicker.call(window, {
    types: MARKDOWN_TYPES,
  });
  const writable = await fileHandle.createWritable();

  await writable.write(blob);
  await writable.close();
}

/**
 * Asks for Markdown files, or `undefined` where the browser cannot ask (the
 * caller then falls back to a file input).
 */
export async function pickMarkdownFiles(): Promise<File[] | undefined> {
  const { showOpenFilePicker } = pickerWindow();

  if (showOpenFilePicker == null) {
    return undefined;
  }

  const fileHandles = await showOpenFilePicker.call(window, {
    multiple: true,
    types: MARKDOWN_TYPES,
  });

  return await Promise.all(fileHandles.map((handle) => handle.getFile()));
}
