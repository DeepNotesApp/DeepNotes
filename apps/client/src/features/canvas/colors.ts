import { lightenByRatio } from '@stdlib/color';
import Color from 'color';
import { once } from 'lodash';

export const colorNames = once(
  () =>
    [
      'grey',
      'red',
      'brown',
      'orange',
      'yellow',
      'green',
      'teal',
      'sky',
      'blue',
      'violet',
      'purple',
      'pink', // fuchsia
    ] as const,
);

export type ColorName = ReturnType<typeof colorNames>[number];

export const colorMap = once(
  (): Record<string, Record<ColorName, string>> => ({
    ui: {
      grey: '#616161',
      red: '#AA0E0E',
      brown: '#7E3207',
      orange: '#AF5400',
      yellow: '#C29800',
      green: '#18990D',
      teal: '#00959E',
      sky: '#0284C7',
      blue: '#2F6FE8',
      violet: '#5E00D6',
      purple: '#7E22CE',
      pink: '#9C00B6',
    },

    arrows: {
      grey: '#858585',
      red: '#B80909',
      brown: '#81370E',
      orange: '#CC6200',
      yellow: '#C19700',
      green: '#13A906',
      teal: '#14B8A6',
      sky: '#0EA5E9',
      blue: '#2F6FE8', // the accent color of the interface
      violet: '#7F2DFF',
      purple: '#9C29FF',
      pink: '#C91CDA',
    },

    notes: {
      grey: '#2F2F2F',
      red: '#6C1313',
      brown: '#542D11',
      orange: '#7B2F07',
      yellow: '#776109',
      green: '#0E5428',
      teal: '#08564E',
      sky: '#065072',
      blue: '#102C7A',
      violet: '#3E177A',
      purple: '#4B1972',
      pink: '#61116B',
    },
  }),
);

/** A stored color name, or grey when it is not one of ours (old or foreign data). */
export function toColorName(value: string): ColorName {
  return (colorNames() as readonly string[]).includes(value)
    ? (value as ColorName)
    : 'grey';
}

export function colorNameToColorHex(
  type: 'ui' | 'arrows' | 'notes',
  colorName: string,
): string {
  const name = toColorName(colorName);

  // Note colors change with the theme, so they are CSS variables (tokens.css)
  if (type === 'notes') {
    return `var(--note-${name})`;
  }

  return colorMap()[type][name];
}

export function colorHexToColorName(
  type: 'ui' | 'arrows' | 'notes',
  colorHex: any,
): ColorName {
  const colorName = Object.keys(colorMap()[type]).find(
    (colorName) =>
      (colorMap()[type] as any)[colorName].toLowerCase() ===
      colorHex?.toLowerCase(),
  );

  if (colorName != null) {
    return colorName as ColorName;
  }

  return 'grey';
}

/** The three shades an arrow is drawn in, from the colour it was given. */
export function arrowShades(base: string) {
  return {
    base,
    light: lightenByRatio(new Color(base), 0.3).hex(),
    highlight: lightenByRatio(new Color(base), 0.6).hex(),
  };
}

/** Which shade shows: lightest for the active arrow, then the selected ones. */
export function arrowShade(
  shades: ReturnType<typeof arrowShades>,
  state: { active: boolean; selected: boolean },
): string {
  if (state.active) {
    return shades.highlight;
  } else if (state.selected) {
    return shades.light;
  } else {
    return shades.base;
  }
}
