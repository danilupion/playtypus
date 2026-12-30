import { messages } from '@playtypus/i18n/catalog';
import { getRequestConfig } from 'next-intl/server';
import { cookies, headers } from 'next/headers';

import { LOCALE_COOKIE, pickLocale } from './locale';

export default getRequestConfig(async () => {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = pickLocale(chosen, (await headers()).get('accept-language'));
  // No dates are shown, so it doesn't matter whose time it is.
  return { locale, messages: messages[locale], timeZone: 'UTC' };
});
