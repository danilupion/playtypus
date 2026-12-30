import { expect, it } from 'vitest';

import { pickLocale } from './locale';

it("The language is the one they chose, or the browser's, or English", () => {
  expect(pickLocale('es', 'en-GB')).toBe('es');
  expect(pickLocale('fr', 'es-AR,es;q=0.9')).toBe('es');
  expect(pickLocale(undefined, 'ca, es;q=0.7, en;q=0.8')).toBe('en');
  expect(pickLocale(undefined, 'de, es;q=0.7, en;q=0')).toBe('es');
  expect(pickLocale(undefined, 'de')).toBe('en');
  expect(pickLocale(undefined, null)).toBe('en');
});
