import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';
import { css } from 'styled-system/css';

import { plausibleFrom } from '@/statistics/relay';
import { Page } from '@/ui/Page';
import { heading } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('privacy'))('title'),
});

const list = css({ listStyle: 'disc', pl: '5', display: 'grid', gap: '1' });

const Privacy = async () => {
  const t = await getTranslations('privacy');
  // Whoever runs it says so where they run it, and not in the code.
  const { OPERATOR_NAME: operator, OPERATOR_EMAIL: email } = process.env;
  const sections = [
    { title: t('what'), items: [t('guest'), t('room')] },
    { title: t('when'), items: [t('rooms'), t('guests'), t('copies')] },
    { title: t('cookies'), items: [t('cookie'), t('language')] },
  ];
  return (
    <Page title={t('title')}>
      <p>{t('intro')}</p>
      {sections.map(({ title, items }) => (
        <section key={title} className={css({ display: 'grid', gap: '2' })}>
          <h2 className={heading({ size: 'small' })}>{title}</h2>
          <ul className={list}>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <section className={css({ display: 'grid', gap: '2' })}>
        <h2 className={heading({ size: 'small' })}>{t('never')}</h2>
        <p>{t('neverText')}</p>
      </section>
      <section className={css({ display: 'grid', gap: '2' })}>
        <h2 className={heading({ size: 'small' })}>{t('address')}</h2>
        <p>{t('addressText')}</p>
      </section>
      {plausibleFrom(process.env) && (
        <section className={css({ display: 'grid', gap: '2' })}>
          <h2 className={heading({ size: 'small' })}>{t('visits')}</h2>
          <p>{t('visitsText')}</p>
        </section>
      )}
      {operator && email && (
        <section className={css({ display: 'grid', gap: '2' })}>
          <h2 className={heading({ size: 'small' })}>{t('who')}</h2>
          <p>
            {operator}. {t('contact', { email })}
          </p>
        </section>
      )}
    </Page>
  );
};

export default Privacy;
