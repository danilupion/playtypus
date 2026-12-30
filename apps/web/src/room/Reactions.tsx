'use client';

import { reactions } from '@playtypus/room/room';
import { useTranslations } from 'next-intl';
import { use } from 'react';
import { css } from 'styled-system/css';

import { Sign } from '@/ui/Sprite';
import { button } from '@/ui/styles';

import { ShownReactions, useRoom } from './context';

/** What this player has just reacted with, over them, for a moment. Its parent is where it's placed. */
export const ReactionOn = ({ seat }: { seat: string }) =>
  use(ShownReactions)
    .filter((shown) => shown.seat === seat)
    .slice(-1)
    .map(({ key, reaction }) => (
      <span
        key={key}
        aria-hidden="true"
        className={css({
          position: 'absolute',
          left: '50%',
          bottom: '45%',
          w: '14',
          ml: '-7',
          zIndex: '5',
          pointerEvents: 'none',
          animation: 'rise 2.6s forwards',
          filter: 'drop-shadow(0 3px 3px #0005)',
        })}
      >
        <Sign sign={reaction} className={css({ w: 'full' })} />
      </span>
    ));

/** The six there are. They're sent for whoever plays on this device, or the one whose turn it is if they're several. */
export const ReactionButtons = ({ seat, onSent }: { seat: string; onSent?: () => void }) => {
  const t = useTranslations();
  const { ask } = useRoom();
  return (
    <div
      role="group"
      aria-label={t('match.react')}
      className={css({ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '1.5' })}
    >
      {reactions.map((reaction) => (
        <button
          key={reaction}
          type="button"
          aria-label={t(`reactions.${reaction}`)}
          className={css(button.raw({ look: 'plain' }), { px: '0', py: '1' })}
          onClick={() => {
            void ask({ kind: 'react', seat, reaction });
            onSent?.();
          }}
        >
          <Sign sign={reaction} className={css({ w: 'min(100%, 2.4rem)' })} />
        </button>
      ))}
    </div>
  );
};
