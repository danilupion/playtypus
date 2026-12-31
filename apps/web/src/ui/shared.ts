import type { Metadata } from 'next';

import { getLocale, getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';

/** Where the site is, as whoever asks for it sees it: a deployment has no need to say it, nor the build to know it. */
export const siteOf = (asked: Pick<Headers, 'get'>): URL | null => {
  const [protocol = ''] = (asked.get('x-forwarded-proto') ?? 'http').split(',');
  return URL.parse(`${protocol.trim()}://${asked.get('host') ?? ''}`);
};

/**
 * What a chat or a social network shows of a link: the picture, and these words. A page with words of its own needs all of
 * it again, since what it says of `openGraph` replaces what the layout does.
 */
export const shared = async (
  title: string,
  description: string,
  /** Its picture, if it's about one. */
  game?: string,
): Promise<Metadata> => {
  const t = await getTranslations('app');
  return {
    metadataBase: siteOf(await headers()),
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      siteName: t('name'),
      locale: await getLocale(),
      images: [
        {
          url: game === undefined ? '/icons/shared.png' : `/icons/shared-${game}.png`,
          width: 1200,
          height: 630,
          alt: t('picture'),
        },
      ],
    },
    twitter: { card: 'summary_large_image' },
  };
};
