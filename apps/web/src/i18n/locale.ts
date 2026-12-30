import { type Locale, locales } from '@playtypus/i18n/catalog';

/** Only once somebody has chosen a language; until then, the browser's. */
export const LOCALE_COOKIE = 'language';

const isLocale = (value: string | undefined): value is Locale =>
  (locales as readonly (string | undefined)[]).includes(value);

/** What they chose, or the first of their browser's languages that there is, or English. */
export const pickLocale = (chosen: string | undefined, accepted: string | null): Locale => {
  if (isLocale(chosen)) {
    return chosen;
  }
  const wanted = (accepted ?? '')
    .split(',')
    .map((part) => {
      const [tag = '', ...options] = part.trim().toLowerCase().split(';');
      const quality = options.map((option) => /^\s*q=([\d.]+)/.exec(option)?.[1]).find(Boolean);
      return { language: tag.split('-')[0], quality: quality === undefined ? 1 : Number(quality) };
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality);
  return wanted.map(({ language }) => language).find(isLocale) ?? 'en';
};
