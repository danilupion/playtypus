'use client';

import { useTranslations } from 'next-intl';
import { type PropsWithChildren, useEffect, useId, useRef } from 'react';
import { css, cx } from 'styled-system/css';

import { Close } from './icons';
import { button, heading } from './styles';

/** The browser's own dialog, so the keyboard and the rest of the page behave. It's there only while it's open. */
export const Dialog = ({
  title,
  onClose,
  full = false,
  keeps = false,
  children,
}: PropsWithChildren<{
  title: string;
  onClose: () => void;
  full?: boolean;
  /** There's something in it to lose: touching outside doesn't close it. */
  keeps?: boolean;
}>) => {
  const t = useTranslations('app');
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    const before = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (before instanceof HTMLElement) {
        before.focus();
      }
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      // Touching outside closes it too, unless something would be lost.
      {...{ closedby: keeps ? 'closerequest' : 'any' }}
      aria-labelledby={titleId}
      onClose={() => {
        // The event comes late: React may have taken it away and put it back, as it does in development.
        if (!dialog.current?.open) {
          onClose();
        }
      }}
      className={cx(
        css({
          bg: 'page',
          color: 'ink',
          p: '0',
          overflow: 'auto',
          overscrollBehavior: 'contain',
          animation: 'appear 0.15s',
          _backdrop: { bg: '#120b2ea6', animation: 'appear 0.15s' },
        }),
        full
          ? css({ w: '100vw', h: '100dvh', maxW: 'none', maxH: 'none', m: '0' })
          : css({
              // A sheet from below on a phone, where thumbs are.
              m: 'auto',
              mb: { base: '0', sm: 'auto' },
              w: 'full',
              maxW: { base: 'none', sm: 'lg' },
              maxH: '92dvh',
              borderTopRadius: 'page',
              borderBottomRadius: { base: '0', sm: 'page' },
            }),
      )}
    >
      <div
        className={css({
          display: 'grid',
          gap: '4',
          p: '4',
          pb: 'max(1rem, env(safe-area-inset-bottom))',
          minH: full ? 'full' : 'auto',
          alignContent: full ? 'start' : 'normal',
        })}
      >
        <div className={css({ display: 'flex', alignItems: 'center', gap: '3' })}>
          <h2 id={titleId} className={cx(heading(), css({ flex: '1', minW: '0' }))}>
            {title}
          </h2>
          <button
            type="button"
            aria-label={t('close')}
            className={button({ look: 'plain', size: 'square' })}
            onClick={onClose}
          >
            <Close />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
};
