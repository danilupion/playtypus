'use client';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { css, cx } from 'styled-system/css';

import { LOCALE_COOKIE } from '@/i18n/locale';
import { setMuted, useMuted, wakeSounds } from '@/sound/sounds';

import { SoundOff, SoundOn } from './icons';
import { button, display } from './styles';

const YEAR_S = 365 * 24 * 60 * 60;

export const LanguageButton = ({ className }: { className?: string }) => {
  const t = useTranslations('app');
  const locale = useLocale();
  const router = useRouter();
  const other = locale === 'es' ? 'en' : 'es';
  return (
    <button
      type="button"
      lang={other}
      aria-label={t('otherLanguage')}
      className={cx(button({ look: 'plain', size: 'square' }), className)}
      onClick={() => {
        const secure = location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `${LOCALE_COOKIE}=${other}; Path=/; Max-Age=${YEAR_S}; SameSite=Lax${secure}`;
        // What's on the page stays as it is, a match included: only its texts change.
        router.refresh();
      }}
    >
      {t('otherLanguageShort')}
    </button>
  );
};

export const SoundButton = ({ className }: { className?: string }) => {
  const t = useTranslations('app');
  const muted = useMuted();
  return (
    <button
      type="button"
      aria-label={muted ? t('unmute') : t('mute')}
      className={cx(button({ look: 'plain', size: 'square' }), className)}
      onClick={() => {
        wakeSounds();
        setMuted(!muted);
      }}
    >
      {muted ? <SoundOff /> : <SoundOn />}
    </button>
  );
};

export const TopBar = () => {
  const t = useTranslations('app');
  return (
    <div className={css({ display: 'flex', alignItems: 'center', gap: '2', minH: '11' })}>
      <Link
        href="/"
        aria-label={t('home')}
        className={cx(
          display,
          css({
            mr: 'auto',
            py: '2',
            fontSize: 'calc(1.35rem * token(sizes.displayScale))',
          }),
        )}
      >
        {t('name')}
      </Link>
      <LanguageButton />
      <SoundButton />
    </div>
  );
};
