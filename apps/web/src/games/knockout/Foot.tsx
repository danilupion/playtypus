import type { Hand, KnockoutView } from '@playtypus/games/knockout/knockout';

import { beats } from '@playtypus/games/knockout/knockout';
import { useLocale, useTranslations } from 'next-intl';
import { type CSSProperties, useId } from 'react';
import { css, cx } from 'styled-system/css';

import { Sign } from '@/ui/Sprite';

import type { MatchProps } from '../game-ui';

import { isOut, tableOf } from './tables';

/** The hands to choose from, for whoever has to. */
export const Foot = ({ view, mine, act }: MatchProps<KnockoutView>) => {
  const t = useTranslations('knockout');
  const locale = useLocale();
  const id = useId();
  const { phase } = view;
  const [me] = mine;
  if (me === undefined || isOut(view, me) || phase.kind === 'over') {
    return null;
  }
  const chosen = phase.kind === 'throw' ? phase.mine[me] : undefined;
  const canChoose = phase.kind === 'throw' && !chosen && tableOf(view, me) !== undefined;
  const beaten = (hand: Hand): string =>
    t('beats', {
      hands: new Intl.ListFormat(locale).format(
        beats[hand]
          .filter((other) => view.hands.includes(other))
          .map((other) => t(`hands.${other}`).toLocaleLowerCase(locale)),
      ),
    });
  return (
    <div
      role="group"
      aria-label={t('settings.hands')}
      className={css({
        display: 'grid',
        gap: '2',
        maxW: '2xl',
        mx: 'auto',
        w: 'full',
        gridTemplateColumns: 'repeat(var(--hands), minmax(0, 1fr))',
        // At the board's side, one under another.
        _wide: { gridTemplateColumns: 'repeat(var(--beside), minmax(0, 1fr))' },
        _low: { gridTemplateColumns: 'repeat(var(--beside), minmax(0, 1fr))' },
      })}
      style={
        {
          '--hands': view.hands.length,
          '--beside': view.hands.length > 3 ? 2 : 1,
        } as CSSProperties
      }
    >
      {view.hands.map((hand) => (
        <button
          key={hand}
          type="button"
          aria-pressed={chosen === hand}
          aria-disabled={!canChoose}
          aria-describedby={`${id}-${hand}`}
          onClick={() => {
            if (canChoose) {
              act(me, { kind: 'throw', hand });
            }
          }}
          className={cx(
            css({
              display: 'grid',
              justifyItems: 'center',
              alignContent: 'center',
              gap: '1',
              minH: '24',
              p: '2',
              borderRadius: '20px',
              bg: 'page',
              boxShadow: 'inset 0 0 0 2px token(colors.edge)',
              transition: 'transform 0.15s, opacity 0.2s',
              fontWeight: '800',
              fontSize: 'sm',
            }),
            canChoose
              ? css({
                  _hover: { transform: 'translateY(-3px)' },
                  _active: { transform: 'scale(0.95)' },
                })
              : css({ cursor: 'default' }),
            !canChoose && chosen !== hand && css({ opacity: '0.4' }),
            chosen === hand &&
              css({ bg: 'accent', boxShadow: 'inset 0 0 0 4px token(colors.ink)' }),
          )}
        >
          <Sign sign={hand} className={css({ w: { base: 'min(100%, 4.5rem)', _low: '12' } })} />
          {t(`hands.${hand}`)}
          <span id={`${id}-${hand}`} hidden>
            {beaten(hand)}
          </span>
        </button>
      ))}
    </div>
  );
};
