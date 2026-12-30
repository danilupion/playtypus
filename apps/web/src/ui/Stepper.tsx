import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { css } from 'styled-system/css';

import { Minus, Plus } from './icons';
import { button } from './styles';

/** A number between two, with big buttons: the keyboard goes up and down on it too. */
export const Stepper = ({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) => {
  const t = useTranslations('app');
  const id = useId();
  const set = (next: number): void => {
    onChange(Math.min(max, Math.max(min, next)));
  };
  return (
    <div className={css({ display: 'flex', alignItems: 'center', gap: '2' })}>
      <span id={id} className={css({ flex: '1', fontWeight: '800' })}>
        {label}
      </span>
      <button
        type="button"
        aria-label={`${label}: ${t('less')}`}
        disabled={value <= min}
        className={button({ look: 'outline', size: 'square' })}
        onClick={() => {
          set(value - 1);
        }}
      >
        <Minus />
      </button>
      <output
        aria-labelledby={id}
        className={css({
          w: '9',
          textAlign: 'center',
          fontSize: 'xl',
          fontWeight: '800',
          fontVariantNumeric: 'tabular-nums',
        })}
      >
        {value}
      </output>
      <button
        type="button"
        aria-label={`${label}: ${t('more')}`}
        disabled={value >= max}
        className={button({ look: 'outline', size: 'square' })}
        onClick={() => {
          set(value + 1);
        }}
      >
        <Plus />
      </button>
    </div>
  );
};
