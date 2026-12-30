import { expect, it } from 'vitest';

import { networkOf, visitorAddress } from './visitor.js';

it("is the gateway's entry, never one the client wrote", () => {
  expect(visitorAddress('198.51.100.1, 203.0.113.7', '10.0.0.1')).toBe('203.0.113.7');
  expect(visitorAddress(['198.51.100.1', '2001:db8::7'], '10.0.0.1')).toBe('2001:db8::7');
});

it("is the connection's own without a valid one", () => {
  expect(visitorAddress(undefined, '10.0.0.1')).toBe('10.0.0.1');
  expect(visitorAddress('203.0.113.7, nonsense', '10.0.0.1')).toBe('10.0.0.1');
  expect(visitorAddress(undefined, undefined)).toBeUndefined();
});

it('counts the addresses of one home together', () => {
  expect(networkOf('203.0.113.7')).toBe('203.0.113.7');
  expect(networkOf('::ffff:203.0.113.7')).toBe('203.0.113.7');
  expect(networkOf('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2');
  expect(networkOf('2001:0db8:1:2::9')).toBe('2001:db8:1:2');
  expect(networkOf('2001:db8::9')).toBe('2001:db8:0:0');
  expect(networkOf('::1')).toBe('0:0:0:0');
});
