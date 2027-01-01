import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { button, display } from '@/ui/styles';
import { usePictureName } from '@/ui/usePictureName';

import { Thing } from './Thing';

/** One of three to draw, each with its name: some can be seen as more than one thing. */
export const Choosing = ({
  offer,
  onChoose,
  onPass,
}: {
  offer: readonly string[];
  onChoose: (picture: string) => void;
  onPass: () => void;
}) => {
  const t = useTranslations('doodle');
  const nameOf = usePictureName();
  return (
    <div
      className={css({
        w: 'full',
        h: 'full',
        maxW: '4xl',
        maxH: 'min(46rem, 190cqw)',
        display: 'grid',
        gridTemplateRows: 'minmax(0, 1fr) auto',
        justifyItems: 'center',
        gap: '3',
      })}
    >
      <div
        role="group"
        aria-label={t('offer')}
        className={css({
          w: 'full',
          display: 'grid',
          gap: '2.5',
          gridAutoRows: 'minmax(0, 1fr)',
          '@container (min-aspect-ratio: 1/1)': { gridTemplateColumns: 'repeat(3, 1fr)' },
        })}
      >
        {offer.map((picture) => (
          <button
            key={picture}
            type="button"
            data-offer={picture}
            className={css({
              containerType: 'size',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              alignContent: 'center',
              justifyContent: 'center',
              gap: '2 5',
              minH: '0',
              borderRadius: '24px',
              bg: 'page',
              boxShadow: 'inset 0 0 0 3px token(colors.edge)',
              transition: 'transform 0.1s',
              _active: { transform: 'scale(0.96)' },
              '@container (min-aspect-ratio: 1/1)': { flexDirection: 'column', flexWrap: 'nowrap' },
            })}
            onClick={() => {
              onChoose(picture);
            }}
          >
            <Thing picture={picture} className={css({ w: 'min(70cqh, 60cqw)' })} />
            <span
              className={css({
                fontWeight: '800',
                fontSize: 'clamp(1rem, 7cqw, 1.6rem)',
                lineHeight: '1.1',
                '&::first-letter': { textTransform: 'uppercase' },
              })}
            >
              {nameOf(picture)}
            </span>
          </button>
        ))}
      </div>
      <button type="button" className={button({ look: 'plain' })} onClick={onPass}>
        {t('pass')}
      </button>
    </div>
  );
};

/** What it was, stuck on the corner of the drawing. */
export const Answer = ({ picture }: { picture: string }) => {
  const nameOf = usePictureName();
  return (
    <span
      className={css({
        position: 'absolute',
        right: '3%',
        bottom: '3%',
        display: 'flex',
        alignItems: 'center',
        gap: '2',
        maxW: '94%',
        py: '1.5',
        pl: '2',
        pr: '4',
        borderRadius: '20px',
        bg: 'accent',
        color: 'ink',
        boxShadow: 'raised',
        animation: 'land 0.35s ease-out backwards',
      })}
    >
      <Thing picture={picture} className={css({ w: 'clamp(3rem, 15cqmin, 6rem)' })} />
      <span className={display}>
        <span
          className={css({
            display: 'block',
            fontSize: 'clamp(1rem, 4.5cqmin, 1.8rem)',
            lineHeight: '1.1',
            '&::first-letter': { textTransform: 'uppercase' },
          })}
        >
          {nameOf(picture)}
        </span>
      </span>
    </span>
  );
};
