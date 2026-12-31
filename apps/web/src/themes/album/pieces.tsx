import { css, cx } from 'styled-system/css';

import type { Look, SeatProps } from '../look';

import { shapes } from './shapes';

const Face = ({ at: [x, y, size] }: { at: readonly [number, number, number] }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`} fill="#1a1040">
    <ellipse cx="-9" cy="-4" rx="4.500" ry="6.500" />
    <ellipse cx="9" cy="-4" rx="4.500" ry="6.500" />
    <path
      d="M-9 8c4 7 14 7 18 0"
      fill="none"
      stroke="#1a1040"
      strokeWidth="4"
      strokeLinecap="round"
    />
  </g>
);

export const Mark: Look['Mark'] = ({ avatar, className }) => {
  const shape = shapes[avatar - 1] ?? shapes[0];
  return shape ? (
    <svg
      viewBox="-10 -10 120 120"
      data-avatar={avatar}
      aria-hidden="true"
      className={cx(css({ filter: 'drop-shadow(0 2px 2px #1a104044)', flex: 'none' }), className)}
    >
      <g strokeLinejoin="round">
        <path d={shape.path} fill="#fff" stroke="#fff" strokeWidth="20" />
        <path d={shape.path} fill="var(--mark-line)" stroke="var(--mark-line)" strokeWidth="9" />
        <path d={shape.path} fill="var(--mark)" stroke="var(--mark)" strokeWidth="2" />
      </g>
      <Face at={shape.face} />
    </svg>
  ) : null;
};

const name = css({
  maxW: 'full',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontWeight: '800',
});
const small = css({ fontSize: 'xs', lineHeight: '1.2' });

export const Seat = ({ avatar, name: called, note, faded }: SeatProps) => (
  <span className={css({ display: 'grid', justifyItems: 'center', w: 'full', minW: '0' })}>
    <Mark
      avatar={avatar}
      className={cx(
        css({ w: '20', h: '20', transform: 'rotate(-4deg)' }),
        faded && css({ opacity: '0.4' }),
      )}
    />
    <span className={cx(name, css({ fontSize: 'lg', lineHeight: '1.2' }))}>{called}</span>
    {note !== undefined && <span className={small}>{note}</span>}
  </span>
);

export const Score: Look['Score'] = ({
  avatar,
  name: called,
  note,
  count,
  active,
  faded,
  small: tight,
}) => (
  <span
    data-avatar={avatar}
    className={css(
      {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        alignContent: 'center',
        justifyContent: 'center',
        columnGap: '1',
        w: 'full',
        h: 'full',
        p: '1',
        borderRadius: '16px',
      },
      active && { bg: 'var(--mark)', boxShadow: 'inset 0 0 0 3px token(colors.ink)' },
      tight && { flexWrap: { base: 'nowrap', _wide: 'wrap' }, minH: '9' },
    )}
  >
    <Mark
      avatar={avatar}
      className={cx(
        tight ? css({ w: { base: '7', _wide: '12' } }) : css({ w: { base: '9', _wide: '20' } }),
        faded && css({ opacity: '0.4' }),
      )}
    />
    {count !== undefined && (
      <b
        className={css({
          fontFamily: 'display',
          fontWeight: 'display',
          fontSize: tight ? { base: 'md', _wide: '2xl' } : { base: 'xl', _wide: '4xl' },
          lineHeight: '1',
        })}
      >
        {count}
      </b>
    )}
    <span
      className={cx(
        name,
        tight
          ? css({
              fontSize: { base: 'xs', _wide: 'md' },
              w: { _wide: 'full' },
              textAlign: 'center',
            })
          : css({ fontSize: { base: 'sm', _wide: 'lg' }, w: 'full', textAlign: 'center' }),
        css({ lineHeight: '1.15' }),
      )}
    >
      {called}
    </span>
    {note !== undefined && (
      <span className={cx(small, css({ w: 'full', textAlign: 'center' }))}>{note}</span>
    )}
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
      backgroundImage: 'url(/themes/album/back.svg)',
      backgroundSize: '86% auto',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
    })}
  />
);

export const CardFront: Look['CardFront'] = ({ owner, settled = false, children }) => (
  <span
    data-avatar={owner?.avatar}
    className={cx(
      css({
        position: 'relative',
        display: 'grid',
        placeItems: 'center',
        w: 'full',
        h: 'full',
        borderRadius: 'card',
        bg: 'page',
        transition: 'background 0.2s 0.35s',
      }),
      owner
        ? css({
            backgroundImage:
              'repeating-conic-gradient(from 0deg at 50% 56%, var(--mark) 0 15deg, color-mix(in srgb, var(--mark) 62%, #fff) 15deg 30deg)',
          })
        : css({ boxShadow: 'inset 0 0 0 4px token(colors.frame)' }),
    )}
  >
    {children}
    {owner && (
      <span
        className={cx(
          css({ position: 'absolute', right: '-8%', bottom: '-7%', w: 'clamp(22px, 52%, 72px)' }),
          !settled && css({ animation: 'pop 0.35s 0.4s backwards' }),
        )}
      >
        <Mark avatar={owner.avatar} className={css({ w: 'full', transform: 'rotate(8deg)' })} />
      </span>
    )}
  </span>
);

export const Platypus: Look['Platypus'] = ({ className }) => (
  // eslint-disable-next-line @next/next/no-img-element -- a drawing of ours, already the size it's shown at
  <img src="/themes/album/platypus.webp" alt="" width="560" height="603" className={className} />
);
