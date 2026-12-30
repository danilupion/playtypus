'use client';

import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { changeGuest, introduce } from '@/me/store';
import { Dialog } from '@/ui/Dialog';
import { button, quiet } from '@/ui/styles';

import { type Seat, useRoom } from './context';
import { WhoForm } from './WhoForm';

/** What can be done about someone who's sitting: about oneself, about somebody else as the host, or getting it back. */
export const SeatDialog = ({ seat, onClose }: { seat: Seat; onClose: () => void }) => {
  const t = useTranslations('seat');
  const app = useTranslations('app');
  const { view, mine, ask } = useRoom();
  const wide = css(button.raw({ look: 'outline' }), { w: 'full' });

  const after = (what: Parameters<typeof ask>[0]) => () => {
    void ask(what).then((done) => {
      if (done) {
        onClose();
      }
    });
  };

  if (seat.mine) {
    return (
      <Dialog title={t('title', { name: seat.name })} onClose={onClose}>
        <WhoForm
          start={seat}
          except={seat.id}
          action={app('save')}
          onDone={async (who) => {
            if (await ask({ kind: 'dress', seat: seat.id, ...who })) {
              onClose();
              // Remembered for the next room too, if it's someone this device knows.
              const me = await introduce();
              const guest = me.ok && me.body.guests.find(({ name }) => name === seat.name);
              if (guest) {
                await changeGuest(guest.id, who);
              }
            }
          }}
        />
        <button
          type="button"
          className={wide}
          onClick={after({ kind: 'sitOut', seat: seat.id, out: !seat.sitsOut })}
        >
          {seat.sitsOut ? t('sitIn') : t('sitOut')}
        </button>
        <button type="button" className={wide} onClick={after({ kind: 'stand', seat: seat.id })}>
          {t('stand')}
        </button>
      </Dialog>
    );
  }
  return (
    <Dialog title={t('title', { name: seat.name })} onClose={onClose}>
      {seat.away && mine.length === 0 && (
        <div className={css({ display: 'grid', gap: '1.5' })}>
          <button type="button" className={wide} onClick={after({ kind: 'claim', seat: seat.id })}>
            {t('claim')}
          </button>
          <p className={quiet}>{t('claimHint')}</p>
        </div>
      )}
      {view.hosting && (
        <div className={css({ display: 'grid', gap: '1.5' })}>
          <button type="button" className={wide} onClick={after({ kind: 'remove', seat: seat.id })}>
            {t('remove')}
          </button>
          <p className={quiet}>{t('removeHint')}</p>
        </div>
      )}
    </Dialog>
  );
};
