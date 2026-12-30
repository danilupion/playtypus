'use client';

import type { Theme } from '@playtypus/room/room';
import type { PropsWithChildren } from 'react';

import { cx } from 'styled-system/css';

import type { Look } from './look';

import { album } from './album/look';
import { Current } from './current';
import { pool } from './pool/look';

const looks: Readonly<Record<Theme, Look>> = { album, pool };

/** Everything inside looks like the theme says. Outside a room, that's always the album. */
export const Themed = ({
  theme,
  className,
  children,
}: PropsWithChildren<{ theme: Theme; className?: string }>) => {
  const look = looks[theme];
  return (
    <Current value={{ theme, look }}>
      <div data-theme={theme} className={cx(look.surface.backdrop, className)}>
        {children}
      </div>
    </Current>
  );
};
