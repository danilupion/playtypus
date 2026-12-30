import type { MetadataRoute } from 'next';

import { getLocale, getTranslations } from 'next-intl/server';

/** So it can be added to a phone's home screen like any other game. */
const manifest = async (): Promise<MetadataRoute.Manifest> => {
  const t = await getTranslations('app');
  return {
    name: t('name'),
    short_name: t('name'),
    description: t('tagline'),
    lang: await getLocale(),
    start_url: '/',
    display: 'standalone',
    background_color: '#ffa9d3',
    theme_color: '#ffa9d3',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
};

export default manifest;
