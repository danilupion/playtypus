import { describe, expect, it } from 'vitest';

import { siteOf } from './shared';

const site = (given: Record<string, string>): string | undefined =>
  siteOf(new Headers(given))?.href;

describe('Where the site is', () => {
  it('is what the browser asked for, whatever is in between', () => {
    expect(site({ host: 'play.example', 'x-forwarded-proto': 'https' })).toBe(
      'https://play.example/',
    );
    expect(site({ host: 'play.example', 'x-forwarded-proto': 'https, http' })).toBe(
      'https://play.example/',
    );
    expect(site({ host: 'localhost:3000' })).toBe('http://localhost:3000/');
  });

  it('is nowhere if what they ask for makes no sense', () => {
    expect(site({})).toBeUndefined();
    expect(site({ host: 'no such place' })).toBeUndefined();
  });
});
