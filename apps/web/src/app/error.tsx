'use client';

import { useTranslations } from 'next-intl';
import { css, cx } from 'styled-system/css';

import { Page } from '@/ui/Page';
import { button } from '@/ui/styles';

const Failed = ({ reset }: { reset: () => void }) => {
  const t = useTranslations('failed');
  return (
    <Page title={t('title')}>
      <p>{t('text')}</p>
      <button type="button" className={cx(button(), css({ justifySelf: 'start' }))} onClick={reset}>
        {t('retry')}
      </button>
    </Page>
  );
};

export default Failed;
