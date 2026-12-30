'use client';

import type { Lobby } from '@playtypus/protocol/http';
import type { Listing } from '@playtypus/room/view';

import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { css } from 'styled-system/css';

import { callApi } from '@/api-client';
import { gameUi, isGame } from '@/games/list';
import { nameOfRoom } from '@/room/names';
import { useLook } from '@/themes/current';
import { button, heading, quiet } from '@/ui/styles';

const EVERY_MS = 5_000;

const Listed = ({ room }: { room: Listing }) => {
  const t = useTranslations();
  const locale = useLocale();
  const { Mark } = useLook();
  const summary = gameUi(room.game).useSummary()(room.config);
  const name = nameOfRoom(locale, room.name);
  const canPlay = !room.full;
  return (
    <li
      className={css({
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '3',
        bg: 'soft',
        borderRadius: '20px',
        p: '4',
      })}
    >
      <div className={css({ flex: '1 1 15rem', minW: '0', display: 'grid', gap: '1' })}>
        <h2 className={heading({ size: 'small' })}>{name}</h2>
        <p>
          <b>{isGame(room.game) && t(`games.${room.game}.name`)}</b>. {summary}
        </p>
        <p className={quiet}>
          {room.playing ? t('lobby.playing') : t('lobby.waiting')} ·{' '}
          {t('lobby.people', { count: room.avatars.length })}
          {room.full && ` · ${t('lobby.full')}`}
        </p>
        <div aria-hidden="true" className={css({ display: 'flex', flexWrap: 'wrap' })}>
          {room.avatars.map((avatar, index) => (
            <Mark key={index} avatar={avatar} className={css({ w: '9' })} />
          ))}
        </div>
      </div>
      <Link
        href={`/r/${room.code}`}
        aria-label={`${t(canPlay ? 'lobby.join' : 'lobby.watch')}: ${name}`}
        className={button({ look: canPlay ? 'strong' : 'outline' })}
      >
        {t(canPlay ? 'lobby.join' : 'lobby.watch')}
      </Link>
    </li>
  );
};

/** The public lobby, asked for again every few seconds while somebody's looking. */
export const PublicRooms = () => {
  const t = useTranslations('lobby');
  const [rooms, setRooms] = useState<readonly Listing[] | null>(null);
  const [hasFailed, setFailed] = useState(false);
  useEffect(() => {
    let isGone = false;
    const look = async (): Promise<void> => {
      if (document.visibilityState !== 'visible') {
        return;
      }
      const answer = await callApi<Lobby>('GET', '/rooms');
      if (!isGone) {
        setFailed(!answer.ok);
        if (answer.ok) {
          setRooms(answer.body.rooms);
        }
      }
    };
    void look();
    const looking = setInterval(() => void look(), EVERY_MS);
    return () => {
      isGone = true;
      clearInterval(looking);
    };
  }, []);
  return (
    <>
      {hasFailed && <p role="status">{t('failed')}</p>}
      {rooms?.length === 0 && <p>{t('empty')}</p>}
      {rooms && rooms.length > 0 && (
        <ul className={css({ display: 'grid', gap: '3' })}>
          {rooms.map((room) => (
            <Listed key={room.code} room={room} />
          ))}
        </ul>
      )}
    </>
  );
};
