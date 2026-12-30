import { isIP } from 'node:net';

/**
 * The address attempts are counted against: the last `X-Forwarded-For` entry, the one the gateway adds, never an
 * earlier one, which a client can write. Without a valid one, the connection's own.
 */
export const visitorAddress = (
  forwardedFor: string | string[] | undefined,
  socketAddress: string | undefined,
): string | undefined => {
  const header = Array.isArray(forwardedFor) ? forwardedFor.join(',') : forwardedFor;
  const last = header?.split(',').at(-1)?.trim();
  return [last, socketAddress].find((address) => address !== undefined && isIP(address) !== 0);
};

/**
 * What to count an address as: a home or a phone has 2^64 addresses of IPv6 to choose from, so those are counted
 * together, by their first half.
 */
export const networkOf = (address: string): string => {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  if (mapped || !address.includes(':')) {
    return mapped ?? address;
  }
  const [start = '', end] = (address.split('%')[0] ?? '').split('::');
  const first = start.split(':').filter(Boolean);
  const last = end?.split(':').filter(Boolean) ?? [];
  const zeros =
    end === undefined ? [] : Array.from({ length: 8 - first.length - last.length }, () => '0');
  return [...first, ...zeros, ...last]
    .slice(0, 4)
    .map((group) => Number.parseInt(group, 16).toString(16))
    .join(':');
};
