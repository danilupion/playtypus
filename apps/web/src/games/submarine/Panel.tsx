import type { Control, SubmarineMove } from '@playtypus/games/submarine/submarine';

import { NUMBERS } from '@playtypus/games/submarine/submarine';
import { useTranslations } from 'next-intl';
import { type CSSProperties, type PropsWithChildren, useRef } from 'react';
import { css, cx } from 'styled-system/css';

import { Clue } from '@/ui/Sprite';
import { display } from '@/ui/styles';
import { usePictureName } from '@/ui/usePictureName';

import { What } from './glyphs';

type Press = (to: number) => void;

const place = css.raw({
  flex: '1 1 0',
  minW: '0',
  minH: '11',
  display: 'grid',
  placeItems: 'center',
  borderRadius: '14px',
  bg: 'soft',
  color: 'ink',
  transition: 'transform 0.1s',
  _active: { transform: 'scale(0.94)' },
});
const toPress = css.raw({
  borderRadius: 'full',
  bg: '#ff6f9f',
  color: '#1a1040',
  boxShadow: 'inset 0 -6px 0 #d83f76',
});
const isHere = css.raw({ bg: 'strong', color: 'onStrong', _active: { transform: 'none' } });

/** One of the places a control can be at. Where it already is, there's nothing to do. */
const Place = ({
  label,
  isButton = false,
  isOn,
  isStuck,
  onPress,
  children = null,
}: PropsWithChildren<{
  label: string;
  isButton?: boolean;
  isOn: boolean;
  isStuck: boolean;
  onPress: () => void;
}>) => {
  const isDone = useRef(false);
  const press = (): void => {
    if (!isStuck && !isOn) {
      onPress();
    }
  };
  return (
    <button
      type="button"
      aria-label={label}
      {...(!isButton && { 'aria-pressed': isOn })}
      aria-disabled={isStuck || isOn}
      onPointerDown={({ button }) => {
        if (button === 0) {
          isDone.current = true;
          press();
        }
      }}
      onPointerLeave={() => {
        isDone.current = false;
      }}
      onClick={() => {
        // A key, or a screen reader: a finger has already done it when it went down.
        if (!isDone.current) {
          press();
        }
        isDone.current = false;
      }}
      className={css(place, isButton && toPress, isOn && isHere)}
    >
      {children}
    </button>
  );
};

const Moves = ({
  control: { kind, picture, at },
  isStuck,
  onPress,
}: {
  control: Control;
  isStuck: boolean;
  onPress: Press;
}) => {
  const t = useTranslations('submarine');
  const name = usePictureName()(picture);
  const glyph = css({ w: '6', h: '6' });
  const press = (to: number) => () => {
    onPress(to);
  };
  switch (kind) {
    case 'button':
      return (
        <Place
          label={t('press', { name })}
          isButton
          isOn={false}
          isStuck={isStuck}
          onPress={press(0)}
        />
      );
    case 'lever':
      return [1, 0].map((to) => (
        <Place
          key={to}
          label={t(to === 1 ? 'setUp' : 'setDown', { name })}
          isOn={at === to}
          isStuck={isStuck}
          onPress={press(to)}
        >
          <What kind="lever" to={to} className={glyph} />
        </Place>
      ));
    case 'dial':
      return NUMBERS.map((to) => (
        <Place
          key={to}
          label={t('setTo', { name, to })}
          isOn={at === to}
          isStuck={isStuck}
          onPress={press(to)}
        >
          <span className={cx(display, css({ fontSize: 'lg' }))}>{to}</span>
        </Place>
      ));
  }
};

/** Their own controls: each is called by its picture, and can be pressed, or is somewhere. */
export const Panel = ({
  controls,
  jammed,
  onMove,
}: {
  controls: readonly Control[];
  /** The one that got them all stuck. */
  jammed: string | null;
  /** None while there's nothing to do but look. */
  onMove?: (move: SubmarineMove) => void;
}) => {
  const t = useTranslations('submarine');
  const nameOf = usePictureName();
  return (
    <ul
      aria-label={t('controls')}
      style={{ '--tall': controls.length > 3 ? 2 : 1 } as CSSProperties}
      className={css(
        {
          w: 'full',
          h: 'full',
          minH: '0',
          display: 'grid',
          gap: '2',
          gridTemplateColumns: 'repeat(var(--tall), minmax(0, 1fr))',
          gridAutoRows: 'minmax(5.1rem, 1fr)',
          transition: 'opacity 0.15s',
        },
        jammed !== null && { opacity: '0.6', animation: 'shake 0.4s' },
      )}
    >
      {controls.map((control) => (
        <li
          key={control.picture}
          data-control={control.picture}
          className={css(
            {
              minW: '0',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.5',
              p: '1.5',
              borderRadius: '20px',
              bg: 'page',
              boxShadow: 'inset 0 0 0 2px token(colors.edge)',
            },
            jammed === control.picture && { boxShadow: 'inset 0 0 0 5px #e0264f' },
          )}
        >
          <span
            className={css({
              flex: '1',
              minH: '0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '2',
              containerType: 'size',
            })}
          >
            <Clue
              clue={control.picture}
              className={css({ flex: 'none', w: 'min(46cqw, 96cqh)' })}
            />
            <b
              className={css({
                minW: '0',
                fontSize: 'clamp(0.72rem, 9cqw, 1.3rem)',
                lineHeight: '1.1',
                overflowWrap: 'anywhere',
                '&::first-letter': { textTransform: 'uppercase' },
              })}
            >
              {nameOf(control.picture)}
            </b>
          </span>
          <span className={css({ display: 'flex', gap: '1.5', h: 'clamp(2.75rem, 11cqh, 5rem)' })}>
            <Moves
              control={control}
              isStuck={jammed !== null || !onMove}
              onPress={(to) => {
                onMove?.({ kind: 'set', picture: control.picture, to });
              }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
};
