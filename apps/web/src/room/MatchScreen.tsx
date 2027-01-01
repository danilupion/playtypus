'use client';

import { useLocale, useTranslations } from 'next-intl';
import { type CSSProperties, useEffect, useState } from 'react';
import { css, cx } from 'styled-system/css';

import type { GameUi } from '@/games/game-ui';

import { gameUi, isGame } from '@/games/list';
import { useLook } from '@/themes/current';
import { Mascot } from '@/themes/Mascot';
import { Smile } from '@/ui/icons';
import { button, display, heading, hidden } from '@/ui/styles';

import { hasOptions, useRoom } from './context';
import { QrButton } from './Invite';
import { type Match, matchProps } from './match';
import { longestWord, nameOfRoom, spokenCode } from './names';
import { Notice, Notices } from './Notices';
import { ReactionOn } from './Reactions';
import { Result } from './Result';
import { RoomOptions } from './RoomOptions';
import { SeatDialog } from './SeatDialog';
import { SitButton } from './SitButton';
import { useRemaining } from './useRemaining';
import { useVerdict } from './useVerdict';

/** With more than this, their scores are made small so that the board isn't. */
const FEW = 4;
/** The last card is seen before the result covers it. */
const RESULT_AFTER_MS = 1_600;

const Clock = ({ until }: { until: number }) => {
  const t = useTranslations('match');
  const left = useRemaining(until);
  const seconds = Math.ceil((left ?? 0) / 1000);
  return (
    <span
      role="timer"
      aria-label={t('time', { seconds })}
      className={cx(
        display,
        css({
          display: 'inline-grid',
          placeItems: 'center',
          alignSelf: { _wide: 'start' },
          minW: '10',
          h: '8',
          px: '2',
          borderRadius: 'full',
          fontSize: 'lg',
          fontVariantNumeric: 'tabular-nums',
        }),
        seconds <= 5 ? css({ bg: 'strong', color: 'onStrong' }) : css({ bg: 'page', color: 'ink' }),
      )}
    >
      {seconds}
    </span>
  );
};

/** Why nothing's moving, if it isn't, and what the host can do about it. */
const Delays = ({ match, at }: { match: Match; at: number }) => {
  const t = useTranslations('match');
  const { view, tv, ask } = useRoom();
  const [skip] = match.skips;
  const left = useRemaining(skip ? at + skip.inMs : null);
  const [waited] = match.waiting;
  // Whoever is there and hasn't played for a while can be nudged: the server says if it's too soon.
  const key = `${waited ?? ''} ${match.clock}`;
  const [slow, setSlow] = useState<string | null>(null);
  const seat = view.seats.find((each) => each.id === (skip?.seat ?? waited));
  useEffect(() => {
    const timer = setTimeout(() => {
      setSlow(key);
    }, 46_000);
    return () => {
      clearTimeout(timer);
    };
  }, [key]);

  if (match.result !== null) {
    return null;
  }
  if (!match.running) {
    return <Notice>{t(view.seats.some((each) => !each.away) ? 'holding' : 'paused')}</Notice>;
  }
  if (!seat) {
    return null;
  }
  const canHurry = view.hosting && !tv;
  if (skip && left !== null) {
    return (
      <Notice>
        <span className={css({ flex: '1 1 12rem' })}>
          {t('skips', { name: seat.name, seconds: Math.ceil(left / 1000) })}
        </span>
        {canHurry && (
          <button
            type="button"
            className={button({ look: 'plain' })}
            onClick={() => void ask({ kind: 'skip', seat: seat.id })}
          >
            {t('skip')}
          </button>
        )}
      </Notice>
    );
  }
  return slow === key && canHurry && !seat.mine && match.waiting.length === 1 ? (
    <Notice>
      <span className={css({ flex: '1 1 10rem' })}>{t('slow', { name: seat.name })}</span>
      <button
        type="button"
        className={button({ look: 'plain' })}
        onClick={() => void ask({ kind: 'nudge', seat: seat.id })}
      >
        {t('nudge', { name: seat.name })}
      </button>
      <button
        type="button"
        className={button({ look: 'plain' })}
        onClick={() => void ask({ kind: 'skip', seat: seat.id })}
      >
        {t('skip')}
      </button>
    </Notice>
  ) : null;
};

const Scores = ({
  telling,
  match,
}: {
  telling: ReturnType<ReturnType<GameUi['useTelling']>>;
  match: Match;
}) => {
  const t = useTranslations();
  const { Score } = useLook();
  const room = useRoom();
  const [open, setOpen] = useState<string | null>(null);
  const isSmall = match.players.length > FEW;
  const chosen = room.view.seats.find((seat) => seat.id === open);
  return (
    <>
      <ul
        aria-label={t('match.scores')}
        style={{ '--across': Math.min(match.players.length, FEW) } as CSSProperties}
        className={cx(
          css({
            display: 'grid',
            gridTemplateColumns: 'repeat(var(--across), minmax(0, 1fr))',
            _low: { gridTemplateColumns: isSmall ? '1fr 1fr' : '1fr' },
            _wide: {
              gridTemplateColumns: isSmall ? '1fr 1fr' : '1fr',
              gap: '4',
              alignContent: 'center',
            },
          }),
          isSmall
            ? css({ gap: '1' })
            : css({ gap: '2', gridAutoRows: { base: '4.4rem', _wide: '8.5rem' } }),
        )}
      >
        {match.players.map((player) => {
          const seat = room.view.seats.find((each) => each.id === player.id);
          const standing = telling.standings[player.id] ?? {};
          const note = seat?.away ? t('room.away') : standing.note;
          const drawn = (
            <Score
              avatar={player.avatar}
              name={player.name}
              small={isSmall}
              {...standing}
              note={note}
              faded={standing.faded === true || !seat || seat.away}
            />
          );
          return (
            <li key={player.id} className={css({ position: 'relative', minW: '0' })}>
              {seat && hasOptions(seat, room) ? (
                <button
                  type="button"
                  className={css({ display: 'block', w: 'full', h: 'full', borderRadius: '16px' })}
                  onClick={() => {
                    setOpen(seat.id);
                  }}
                >
                  {drawn}
                </button>
              ) : (
                drawn
              )}
              <ReactionOn seat={player.id} />
            </li>
          );
        })}
      </ul>
      {chosen && (
        <SeatDialog
          seat={chosen}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
    </>
  );
};

/**
 * A match, of whichever game: what's going on above, the board in the middle and the scores below; on a wide screen,
 * at its sides. Its key is the game's id: another game is another screen, since each brings its own hooks.
 */
export const MatchScreen = ({ match, at }: { match: Match; at: number }) => {
  const t = useTranslations();
  const locale = useLocale();
  const { surface, Mark } = useLook();
  const { view, mine, tv, ask } = useRoom();
  const ui = gameUi(match.game);
  const props = matchProps(
    match,
    mine,
    (seat, move) => {
      void ask({ kind: 'move', seat, move });
    },
    at,
  );
  const told = ui.useTelling()(props);
  const verdict = useVerdict(ui);
  // How it's going is each game's to tell, and how it ended is the same for all.
  const telling = match.result
    ? {
        ...told,
        who: match.result[0]?.length === 1 ? (match.result[0][0] ?? null) : null,
        headline: verdict(match.result, props),
        hint: '',
      }
    : told;
  const [hasMenu, setMenu] = useState(false);
  const isOver = match.result !== null;
  // If it was already over when the page opened, there's nothing to wait for.
  const [showsResult, setShowsResult] = useState(isOver);
  if (!isOver && showsResult) {
    setShowsResult(false);
  }
  useEffect(() => {
    if (!isOver) {
      return;
    }
    const timer = setTimeout(() => {
      setShowsResult(true);
    }, RESULT_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [isOver]);

  const who = match.players.find(({ id }) => id === telling.who);
  const { Board, Foot } = ui;
  // Whoever has the phone in their hands, or the only one there is.
  const reactAs = props.mine.find((id) => id === telling.who) ?? mine[0]?.id;
  return (
    <main
      id="content"
      className={css({
        position: 'relative',
        h: '100dvh',
        // Not `hidden`: whatever brings a card into view could still scroll that.
        overflow: 'clip',
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gridTemplateRows: 'auto minmax(0, 1fr) auto',
        px: '3',
        pb: 'max(0.6rem, env(safe-area-inset-bottom))',
        rowGap: '2.5',
        _wide: {
          gridTemplateColumns: 'minmax(17rem, 24vw) minmax(0, 1fr) auto',
          gridTemplateRows: 'minmax(0, 1fr)',
          columnGap: '8',
          p: '0',
        },
        _low: {
          gridTemplateColumns: '12.5rem minmax(0, 1fr) auto',
          gridTemplateRows: 'minmax(0, 1fr)',
          columnGap: '5',
          pb: '0',
          pl: 'max(0.75rem, env(safe-area-inset-left))',
          pr: 'max(0.75rem, env(safe-area-inset-right))',
        },
      })}
    >
      <h1 className={hidden}>
        {t('match.in', {
          game: isGame(match.game) ? t(`games.${match.game}.name`) : '',
          room: nameOfRoom(locale, view.name),
        })}
      </h1>
      <header
        className={css({
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '2',
          pt: '2',
          minW: '0',
          _wide: {
            flexDirection: 'column',
            alignItems: 'stretch',
            flexWrap: 'nowrap',
            p: '6',
            pr: '0',
            gap: '4',
          },
          _low: { alignContent: 'center', pt: '0', '& > :first-child': { flex: '1 0 100%' } },
        })}
      >
        <div
          className={css({
            flex: '1',
            minW: '0',
            display: 'flex',
            alignItems: 'center',
            gap: '2',
            _wide: { flex: 'none', alignItems: 'start' },
          })}
        >
          {who && (
            <Mark
              avatar={who.avatar}
              className={css({ w: { base: '12', _wide: '20' }, my: '-1' })}
            />
          )}
          <div className={css({ minW: '0' })}>
            <p
              style={
                {
                  '--letters': longestWord(telling.headline),
                  '--beside': telling.until === null ? '12.5rem' : '15.5rem',
                } as CSSProperties
              }
              className={css(heading.raw({ size: 'small' }), {
                // Down to a size that can still be read, so that a long name isn't broken.
                '--fits': 'calc((100vw - var(--beside)) / var(--letters) / 0.81)',
                fontSize: 'calc(clamp(0.95rem, var(--fits), 1.2rem) * token(sizes.displayScale))',
                overflowWrap: 'anywhere',
                _wide: {
                  '--fits': 'calc((max(17rem, 24vw) - 8rem) / var(--letters) / 0.81)',
                  fontSize: 'calc(clamp(1.1rem, var(--fits), 2rem) * token(sizes.displayScale))',
                },
              })}
            >
              {telling.headline}
            </p>
            <p
              className={css({
                fontSize: 'sm',
                lineHeight: '1.2',
                _wide: { fontSize: 'lg', mt: '1' },
              })}
            >
              {telling.hint}
            </p>
          </div>
        </div>
        {telling.until !== null && match.running && (
          <Clock until={at + telling.until - match.clock} />
        )}
        <QrButton className={css({ w: '12', _wide: { display: 'none' } })} />
        {!tv && (
          <button
            type="button"
            aria-label={t('match.menu')}
            className={css(button.raw({ look: 'plain', size: 'square' }), {
              w: '12',
              h: '12',
              _wide: { alignSelf: 'start' },
            })}
            onClick={() => {
              setMenu(true);
            }}
          >
            <Smile />
          </button>
        )}
        <div
          className={css({
            display: 'none',
            _wide: {
              flex: '1',
              minH: '0',
              display: 'grid',
              gridTemplateRows: 'minmax(0, 1fr) auto',
              gap: '4',
            },
          })}
        >
          <Mascot className={css({ w: 'full', h: 'full', minH: '0', objectFit: 'contain' })} />
          <div className={css({ display: 'flex', alignItems: 'center', gap: '4' })}>
            <QrButton className={css({ w: 'min(11rem, 24vh)', boxShadow: 'raised' })} />
            <p>
              {t('room.scan')}
              <b
                className={cx(
                  display,
                  css({
                    display: 'block',
                    fontSize: 'calc(1.9rem * token(sizes.displayScale))',
                    mt: '1',
                  }),
                )}
              >
                {spokenCode(view.code)}
              </b>
            </p>
          </div>
        </div>
        <div
          className={css({ w: 'full', display: 'grid', gap: '2', '&:empty': { display: 'none' } })}
        >
          <Notices />
          <Delays match={match} at={at} />
          {mine.length === 0 && !tv && !isOver && (
            <Notice>
              <span className={css({ flex: '1' })}>{t('room.youWatch')}</span>
              <SitButton look="plain" />
            </Notice>
          )}
        </div>
      </header>
      <div className={cx(surface.table, css({ position: 'relative', overflow: 'clip' }))}>
        {ui.Behind && <ui.Behind {...props} />}
      </div>
      <div
        className={css({
          gridRow: '2',
          gridColumn: '1',
          zIndex: '1',
          containerType: 'size',
          display: 'grid',
          placeItems: 'center',
          m: '3',
          _wide: {
            gridRow: '1',
            gridColumn: '2',
            m: '10',
          },
          _low: { gridRow: '1', gridColumn: '2', m: '2' },
        })}
      >
        <Board {...props} />
      </div>
      <div
        className={css({
          gridRow: '3',
          gridColumn: '1',
          zIndex: '1',
          _wide: {
            gridRow: '1',
            gridColumn: '3',
            p: '6',
            pl: '0',
            alignSelf: 'center',
            maxH: '100dvh',
            overflowY: 'auto',
            w: 'clamp(12rem, 17vw, 24rem)',
            // Whoever only watches has nothing to press there: the board takes it.
            '&:empty': { display: 'none' },
          },
          _low: {
            gridRow: '1',
            gridColumn: '3',
            alignSelf: 'center',
            maxH: '100dvh',
            overflowY: 'auto',
            py: '1',
            w: '10rem',
            '&:empty': { display: 'none' },
          },
        })}
      >
        {Foot ? <Foot {...props} /> : <Scores telling={telling} match={match} />}
      </div>
      {isOver && showsResult && match.result && (
        <Result
          ui={ui}
          places={match.result}
          props={props}
          countOf={(seat) => telling.standings[seat]?.count}
        />
      )}
      {hasMenu && (
        <RoomOptions
          reactAs={reactAs}
          onClose={() => {
            setMenu(false);
          }}
        />
      )}
    </main>
  );
};
