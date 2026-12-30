import type { Metadata, Viewport } from 'next';
import type { PropsWithChildren } from 'react';

import '@fontsource-variable/figtree/wght.css';
import '@fontsource-variable/onest/wght.css';
import '@fontsource-variable/unbounded/wght.css';
import '@fontsource/bagel-fat-one/latin-400.css';
import '@fontsource/bagel-fat-one/latin-ext-400.css';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { css, cx } from 'styled-system/css';

import { plausibleFrom } from '@/statistics/relay';
import { Visits } from '@/statistics/Visits';
import { Themed } from '@/themes/Themed';
import { button } from '@/ui/styles';

import './globals.css';

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('app');
  return {
    title: { default: t('name'), template: `%s · ${t('name')}` },
    description: t('tagline'),
    appleWebApp: { capable: true, title: t('name') },
    openGraph: { title: t('name'), description: t('tagline'), type: 'website' },
  };
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffa9d3',
};

const RootLayout = async ({ children }: Readonly<PropsWithChildren>) => {
  const t = await getTranslations('app');
  return (
    <html lang={await getLocale()} data-theme="album">
      <body className={css({ bg: 'backdrop', color: 'ink' })}>
        <a
          href="#content"
          className={cx(
            button(),
            css({
              position: 'absolute',
              top: '2',
              left: '2',
              zIndex: '10',
              '&:not(:focus)': { srOnly: true },
            }),
          )}
        >
          {t('skip')}
        </a>
        <NextIntlClientProvider>
          <Themed theme="album">{children}</Themed>
        </NextIntlClientProvider>
        {plausibleFrom(process.env) && <Visits />}
      </body>
    </html>
  );
};

export default RootLayout;
