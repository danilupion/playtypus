'use client';

import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { Dialog } from '@/ui/Dialog';
import { button, quiet } from '@/ui/styles';
import { LanguageButton, SoundButton } from '@/ui/TopBar';

import { useRoom } from './context';
import { ReactionButtons } from './Reactions';

const group = css({ display: 'grid', gap: '1.5' });
const wide = css(button.raw({ look: 'outline' }), { w: 'full' });

/** What's done once in a while: closing the room, a new code, leaving. During a match, reacting is the first thing. */
export const RoomOptions = ({
  reactAs,
  onClose,
}: {
  reactAs?: string | undefined;
  onClose: () => void;
}) => {
  const t = useTranslations();
  const { view, mine, ask } = useRoom();
  const isPlaying = view.match !== null && view.match.result === null;
  return (
    <Dialog title={view.match ? t('match.menu') : t('room.options')} onClose={onClose}>
      {reactAs !== undefined && <ReactionButtons seat={reactAs} onSent={onClose} />}
      {view.match && (
        <div className={css({ display: 'flex', gap: '2' })}>
          <LanguageButton className={css({ boxShadow: 'inset 0 0 0 2px token(colors.edge)' })} />
          <SoundButton className={css({ boxShadow: 'inset 0 0 0 2px token(colors.edge)' })} />
        </div>
      )}
      {view.hosting && (
        <>
          {isPlaying && (
            <div className={group}>
              <button
                type="button"
                className={wide}
                onClick={() => {
                  void ask({ kind: 'toLobby' });
                  onClose();
                }}
              >
                {t('match.end')}
              </button>
              <p className={quiet}>{t('match.endHint')}</p>
            </div>
          )}
          <button
            type="button"
            className={wide}
            onClick={() => {
              void ask({ kind: 'lock', locked: !view.locked });
              onClose();
            }}
          >
            {view.locked ? t('room.unlock') : t('room.lock')}
          </button>
          <div className={group}>
            <button
              type="button"
              className={wide}
              onClick={() => {
                void ask({ kind: 'newCode' });
                onClose();
              }}
            >
              {t('room.newCode')}
            </button>
            <p className={quiet}>{t('room.newCodeHint')}</p>
          </div>
        </>
      )}
      <div className={group}>
        <button
          type="button"
          className={wide}
          onClick={() => {
            void ask({ kind: 'leave' });
          }}
        >
          {t('room.leave')}
        </button>
        {mine.length > 1 && <p className={quiet}>{t('room.leaveAll')}</p>}
      </div>
    </Dialog>
  );
};
