import { games } from '@playtypus/games/games';
import { getTranslations } from 'next-intl/server';
import Link from 'next/link';
import { css, cx } from 'styled-system/css';

import type { GameId } from '@/games/list';

import { Mascot } from '@/themes/Mascot';
import { Footer } from '@/ui/Footer';
import { button, heading } from '@/ui/styles';
import { TopBar } from '@/ui/TopBar';

import { JoinForm, OpenRoom } from './start';

const Home = async () => {
  const t = await getTranslations();
  return (
    <div
      className={css({
        minH: '100dvh',
        display: 'grid',
        gridTemplateRows: 'auto 1fr',
        _wide: { gridTemplateRows: '1fr', gridTemplateColumns: '1.1fr 1fr' },
      })}
    >
      <header
        className={css({
          display: 'grid',
          alignContent: 'start',
          gap: '3',
          p: '4',
          pt: '3',
          _wide: { p: '8', gap: '6', gridTemplateRows: 'auto 1fr auto' },
        })}
      >
        <TopBar />
        <div
          className={css({
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) 34%',
            alignItems: 'center',
            _wide: { gridTemplateColumns: 'minmax(0, 1fr)', alignContent: 'center', gap: '6' },
          })}
        >
          <h1
            className={cx(
              heading({ size: 'big' }),
              css({ _wide: { fontSize: 'min(4.4rem, 5.4vw)' } }),
            )}
          >
            {t('home.title')}
          </h1>
          <Mascot
            className={css({
              w: '100%',
              h: 'auto',
              _wide: { w: 'min(44vh, 70%)', justifySelf: 'center' },
            })}
          />
        </div>
      </header>
      <main
        id="content"
        className={css({
          bg: 'page',
          borderTopRadius: 'page',
          p: '4',
          pt: '5',
          display: 'flex',
          flexDirection: 'column',
          gap: '5',
          _wide: { borderRadius: '0', borderLeftRadius: '56px', p: '12', justifyContent: 'center' },
        })}
      >
        <p className={css({ _wide: { fontSize: 'xl' } })}>{t('home.text')}</p>
        <OpenRoom />
        <JoinForm />
        <Link
          href="/rooms"
          className={cx(button({ look: 'outline' }), css({ alignSelf: 'start' }))}
        >
          {t('home.public')}
        </Link>
        <section aria-labelledby="games" className={css({ display: 'grid', gap: '3' })}>
          <h2 id="games" className={heading({ size: 'small' })}>
            {t('home.games')}
          </h2>
          <ul
            className={css({
              display: 'grid',
              gap: '3',
              gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))',
            })}
          >
            {games.map(({ id }) => (
              <li key={id} className={css({ bg: 'soft', borderRadius: '20px', p: '4' })}>
                <h3 className={heading({ size: 'small' })}>{t(`games.${id as GameId}.name`)}</h3>
                <p className={css({ mt: '1' })}>{t(`games.${id as GameId}.pitch`)}</p>
              </li>
            ))}
          </ul>
        </section>
        <Footer />
      </main>
    </div>
  );
};

export default Home;
