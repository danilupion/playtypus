import { expect, it } from 'vitest';

import { createDoor } from './door.js';

it('lets in so many from a device, from an address and in all', () => {
  const enter = createDoor({ perDevice: 2, perAddress: 3, inAll: 4 });
  const from = (device: string, network: string) => enter({ device, network });
  const first = from('phone', 'home');
  expect([first.refused, from('phone', 'home').refused]).toEqual([null, null]);
  expect(from('phone', 'elsewhere').refused).toBe('tooMuch');
  expect(from('tablet', 'home').refused).toBeNull();
  expect(from('laptop', 'home').refused).toBe('tooMuch');
  expect(from('laptop', 'work').refused).toBeNull();
  // Nothing wrong with this one, but there's no room.
  expect(from('another', 'another').refused).toBe('restarting');

  if (first.refused === null) {
    first.leave();
  }
  // Those that weren't let in took nobody's place.
  expect(from('phone', 'home').refused).toBeNull();
});
