// Every `mdi-<name>` icon in the code is drawn by a CSS mask from
// src/css/icons.css (generated, see scripts/gen-icons.mjs), so no icon font is
// downloaded.

// Material ligature names the code still uses directly
const LIGATURES: Record<string, string> = {
  visibility: 'eye',
  visibility_off: 'eye-off',
  done: 'check',
};

/** The CSS classes that draw the icon `name`, or undefined if it is unknown */
export function iconClasses(name: string): string | undefined {
  if (name in LIGATURES) {
    return `app-icon app-icon-${LIGATURES[name]}`;
  }

  if (name.startsWith('mdi-')) {
    return `app-icon app-icon-${name.slice(4)}`;
  }
}
