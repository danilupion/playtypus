import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import { Page } from '@/ui/Page';
import { button } from '@/ui/styles';

const NotFound = async () => {
  const t = await getTranslations();
  return (
    <Page title={t('notFound.title')}>
      <p>{t('notFound.text')}</p>
      <Link href="/" className={cx(button(), css({ justifySelf: 'start' }))}>
        {t('live.goHome')}
      </Link>
    </Page>
  );
};

export default NotFound;
