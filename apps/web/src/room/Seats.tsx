'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { css, cx } from 'styled-system/css';

import { useLook } from '@/themes/current';
import { Dialog } from '@/ui/Dialog';
import { Phone } from '@/ui/icons';
import { button } from '@/ui/styles';

import { hasOptions, type Seat, useRoom } from './context';
import { ReactionOn } from './Reactions';
import { SeatDialog } from './SeatDialog';
import { useLastGuest, useSitDown } from './useSitDown';
import { WhoForm } from './WhoForm';

const COLUMNS = 4;

const useNote = () => {
  const t = useTranslations('room');
  // It's a device that hosts, and whoever took the first seat on it speaks for it.
  const host = useRoom().view.seats.find((seat) => seat.host)?.id;
  return (seat: Seat): string | undefined => {
    if (seat.away) {
      return t('away');
    }
    if (seat.sitsOut) {
      return t('sitsOut');
    }
    return seat.id === host ? t('host') : undefined;
  };
};

const OneSeat = ({ seat, onOpen }: { seat: Seat; onOpen: () => void }) => {
  const { Seat: Drawn } = useLook();
  const t = useTranslations('room');
  const room = useRoom();
  const note = useNote()(seat);
  const wins = seat.wins > 0 ? t('wins', { count: seat.wins }) : undefined;
  const drawn = (
    <Drawn
      avatar={seat.avatar}
      name={seat.name}
      note={[note, wins].filter(Boolean).join(' · ') || undefined}
      faded={seat.away || seat.sitsOut}
    />
  );
  return (
    <li className={css({ position: 'relative', minW: '0' })}>
      {hasOptions(seat, room) ? (
        <button
          type="button"
          className={css({ display: 'block', w: 'full', borderRadius: '14px' })}
          onClick={onOpen}
        >
          {drawn}
        </button>
      ) : (
        drawn
      )}
      <ReactionOn seat={seat.id} />
    </li>
  );
};

/** Everyone who's sitting, with those who share a phone together. */
export const Seats = () => {
  const { surface } = useLook();
  const t = useTranslations('room');
  const { view, mine, tv } = useRoom();
  const [open, setOpen] = useState<string | null>(null);
  const [isAdding, setAdding] = useState(false);
  const chosen = view.seats.find((seat) => seat.id === open);
  const alone = view.seats.filter((seat) => seat.shares === null);
  const groups = [...new Set(view.seats.map((seat) => seat.shares))].filter(
    (group) => group !== null,
  );
  const show = (seat: Seat) => (
    <OneSeat
      key={seat.id}
      seat={seat}
      onOpen={() => {
        setOpen(seat.id);
      }}
    />
  );
  return (
    <section aria-label={t('players')} className={css({ display: 'grid', gap: '2' })}>
      {view.seats.length === 0 && <p>{t('empty')}</p>}
      <ul
        className={cx(
          css({
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            alignItems: 'start',
          }),
          surface.seats,
        )}
      >
        {alone.map(show)}
        {groups.map((group) => {
          const people = view.seats.filter((seat) => seat.shares === group);
          const across = Math.min(people.length, COLUMNS);
          return (
            <li
              key={`g${group}`}
              className={surface.together}
              style={{ gridColumn: `span ${across}` }}
            >
              <ul
                className={css({ display: 'grid', rowGap: '2' })}
                style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}
              >
                {people.map(show)}
              </ul>
              <p
                className={css({
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '1',
                  fontSize: 'sm',
                  pt: '1',
                  '& svg': { w: '5', h: '5' },
                })}
              >
                <Phone />
                {t('sharing')}
              </p>
            </li>
          );
        })}
      </ul>
      {!tv && mine.length > 0 && (
        <button
          type="button"
          className={css(button.raw({ look: 'link' }), { justifySelf: 'start' })}
          onClick={() => {
            setAdding(true);
          }}
        >
          {t('add')}
        </button>
      )}
      {view.watching > 0 && (
        <p className={css({ fontSize: 'sm' })}>{t('watching', { count: view.watching })}</p>
      )}
      {chosen && (
        <SeatDialog
          seat={chosen}
          onClose={() => {
            setOpen(null);
          }}
        />
      )}
      {isAdding && (
        <SitDialog
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
    </section>
  );
};

/** For whoever sits down next to someone, or during a match. */
export const SitDialog = ({ onClose }: { onClose: () => void }) => {
  const t = useTranslations('me');
  const { mine } = useRoom();
  const { isReady, guest } = useLastGuest();
  const sitDown = useSitDown();
  return (
    <Dialog title={mine.length > 0 ? t('another') : t('title')} onClose={onClose}>
      {isReady && (
        <WhoForm
          start={guest}
          action={mine.length > 0 ? t('add') : t('sit')}
          onDone={async (who) => {
            if (await sitDown(who)) {
              onClose();
            }
          }}
        />
      )}
    </Dialog>
  );
};
