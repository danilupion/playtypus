import { css, cx } from 'styled-system/css';

import type { Look, SeatProps } from '../look';

import { initialOf } from './initial';

const cloth = css({
  bg: 'var(--mark)',
  backgroundImage: 'var(--towel)',
  backgroundSize: 'var(--towel-size)',
  backgroundPosition: 'center',
});
/** The fringe, and the shadow on the tiles. */
const towel = cx(
  cloth,
  css({
    borderBlock: '4px dashed #fff',
    borderRadius: '4px',
    boxShadow: '0 4px 0 #e08f78',
  }),
);

export const Mark: Look['Mark'] = ({ avatar, className }) => (
  <span
    aria-hidden="true"
    className={cx(
      css({ display: 'grid', placeItems: 'center', aspectRatio: '1', flex: 'none' }),
      className,
    )}
  >
    <span
      data-avatar={avatar}
      className={cx(towel, css({ display: 'block', w: '76%', h: '92%' }))}
    />
  </span>
);

const name = css({
  display: 'block',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});
const chip = css.raw({
  display: 'block',
  bg: 'page',
  color: 'ink',
  borderRadius: '12px',
  textAlign: 'center',
  px: '1.5',
  py: '1',
  maxW: '92%',
  minW: '76%',
});

/** The towel fades, and what's written on it doesn't. */
const washed = css({
  position: 'relative',
  _before: { content: '""', position: 'absolute', inset: '0', bg: '#ffffffa6' },
  '& > *': { position: 'relative' },
});

export const Seat = ({ avatar, name: called, note, faded }: SeatProps) => (
  <span
    data-avatar={avatar}
    className={cx(
      towel,
      css({ display: 'grid', placeItems: 'center', w: 'full', minH: '28' }),
      faded && washed,
    )}
  >
    <span className={css(chip)}>
      <span className={cx(name, css({ fontFamily: 'display', fontSize: 'xl', lineHeight: '1.2' }))}>
        {called}
      </span>
      {note !== undefined && (
        <span className={css({ fontSize: 'xs', lineHeight: '1.2', display: 'block' })}>{note}</span>
      )}
    </span>
  </span>
);

export const Score: Look['Score'] = ({
  avatar,
  name: called,
  note,
  count,
  active,
  faded,
  small,
}) => (
  <span
    data-avatar={avatar}
    className={cx(
      towel,
      css({ display: 'grid', placeItems: 'center', w: 'full', h: 'full', p: '1' }),
      active && css({ outline: '3px solid token(colors.ink)', outlineOffset: '1px' }),
      faded && washed,
    )}
  >
    <span
      className={css(
        chip,
        small && {
          display: { base: 'flex', _wide: 'block' },
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1',
          py: '0.5',
          px: '1',
        },
        active && { bg: 'strong', color: 'onStrong' },
      )}
    >
      {count !== undefined && (
        <span
          className={css({
            display: 'block',
            fontFamily: 'display',
            fontSize: small ? { base: 'lg', _wide: '3xl' } : { base: '2xl', _wide: '6xl' },
            lineHeight: '1',
          })}
        >
          {count}
        </span>
      )}
      <span
        className={cx(
          name,
          css({
            fontSize: small ? { base: 'xs', _wide: 'md' } : { base: 'sm', _wide: 'xl' },
            lineHeight: '1.15',
          }),
        )}
      >
        {called}
      </span>
      {note !== undefined && (
        <span className={css({ fontSize: 'xs', lineHeight: '1.1', display: 'block' })}>{note}</span>
      )}
    </span>
  </span>
);

export const CardBack = () => (
  <span
    className={css({
      display: 'block',
      w: 'full',
      h: 'full',
      borderRadius: 'card',
      bg: 'cardBack',
      backgroundImage: 'url(/themes/pool/back.svg)',
      backgroundSize: 'auto min(66%, 92px)',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
      boxShadow: 'inset 0 0 0 3px #fff',
    })}
  />
);

export const CardFront: Look['CardFront'] = ({
  owner,
  settled = false,
  full = false,
  children,
}) => (
  <span
    data-avatar={owner?.avatar}
    className={cx(
      css({ position: 'relative', display: 'grid', placeItems: 'center', w: 'full', h: 'full' }),
      owner
        ? cx(
            cloth,
            css({
              borderRadius: '4px',
              borderBlock: '4px dashed #fff',
              transition: 'background 0.2s 0.35s, border-radius 0.2s 0.35s',
            }),
          )
        : css({ bg: 'page', borderRadius: 'card' }),
    )}
  >
    {owner && (
      <span
        className={cx(
          css({ position: 'absolute', bg: 'page' }),
          full
            ? css({ inset: '14px', borderRadius: 'card' })
            : css({
                inset: '0',
                m: 'auto',
                maxW: '86%',
                maxH: '86%',
                aspectRatio: '1',
                borderRadius: 'full',
              }),
        )}
      />
    )}
    <span
      className={css({
        position: 'relative',
        display: 'grid',
        placeItems: 'center',
        w: 'full',
        h: 'full',
      })}
    >
      {children}
    </span>
    {owner && (
      <span
        className={cx(
          css({
            position: 'absolute',
            right: '-5%',
            top: '-7%',
            w: 'clamp(18px, 36%, 44px)',
            aspectRatio: '1',
            display: 'grid',
            placeItems: 'center',
            borderRadius: 'full',
            bg: 'strong',
            color: 'onStrong',
            fontWeight: '800',
            fontSize: 'clamp(11px, 1.8vmin, 26px)',
            lineHeight: '1',
          }),
          !settled && css({ animation: 'pop 0.35s 0.4s backwards' }),
        )}
      >
        {initialOf(owner.name)}
      </span>
    )}
  </span>
);

export const Platypus: Look['Platypus'] = ({ className }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a drawing of ours, already the size it's shown at
  <img
    src="/themes/pool/platypus.svg"
    alt=""
    width="308"
    height="208"
    className={cx(
      css({ transform: 'rotate(-18deg)', filter: 'drop-shadow(-8px 16px 0 #0b6f8f55)' }),
      className,
    )}
  />
);
