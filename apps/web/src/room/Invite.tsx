'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { css, cx } from 'styled-system/css';

import { useLook } from '@/themes/current';
import { Dialog } from '@/ui/Dialog';
import { Qr } from '@/ui/Qr';
import { button, display, field } from '@/ui/styles';

import { useRoom } from './context';
import { nameOfRoom, spokenCode } from './names';
import { useInvitation, useRoomLink } from './useRoomLink';

const FullScreen = ({ onClose }: { onClose: () => void }) => {
  const t = useTranslations('room');
  const { code } = useRoom().view;
  const text = useRoomLink();
  return (
    <Dialog full title={t('scan')} onClose={onClose}>
      <button
        type="button"
        aria-label={t('qr')}
        onClick={onClose}
        className={css({ display: 'block', w: 'min(100%, calc(100dvh - 14rem))', mx: 'auto' })}
      >
        <Qr text={text} />
      </button>
      <p
        className={cx(
          display,
          css({ textAlign: 'center', fontSize: 'min(3.5rem, 13vw)', whiteSpace: 'nowrap' }),
        )}
      >
        {spokenCode(code)}
      </p>
    </Dialog>
  );
};

/** The QR code: always in sight, and full screen when it's touched. On a TV there's nobody to touch it. */
export const QrButton = ({ className }: { className?: string }) => {
  const t = useTranslations('room');
  const { tv } = useRoom();
  const text = useRoomLink();
  const [isOpen, setOpen] = useState(false);
  const paper = css({ display: 'block', bg: '#fff', borderRadius: 'control', overflow: 'hidden' });
  if (tv) {
    return (
      <div role="img" aria-label={t('qr')} className={cx(paper, className)}>
        <Qr text={text} />
      </div>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-label={t('qrBigger')}
        className={cx(paper, className)}
        onClick={() => {
          setOpen(true);
        }}
      >
        <Qr text={text} />
      </button>
      {isOpen && (
        <FullScreen
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
};

/** The code, a letter in each tile. */
export const Code = ({ className }: { className?: string }) => {
  const t = useTranslations('room');
  const { surface } = useLook();
  const { code } = useRoom().view;
  const letters = code.split('');
  return (
    <div
      role="img"
      aria-label={t('code', { code: letters.join(' ') })}
      className={cx(
        css({ display: 'grid', gap: '4px', '& > span': { minH: '12' } }),
        surface.code,
        className,
      )}
    >
      {[...letters.slice(0, 3), null, ...letters.slice(3)].map((letter, index) =>
        letter === null ? (
          <i key="gap" />
        ) : (
          <span
            key={index}
            className={cx(
              surface.letter,
              display,
              css({
                display: 'grid',
                placeItems: 'center',
                fontSize: 'calc(1.7rem * token(sizes.displayScale))',
              }),
            )}
          >
            {letter}
          </span>
        ),
      )}
    </div>
  );
};

/** Sends the link the way the phone knows, or copies it. */
export const ShareButton = () => {
  const t = useTranslations('room');
  const locale = useLocale();
  const { view, tell } = useRoom();
  const url = useInvitation();
  const [isStuck, setStuck] = useState(false);
  const share = async (): Promise<void> => {
    const text = t('shareText', { room: nameOfRoom(locale, view.name) });
    // On a computer the system's own window is more in the way than a link to paste.
    if ('share' in navigator && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ text, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      tell(t('copied'));
    } catch {
      setStuck(true);
    }
  };
  return (
    <>
      <button type="button" className={button()} onClick={() => void share()}>
        {t('share')}
      </button>
      {isStuck && (
        <Dialog
          title={t('copyIt')}
          onClose={() => {
            setStuck(false);
          }}
        >
          <input
            readOnly
            aria-label={t('copyIt')}
            value={url}
            className={field}
            onFocus={(event) => {
              event.target.select();
            }}
          />
        </Dialog>
      )}
    </>
  );
};
