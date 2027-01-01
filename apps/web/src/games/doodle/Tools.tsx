import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import type { Brush } from './useDrawing';

import { colours } from './colours';
import { Thing } from './Thing';

const tool = css.raw({
  minW: '0',
  display: 'grid',
  placeItems: 'center',
  borderRadius: '16px',
  bg: 'page',
  color: 'ink',
  boxShadow: 'inset 0 0 0 2px token(colors.edge)',
  _disabled: { opacity: '0.4' },
  _active: { transform: 'scale(0.94)' },
});
const isOn = css.raw({ bg: 'strong', color: 'onStrong' });
/** In a line, or in two where there's more height than width for them. */
const row = css.raw({
  display: 'grid',
  gap: '1.5',
  w: 'full',
  gridAutoRows: 'minmax(2.75rem, 4.5rem)',
  minH: '0',
});
const six = css(row, {
  gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
  '@container (min-aspect-ratio: 1/1)': { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
});
const four = css(row, {
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  '@container (min-aspect-ratio: 1/1)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
});

const Glyph = ({ d, width = 5 }: { d: string; width?: number }) => (
  <svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true">
    <path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** What to draw, so that it isn't forgotten, and what to draw it with. */
export const Tools = ({
  picture,
  brush,
  isBlank,
  onBrush,
  onUndo,
  onClear,
}: {
  picture: string;
  brush: Brush;
  isBlank: boolean;
  onBrush: (brush: Brush) => void;
  onUndo: () => void;
  onClear: () => void;
}) => {
  const t = useTranslations('doodle');
  return (
    <div
      role="group"
      aria-label={t('tools')}
      className={css({
        w: 'full',
        h: 'full',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '1.5',
      })}
    >
      <div role="group" aria-label={t('colours')} className={six}>
        {colours.map((value, colour) => (
          <button
            key={value}
            type="button"
            aria-label={t('colour', { colour: String(colour) })}
            aria-pressed={brush.colour === colour}
            className={css(
              tool,
              brush.colour === colour && { boxShadow: 'inset 0 0 0 4px token(colors.strong)' },
            )}
            onClick={() => {
              onBrush({ ...brush, colour });
            }}
          >
            <span
              style={{ background: value }}
              className={css({ w: 'min(70%, 2rem)', aspectRatio: '1', borderRadius: 'full' })}
            />
          </button>
        ))}
      </div>
      <div className={four}>
        <span className={css(tool, { bg: 'accent', boxShadow: 'none', _active: {} })}>
          <Thing picture={picture} className={css({ w: '9' })} />
        </span>
        <button
          type="button"
          aria-label={t('thick')}
          aria-pressed={brush.thick}
          className={css(tool, brush.thick && isOn)}
          onClick={() => {
            onBrush({ ...brush, thick: !brush.thick });
          }}
        >
          <Glyph d="M8 24c6-12 10-12 14-4s8 4 10-2" width={11} />
        </button>
        <button
          type="button"
          aria-label={t('undo')}
          disabled={isBlank}
          className={css(tool)}
          onClick={onUndo}
        >
          <Glyph d="M8 15h16a9 9 0 0 1 0 18H13M15 7l-8 8 8 8" />
        </button>
        <button
          type="button"
          aria-label={t('clear')}
          disabled={isBlank}
          className={css(tool)}
          onClick={onClear}
        >
          <Glyph d="M7 11h26M15 11V6h10v5M11 11l2 23h14l2-23M17 18v9M23 18v9" width={4} />
        </button>
      </div>
    </div>
  );
};
