import type { Metadata } from 'next';

import { credits } from '@playtypus/pictures/credits';
import { creditOf, decks } from '@playtypus/pictures/decks';
import { getLocale, getTranslations } from 'next-intl/server';
import { css } from 'styled-system/css';

import { Page } from '@/ui/Page';
import { SOURCE } from '@/ui/source';
import { heading, link, quiet } from '@/ui/styles';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('credits'))('title'),
});

const section = css({ display: 'grid', gap: '2' });

const Credits = async () => {
  const t = await getTranslations('credits');
  const locale = await getLocale();
  const signs = credits['fluent-emoji'];
  const outside = (href: string) => (chunks: React.ReactNode) => (
    <a href={href} className={link}>
      {chunks}
    </a>
  );
  return (
    <Page title={t('title')}>
      <section className={section}>
        <h2 className={heading({ size: 'small' })}>{t('pictures')}</h2>
        <ul className={css({ display: 'grid', gap: '2' })}>
          {Object.values(decks).map((deck) => {
            const { name, url, licence, authors } = creditOf(deck.id);
            const by = authors
              ? [...new Set(deck.pictures.map((picture) => authors[picture.id] ?? ''))].sort()
              : [];
            return (
              <li key={deck.id}>
                {t.rich('deck', {
                  deck: deck.name[locale],
                  source: name,
                  licence: licence.name,
                  a: outside(url),
                  l: outside(licence.url),
                })}
                {by.length > 0 && (
                  <span className={quiet}>
                    {' '}
                    ({t('by', { authors: new Intl.ListFormat(locale).format(by) })})
                  </span>
                )}
              </li>
            );
          })}
          <li>
            {t.rich('signs', {
              source: signs.name,
              licence: signs.licence.name,
              a: outside(signs.url),
              l: outside(signs.licence.url),
            })}
          </li>
          <li>{t('ours')}</li>
        </ul>
      </section>
      <section className={section}>
        <h2 className={heading({ size: 'small' })}>{t('games')}</h2>
        <p>{t('spock')}</p>
      </section>
      <section className={section}>
        <h2 className={heading({ size: 'small' })}>{t('fonts')}</h2>
        <p>{t('fontsText')}</p>
      </section>
      <section className={section}>
        <h2 className={heading({ size: 'small' })}>{t('code')}</h2>
        <p>
          {t('codeText')}{' '}
          <a href={SOURCE} className={link}>
            {t('codeLink')}
          </a>
        </p>
      </section>
    </Page>
  );
};

export default Credits;
