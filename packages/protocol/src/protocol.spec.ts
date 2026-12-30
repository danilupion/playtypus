import { describe, expect, it } from 'vitest';

import { CODE_ALPHABET, readCode } from './codes.js';
import { fromBrowser } from './live.js';

describe('Codes', () => {
  it('have 28 letters and digits to choose from, each once', () => {
    expect(new Set(CODE_ALPHABET).size).toBe(28);
    expect(CODE_ALPHABET).toHaveLength(28);
  });

  it('are read however they are typed', () => {
    expect(readCode('bcd-234')).toBe('BCD234');
    expect(readCode(' BCD 234 ')).toBe('BCD234');
    for (const wrong of ['', 'BCD23', 'BCD2345', 'BCD23O', 'BCD231', 'BÇD234']) {
      expect(readCode(wrong)).toBeNull();
    }
  });
});

describe('What a browser says', () => {
  const says = (what: unknown): boolean => fromBrowser.safeParse(what).success;

  it('is one of the things it can say, and nothing more', () => {
    expect(says({ kind: 'join', protocol: 1, code: 'BCD234', tv: false })).toBe(true);
    expect(says({ kind: 'do', id: 'a', what: { kind: 'start' } })).toBe(true);
    expect(says({ kind: 'do', id: 'a', what: { kind: 'start', now: true } })).toBe(false);
    expect(says({ kind: 'do', id: '', what: { kind: 'start' } })).toBe(false);
    expect(says({ kind: 'shout' })).toBe(false);
    expect(says(null)).toBe(false);
  });

  it('names a guest, and never says who they are', () => {
    const id = '0190f8c4-0000-7000-8000-000000000001';
    expect(says({ kind: 'do', id: 'a', what: { kind: 'sit', guest: id } })).toBe(true);
    const guest = { id, name: 'Ana', avatar: 1 };
    expect(says({ kind: 'do', id: 'a', what: { kind: 'sit', guest } })).toBe(false);
  });
});
