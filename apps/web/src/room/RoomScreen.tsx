'use client';

import type { Bye } from '@playtypus/protocol/live';
import type { Request } from '@playtypus/room/commands';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from 'styled-system/css';

import type { Live, Seen } from '@/live/connection';

import { gameUi } from '@/games/list';
import { isRenewing, keepRenewing, renew, renewed } from '@/live/renewal';
import { useLive } from '@/live/useLive';
import { useWakeLock } from '@/live/useWakeLock';
import { play, wakeSounds } from '@/sound/sounds';
import { Mascot } from '@/themes/Mascot';
import { Themed } from '@/themes/Themed';
import { button, heading, hidden } from '@/ui/styles';

import { type InRoom, RoomContext, type Shown, ShownReactions } from './context';
import { LobbyScreen } from './LobbyScreen';
import { matchProps } from './match';
import { MatchScreen } from './MatchScreen';

/** Each thing that shows for a moment is another one, even if it says the same. */
let keys = 0;
const nextKey = (): number => (keys += 1);

const TOAST_MS = 3_500;
const REACTION_MS = 2_600;

const Middle = ({ children }: { children: ReactNode }) => (
  <main
    id="content"
    className={css({
      minH: '100dvh',
      display: 'grid',
      placeContent: 'center',
      justifyItems: 'center',
      gap: '4',
      p: '6',
      textAlign: 'center',
      '& > *': { maxW: 'md' },
    })}
  >
    {children}
  </main>
);

/** The new version has been asked for, and it's on its way. */
const Renewing = () => {
  const t = useTranslations('live');
  useEffect(keepRenewing, []);
  return (
    <Middle>
      <Mascot className={css({ w: '40', h: 'auto' })} />
      <h1 className={heading({ size: 'big' })}>{t('reload.title')}</h1>
      <p role="status">{t('renewing')}</p>
    </Middle>
  );
};

const Goodbye = ({ why, live }: { why: Exclude<Bye, 'restarting'>; live: Live }) => {
  const t = useTranslations('live');
  return (
    <Middle>
      <Mascot className={css({ w: '40', h: 'auto' })} />
      <h1 className={heading({ size: 'big' })}>{t(`${why}.title`)}</h1>
      <p>{t(`${why}.text`)}</p>
      <div
        className={css({ display: 'flex', gap: '2', flexWrap: 'wrap', justifyContent: 'center' })}
      >
        {why !== 'removed' && (
          <button
            type="button"
            className={button()}
            onClick={() => {
              if (why === 'reload') {
                renew();
              } else {
                live.start();
              }
            }}
          >
            {t('retry')}
          </button>
        )}
        <Link href="/" className={button({ look: 'plain' })}>
          {t('goHome')}
        </Link>
      </div>
    </Middle>
  );
};

/** What's happened, for ears: said to whoever uses a reader, and with its sound for everyone. */
const News = ({
  live,
  room,
  game,
  onReaction,
}: {
  live: Live;
  room: InRoom;
  game: string;
  onReaction: (shown: Omit<Shown, 'key'>) => void;
}) => {
  const t = useTranslations();
  const said = gameUi(game).useSaid();
  const [text, setText] = useState('');
  // The listener is always the last one drawn, so the subscription doesn't have to change with every message.
  const listener = useRef<(seen: Seen) => void>(() => undefined);
  useEffect(() => {
    listener.current = ({ view, news, at }) => {
      if (!view) {
        return;
      }
      const mine = view.seats.filter((seat) => seat.mine);
      const nameOf = (id: string): string => view.seats.find((seat) => seat.id === id)?.name ?? '';
      const texts = news.flatMap((each): string[] => {
        switch (each.kind) {
          case 'game':
            return view.match
              ? each.events.flatMap((event) => {
                  const props = matchProps(
                    view.match as NonNullable<typeof view.match>,
                    mine,
                    () => undefined,
                    at,
                  );
                  const heard = said(event, props);
                  if (heard.tune) {
                    play(heard.tune);
                  }
                  return heard.text ?? [];
                })
              : [];
          case 'reaction':
            play('react');
            onReaction(each);
            return [
              t('reactions.said', {
                name: nameOf(each.seat),
                reaction: t(`reactions.${each.reaction}`),
              }),
            ];
          case 'nudge':
            if (mine.some((seat) => seat.id === each.seat)) {
              play('nudge');
              const nudged = t('match.nudged', { name: nameOf(each.seat) });
              room.tell(nudged);
              navigator.vibrate?.(200);
            }
            return [];
          case 'removed':
            return [];
        }
      });
      if (view.match?.result && news.some(({ kind }) => kind === 'game')) {
        play(view.match.result[0]?.length === 0 ? 'out' : 'win');
      }
      if (texts.length > 0) {
        setText(texts.join(' '));
      }
    };
  });
  useEffect(() => live.subscribe(() => listener.current(live.seen)), [live]);
  return (
    <p role="log" aria-live="polite" className={hidden}>
      {text}
    </p>
  );
};

const Inside = ({ live, seen, tv }: { live: Live; seen: Seen; tv: boolean }) => {
  const t = useTranslations();
  const { view, at, lost } = seen;
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [shown, setShown] = useState<readonly Shown[]>([]);

  const tell = useCallback((text: string) => {
    const key = nextKey();
    setToast({ text, key });
    setTimeout(() => {
      setToast((now) => (now?.key === key ? null : now));
    }, TOAST_MS);
  }, []);
  const show = useCallback((reaction: Omit<Shown, 'key'>) => {
    const key = nextKey();
    setShown((all) => [...all, { ...reaction, key }]);
    setTimeout(() => {
      setShown((all) => all.filter((each) => each.key !== key));
    }, REACTION_MS);
  }, []);
  const tryTo = useCallback(
    async (what: Request): Promise<string | null> => {
      const refused = await live.do(what);
      // Somebody else was faster: the board already says so, and nobody did anything wrong.
      if (refused === null || refused === 'tooLate') {
        return null;
      }
      const key = `refusals.${refused}` as 'refusals.busy';
      return refused === 'alreadyHere' ? refused : t.has(key) ? t(key) : t('refusals.unexpected');
    },
    [live, t],
  );
  const ask = useCallback(
    async (what: Request): Promise<boolean> => {
      const refused = await tryTo(what);
      if (refused !== null) {
        tell(refused);
      }
      return refused === null;
    },
    [tryTo, tell],
  );

  const isPlaying = view?.match !== null && view?.match?.result === null;
  useWakeLock(isPlaying || tv);

  const room = useMemo<InRoom | null>(
    () => view && { view, mine: view.seats.filter((seat) => seat.mine), tv, ask, tryTo, tell },
    [view, tv, ask, tryTo, tell],
  );
  if (!view || !room) {
    return (
      <Middle>
        <Mascot
          className={css({ w: '40', h: 'auto', animation: 'bob 1.6s ease-in-out infinite' })}
        />
        <p role="status" className={heading()}>
          {lost ? t('live.reconnecting') : t('live.connecting')}
        </p>
      </Middle>
    );
  }
  return (
    <RoomContext value={room}>
      <ShownReactions value={shown}>
        {view.match ? (
          <MatchScreen key={`match ${view.match.game}`} match={view.match} at={at} />
        ) : (
          <LobbyScreen />
        )}
        <News
          key={`news ${view.match?.game ?? view.game}`}
          live={live}
          room={room}
          game={view.match?.game ?? view.game}
          onReaction={show}
        />
      </ShownReactions>
      <div
        className={css({
          position: 'fixed',
          zIndex: '20',
          top: 'max(0.5rem, env(safe-area-inset-top))',
          left: '0',
          right: '0',
          display: 'grid',
          justifyItems: 'center',
          gap: '2',
          pointerEvents: 'none',
        })}
      >
        <p role="status" className={cx(lost ? pill : hidden)}>
          {lost ? t('live.reconnecting') : ''}
        </p>
        <p role="alert" className={cx(toast ? pill : hidden)}>
          {toast?.text}
        </p>
      </div>
    </RoomContext>
  );
};

const pill = css({
  bg: 'strong',
  color: 'onStrong',
  borderRadius: '22px',
  px: '5',
  py: '2.5',
  fontWeight: '800',
  maxW: 'calc(100vw - 2rem)',
  boxShadow: '0 4px 16px #0006',
});

/** A room's page, from the moment its address is opened to the goodbye. */
export const RoomScreen = ({ code, tv = false }: { code: string; tv?: boolean }) => {
  const { live, seen } = useLive(code, tv);
  const { view, bye } = seen;

  useEffect(() => {
    // Any touch will do: browsers don't let a page make a sound before one.
    window.addEventListener('pointerdown', wakeSounds);
    window.addEventListener('keydown', wakeSounds);
    return () => {
      window.removeEventListener('pointerdown', wakeSounds);
      window.removeEventListener('keydown', wakeSounds);
    };
  }, []);

  // With a new code, the old address no longer works: a reload, or whoever is sent this link, needs the new one.
  const now = view?.code;
  useEffect(() => {
    if (now !== undefined && now !== code) {
      live.moved(now);
      history.replaceState(null, '', `/r/${now}${tv ? '/tv' : ''}`);
    }
  }, [now, code, tv, live]);

  const isIn = view !== null;
  useEffect(() => {
    if (isIn) {
      renewed();
    }
  }, [isIn]);

  const screen = (): ReactNode => {
    if (!bye || bye === 'restarting') {
      return <Inside live={live} seen={seen} tv={tv} />;
    }
    return bye === 'reload' && isRenewing() ? <Renewing /> : <Goodbye why={bye} live={live} />;
  };
  return <Themed theme={bye ? 'album' : (view?.theme ?? 'album')}>{screen()}</Themed>;
};
