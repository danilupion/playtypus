import type { ReactNode } from 'react';

import { css, cx } from 'styled-system/css';

import { hidden } from './styles';

const option = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '2',
  minH: '11',
  minW: '11',
  px: '3.5',
  borderRadius: '22px',
  fontWeight: '800',
  lineHeight: '1.15',
  bg: 'page',
  color: 'ink',
  cursor: 'pointer',
  boxShadow: 'inset 0 0 0 2px token(colors.edge)',
  '&:has(:checked)': { boxShadow: 'inset 0 0 0 4px token(colors.ink)', bg: 'accent' },
  '&:has(:focus-visible)': { outline: '4px solid token(colors.ink)', outlineOffset: '3px' },
  '&:has(:disabled)': { opacity: '0.45', cursor: 'default' },
});

export interface Option<Value extends string> {
  readonly value: Value;
  readonly label: ReactNode;
  /** When what's shown isn't enough on its own. */
  readonly name?: string;
  readonly disabled?: boolean;
}

/** Any of several: the browser's own tick boxes, dressed the same. */
export const Choices = <Value extends string>({
  legend,
  options,
  values,
  onChange,
  className,
  optionClass,
}: {
  legend: string;
  options: readonly Option<Value>[];
  values: readonly Value[];
  onChange: (values: Value[]) => void;
  className?: string;
  optionClass?: string;
}) => (
  <fieldset className={css({ minW: '0' })}>
    <legend className={css({ fontWeight: '800', mb: '1.5' })}>{legend}</legend>
    <div className={className ?? css({ display: 'flex', flexWrap: 'wrap', gap: '2' })}>
      {options.map((each) => (
        <label key={each.value} className={cx(option, optionClass)}>
          <input
            type="checkbox"
            className={hidden}
            aria-label={each.name}
            checked={values.includes(each.value)}
            disabled={each.disabled}
            onChange={({ currentTarget: { checked } }) => {
              // Always in the order they're shown in, whichever they tick first.
              onChange(
                options
                  .map(({ value }) => value)
                  .filter((value) => (value === each.value ? checked : values.includes(value))),
              );
            }}
          />
          {each.label}
        </label>
      ))}
    </div>
  </fieldset>
);

/** One of several, all in sight: the browser's own radio buttons, dressed. */
export const Choice = <Value extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  className,
  optionClass,
  hideLegend = false,
}: {
  legend: string;
  name: string;
  options: readonly Option<Value>[];
  value: Value | null;
  onChange: (value: Value) => void;
  className?: string;
  optionClass?: string;
  hideLegend?: boolean;
}) => (
  <fieldset className={css({ minW: '0' })}>
    <legend className={hideLegend ? hidden : css({ fontWeight: '800', mb: '1.5' })}>
      {legend}
    </legend>
    <div className={className ?? css({ display: 'flex', flexWrap: 'wrap', gap: '2' })}>
      {options.map((each) => (
        <label key={each.value} className={cx(option, optionClass)}>
          <input
            type="radio"
            name={name}
            className={hidden}
            aria-label={each.name}
            checked={each.value === value}
            disabled={each.disabled}
            onChange={() => {
              onChange(each.value);
            }}
          />
          {each.label}
        </label>
      ))}
    </div>
  </fieldset>
);
