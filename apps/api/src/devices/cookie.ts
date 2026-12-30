import type { CookieSerializeOptions } from '@fastify/cookie';

import { keep } from '../limits.js';

/**
 * The device's cookie. `__Host-` makes the browser itself refuse it from anywhere but this very site, over https. On a
 * developer's machine, over http, it can't have it.
 */
export const deviceCookie = (
  appOrigin: string,
): { name: string; options: CookieSerializeOptions } => {
  const secure = appOrigin.startsWith('https:');
  return {
    name: secure ? '__Host-playtypus' : 'playtypus',
    options: { path: '/', httpOnly: true, secure, sameSite: 'lax', maxAge: keep.device / 1000 },
  };
};
