import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { SOURCE } from './source';
import { link } from './styles';

const spaced = cx(link, css({ display: 'inline-block', py: '2.5' }));

export const Footer = () => {
  const t = useTranslations('app');
  return (
    <footer
      className={css({
        display: 'flex',
        flexWrap: 'wrap',
        columnGap: '5',
        fontSize: 'sm',
        mt: 'auto',
      })}
    >
      <Link href="/credits" className={spaced}>
        {t('credits')}
      </Link>
      <Link href="/privacy" className={spaced}>
        {t('privacy')}
      </Link>
      <a href={SOURCE} className={spaced}>
        {t('source')}
      </a>
    </footer>
  );
};
