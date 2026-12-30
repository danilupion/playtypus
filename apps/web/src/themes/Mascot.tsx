'use client';

import { css, cx } from 'styled-system/css';

import { useLook } from './current';

/** The platypus of the theme, whichever it is: only to look at. */
export const Mascot = ({ className }: { className?: string }) => {
  const { Platypus } = useLook();
  return <Platypus className={cx(css({ pointerEvents: 'none', userSelect: 'none' }), className)} />;
};
