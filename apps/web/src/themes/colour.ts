/** WCAG's: how light a colour is, and how much two of them differ. */
const channels = (hex: string): number[] =>
  [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

const luminance = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = channels(hex).map((value) => {
    const part = value / 255;
    return part <= 0.040_45 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a: string, b: string): number => {
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

/** The same colour, as dark as it takes to be told from white: 3 to 1, and a bit more. */
export const outlineOf = (hex: string): string => {
  for (let keep = 1; keep > 0; keep -= 0.02) {
    const darker = `#${channels(hex)
      .map((value) =>
        Math.round(value * keep)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
    if (contrast(darker, '#ffffff') >= 3.2) {
      return darker;
    }
  }
  return '#000000';
};
