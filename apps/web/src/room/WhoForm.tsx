'use client';

import type { Messages } from '@playtypus/i18n/catalog';
import type { GuestInput } from '@playtypus/protocol/http';
import type { Theme } from '@playtypus/room/room';

import { guestInput } from '@playtypus/protocol/http';
import { limits } from '@playtypus/room/room';
import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { css, cx } from 'styled-system/css';

import { useLook, useThemeId } from '@/themes/current';
import { button, field, hidden } from '@/ui/styles';

import { useRoom } from './context';

const avatars = Array.from({ length: limits.avatars }, (_, index) => index + 1);
type MarkKey = keyof Messages['marks'][Theme];

/** A name and a picture, which is all anyone says about themselves. */
export const WhoForm = ({
  start,
  except = null,
  action,
  onDone,
  children,
}: {
  start: GuestInput | null;
  /** The seat that's changing: its own picture isn't taken. */
  except?: string | null;
  action: string;
  onDone: (who: GuestInput) => Promise<void>;
  children?: React.ReactNode;
}) => {
  const t = useTranslations('me');
  const marks = useTranslations('marks');
  const theme = useThemeId();
  const { Mark } = useLook();
  const { view } = useRoom();
  const [id, problem] = [useId(), useId()];
  const taken = new Map(
    view.seats.filter((seat) => seat.id !== except).map((seat) => [seat.avatar, seat.name]),
  );
  const [name, setName] = useState(start?.name ?? '');
  const [liked, setLiked] = useState<number | null>(start?.avatar ?? null);
  const [isBad, setBad] = useState(false);
  const [isBusy, setBusy] = useState(false);
  const free = avatars.filter((avatar) => !taken.has(avatar));
  // Somebody may take it while they're deciding.
  const avatar = liked !== null && !taken.has(liked) ? liked : (free[0] ?? 1);
  return (
    <form
      noValidate
      className={css({ display: 'grid', gap: '3' })}
      onSubmit={(event) => {
        event.preventDefault();
        const who = guestInput.safeParse({ name, avatar });
        setBad(!who.success);
        if (who.success) {
          setBusy(true);
          void onDone(who.data).finally(() => {
            setBusy(false);
          });
        }
      }}
    >
      <div>
        <label htmlFor={id} className={css({ display: 'block', fontWeight: '800', mb: '1.5' })}>
          {t('name')}
        </label>
        <input
          id={id}
          value={name}
          maxLength={20}
          autoComplete="off"
          enterKeyHint="go"
          aria-invalid={isBad}
          aria-describedby={isBad ? problem : undefined}
          className={field}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        {isBad && (
          <p id={problem} role="alert" className={css({ fontWeight: '800', mt: '1' })}>
            {t('badName')}
          </p>
        )}
      </div>
      <fieldset className={css({ minW: '0' })}>
        <legend className={css({ fontWeight: '800', mb: '1.5' })}>{t('avatar')}</legend>
        <div className={css({ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))' })}>
          {avatars.map((each) => {
            const mark = marks(`${theme}.${String(each) as MarkKey}`);
            const holder = taken.get(each);
            return (
              <label
                key={each}
                className={css({
                  display: 'grid',
                  placeItems: 'center',
                  p: '0.5',
                  borderRadius: '14px',
                  cursor: 'pointer',
                  '&:has(:checked)': { boxShadow: 'inset 0 0 0 4px token(colors.ink)', bg: 'soft' },
                  '&:has(:focus-visible)': {
                    outline: '4px solid token(colors.ink)',
                    outlineOffset: '2px',
                  },
                  '&:has(:disabled)': { opacity: '0.25', cursor: 'default' },
                })}
              >
                <input
                  type="radio"
                  name={`${id}-avatar`}
                  className={hidden}
                  aria-label={holder === undefined ? mark : t('taken', { mark, name: holder })}
                  checked={each === avatar}
                  disabled={holder !== undefined}
                  onChange={() => {
                    setLiked(each);
                  }}
                />
                <Mark avatar={each} className={css({ w: 'full', maxW: '16' })} />
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className={css({ display: 'flex', gap: '2', flexWrap: 'wrap' })}>
        <button type="submit" disabled={isBusy} className={cx(button(), css({ flex: '1' }))}>
          {action}
        </button>
        {children}
      </div>
    </form>
  );
};
