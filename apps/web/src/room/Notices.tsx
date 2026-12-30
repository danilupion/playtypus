'use client';

import type { ReactNode } from 'react';

import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { button } from '@/ui/styles';

import { useRoom } from './context';

export const Notice = ({ children }: { children: ReactNode }) => (
  <div
    role="status"
    className={css({
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: '2',
      bg: 'accent',
      color: 'ink',
      borderRadius: 'control',
      px: '3.5',
      py: '2',
      fontWeight: '700',
    })}
  >
    {children}
  </div>
);

/** What somebody has to answer or know, wherever in the room they are. */
export const Notices = () => {
  const t = useTranslations();
  const { view, ask } = useRoom();
  const nameOf = (id: string): string => view.seats.find((seat) => seat.id === id)?.name ?? '';
  return (
    <>
      {view.claims.map((seat) => (
        <Notice key={seat}>
          <span className={css({ flex: '1 1 14rem' })}>
            {t('seat.asking', { name: nameOf(seat) })}
          </span>
          <button
            type="button"
            className={button()}
            onClick={() => void ask({ kind: 'answer', seat, give: true })}
          >
            {t('seat.give')}
          </button>
          <button
            type="button"
            className={button({ look: 'plain' })}
            onClick={() => void ask({ kind: 'answer', seat, give: false })}
          >
            {t('seat.deny')}
          </button>
        </Notice>
      ))}
      {view.asking !== null && <Notice>{t('seat.asked', { name: nameOf(view.asking) })}</Notice>}
      {view.notice === 'gameChanged' && <Notice>{t('room.gameChanged')}</Notice>}
    </>
  );
};
