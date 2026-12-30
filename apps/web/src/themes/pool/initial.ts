const letters = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** What a name begins with, whole even if it's an emoji. */
export const initialOf = (name: string): string => {
  const [first] = letters.segment(name);
  return first?.segment.toLocaleUpperCase() ?? '';
};
