'use client';

import { type Theme, themes } from '@playtypus/room/room';
import { useLocale, useTranslations } from 'next-intl';
import { type CSSProperties, useEffect, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { gameUi, isGame } from '@/games/list';
import { useLook, useThemeId } from '@/themes/current';
import { Mascot } from '@/themes/Mascot';
import { ThemeSwatch } from '@/themes/ThemeSwatch';
import { Choice } from '@/ui/Choice';
import { Globe, Lock, More } from '@/ui/icons';
import { button, display, heading } from '@/ui/styles';
import { TopBar } from '@/ui/TopBar';

import { useRoom } from './context';
import { GameDialog } from './GameDialog';
import { Code, QrButton, ShareButton } from './Invite';
import { longestWord, nameOfRoom } from './names';
import { Notices } from './Notices';
import { RoomOptions } from './RoomOptions';
import { Seats } from './Seats';
import { useLastGuest, useSitDown } from './useSitDown';
import { WhoForm } from './WhoForm';

/** Up to this many letters in its longest word, a name leaves room for the platypus next to it. */
const SHORT = 7;

const Cover = () => {
  const t = useTranslations('room');
  const locale = useLocale();
  const { surface } = useLook();
  const { view, tv, ask } = useRoom();
  const [hasOptions, setOptions] = useState(false);
  const name = nameOfRoom(locale, view.name);
  const longest = longestWord(name);
  const isLong = longest > SHORT;
  return (
    <header
      className={css({
        _wide: {
          position: 'sticky',
          top: '0',
          h: '100dvh',
          display: 'grid',
          gridTemplateRows: 'auto 1fr',
        },
      })}
    >
      {!tv && (
        <div className={css({ px: '4', pt: '3', pb: '2' })}>
          <TopBar />
        </div>
      )}
      <div
        data-long={isLong ? '' : undefined}
        className={cx(
          css({
            display: 'grid',
            gap: '3',
            p: '4',
            containerType: 'inline-size',
            alignContent: 'center',
            '--qr': '7.4rem',
            _wide: { p: '8', gap: '6', '--qr': 'min(15rem, 32vh)' },
          }),
          surface.cover,
        )}
      >
        <h1
          style={{ '--letters': longest, '--share': isLong ? '100cqw' : '52cqw' } as CSSProperties}
          className={cx(
            display,
            css({
              gridArea: 'title',
              position: 'relative',
              zIndex: '1',
              // As big as its longest word lets it be. No letter of any name, in either font, is wider than this part
              // of its size.
              '--fits': 'calc(var(--share) / var(--letters) / 0.81)',
              fontSize: 'calc(min(3.4rem, var(--fits)) * token(sizes.displayScale))',
              _wide: { fontSize: 'calc(min(5.8rem, var(--fits)) * token(sizes.displayScale))' },
            }),
          )}
        >
          {name}
        </h1>
        <div className={css({ gridArea: 'mascot', position: 'relative', minH: '24' })}>
          <Mascot
            className={css({
              position: 'absolute',
              right: '-2',
              bottom: '-2',
              w: 'auto',
              maxW: '118%',
              h: isLong ? '118%' : '112%',
              objectFit: 'contain',
              objectPosition: 'right bottom',
            })}
          />
        </div>
        <QrButton
          className={css({
            gridArea: 'qr',
            w: 'var(--qr)',
            boxShadow: 'raised',
          })}
        />
        <Code className={css({ gridArea: 'code', alignSelf: 'stretch' })} />
        {!tv && (
          <div
            className={css({
              gridArea: 'actions',
              display: 'grid',

              gridTemplateColumns: view.hosting
                ? 'minmax(0, 1fr) minmax(0, 1fr) auto'
                : 'minmax(0, 1fr) auto',
              gap: '2',
              '& > button': { px: '2' },
            })}
          >
            <ShareButton />
            {view.hosting && (
              <button
                type="button"
                aria-label={view.listed ? t('makePrivate') : t('makePublic')}
                className={button()}
                onClick={() => void ask({ kind: 'list', listed: !view.listed })}
              >
                {view.listed ? <Globe /> : <Lock />}
                {view.listed ? t('public') : t('private')}
              </button>
            )}
            <button
              type="button"
              aria-label={t('options')}
              className={button({ size: 'square' })}
              onClick={() => {
                setOptions(true);
              }}
            >
              <More />
            </button>
          </div>
        )}
      </div>
      {hasOptions && (
        <RoomOptions
          onClose={() => {
            setOptions(false);
          }}
        />
      )}
    </header>
  );
};

/** The first thing whoever arrives does: say who they are, or that they've only come to look. */
const Newcomer = ({ onWatch }: { onWatch: () => void }) => {
  const t = useTranslations('me');
  const { isReady, guest } = useLastGuest();
  const sitDown = useSitDown();
  return (
    <section
      aria-labelledby="who"
      className={css({
        display: 'grid',
        gap: '3',
        bg: 'page',
        borderRadius: 'page',
        minH: '16rem',
      })}
    >
      <h2 id="who" className={heading({ size: 'middle' })}>
        {t('title')}
      </h2>
      {isReady && (
        <WhoForm
          start={guest}
          action={t('sit')}
          onDone={async (who) => {
            await sitDown(who);
          }}
        >
          <button type="button" className={button({ look: 'outline' })} onClick={onWatch}>
            {t('watch')}
          </button>
        </WhoForm>
      )}
    </section>
  );
};

const Start = () => {
  const t = useTranslations();
  const { view, ask } = useRoom();
  const theme = useThemeId();
  const host = view.seats.find((seat) => seat.host);
  if (!view.hosting) {
    return (
      <p className={css({ textAlign: 'center', fontWeight: '800', py: '3' })}>
        {host ? t('room.waitForHost', { host: host.name }) : t('room.noHost')}
      </p>
    );
  }
  return (
    <div
      className={css({
        // Always at hand once it can be pressed. Until then, it's out of the way.
        position: view.notYet === null ? 'sticky' : 'static',
        bottom: '0',
        zIndex: '2',
        display: 'grid',
        gap: '1.5',
        pb: 'max(0.75rem, env(safe-area-inset-bottom))',
      })}
    >
      {view.notYet !== null && (
        <p id="not-yet" className={css({ textAlign: 'center', fontSize: 'sm' })}>
          {t.has(`refusals.${view.notYet}` as 'refusals.busy')
            ? t(`refusals.${view.notYet}` as 'refusals.busy')
            : ''}
        </p>
      )}
      <button
        type="button"
        disabled={view.notYet !== null}
        aria-describedby={view.notYet === null ? undefined : 'not-yet'}
        className={button({ size: 'big' })}
        onClick={() => void ask({ kind: 'start' })}
      >
        {t(`start.${theme}`)}
      </button>
    </div>
  );
};

/** The room between matches: who's here, what will be played, and how others come in. */
export const LobbyScreen = () => {
  const t = useTranslations();
  const { surface, pictures } = useLook();
  const { view, mine, tv, ask } = useRoom();
  useEffect(() => {
    // The match's own, while there's time.
    for (const picture of pictures) {
      new Image().src = picture;
    }
  }, [pictures]);
  const [isWatching, setWatching] = useState(false);
  const [isChoosing, setChoosing] = useState(false);
  const summary = gameUi(view.game).useSummary()(view.config);
  const isNew = mine.length === 0 && !tv;
  const isArriving = isNew && !isWatching && view.asking === null;
  return (
    <div
      className={css({
        minH: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        _wide: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.1fr)' },
      })}
    >
      <Cover />
      <main
        id="content"
        className={cx(
          css({
            flex: '1',
            display: 'flex',
            flexDirection: 'column',
            gap: '4',
            p: '4',
            pb: '0',
            _wide: { p: '10', pb: '4', gap: '6' },
          }),
          surface.page,
        )}
      >
        <Notices />
        {view.locked && <p className={css({ fontSize: 'sm' })}>{t('room.locked')}</p>}
        {isArriving && (
          <Newcomer
            onWatch={() => {
              setWatching(true);
            }}
          />
        )}
        <Seats />
        {isNew && isWatching && (
          <button
            type="button"
            className={button({ look: 'accent' })}
            onClick={() => {
              setWatching(false);
            }}
          >
            {t('room.sit')}
          </button>
        )}
        <section
          aria-label={t('room.game')}
          className={cx(css({ display: 'flex', alignItems: 'center', gap: '3' }), surface.game)}
        >
          <div className={css({ flex: '1', minW: '0' })}>
            <h2 className={heading({ size: 'middle' })}>
              {isGame(view.game) && t(`games.${view.game}.name`)}
            </h2>
            <p className={css({ fontSize: 'sm', mt: '1' })}>{summary}</p>
          </div>
          {view.hosting && !tv && (
            <button
              type="button"
              className={button({ look: 'accent' })}
              onClick={() => {
                setChoosing(true);
              }}
            >
              {t('room.change')}
            </button>
          )}
        </section>
        {view.hosting && !tv && (
          <Choice<Theme>
            name="theme"
            legend={t('room.theme')}
            hideLegend
            options={themes.map((theme) => ({
              value: theme,
              label: (
                <>
                  <ThemeSwatch theme={theme} />
                  {t(`themes.${theme}`)}
                </>
              ),
            }))}
            value={view.theme}
            onChange={(theme) => void ask({ kind: 'theme', theme })}
            className={css({ display: 'flex', gap: '2', justifyContent: 'flex-end' })}
          />
        )}
        <div className={css({ mt: 'auto' })} />
        {!tv && !isArriving && <Start />}
      </main>
      {isChoosing && (
        <GameDialog
          onClose={() => {
            setChoosing(false);
          }}
        />
      )}
    </div>
  );
};
