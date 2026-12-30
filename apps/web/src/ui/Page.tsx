import type { PropsWithChildren } from 'react';

import { css, cx } from 'styled-system/css';

import { Footer } from './Footer';
import { card, heading } from './styles';
import { TopBar } from './TopBar';

/** A page to read: a column with its title. */
export const Page = ({ title, children }: PropsWithChildren<{ title: string }>) => (
  <div
    className={css({
      minH: '100dvh',
      display: 'flex',
      flexDirection: 'column',
      gap: '4',
      maxW: '3xl',
      mx: 'auto',
      p: '4',
      pt: '3',
    })}
  >
    <header>
      <TopBar />
    </header>
    <main id="content" className={css({ display: 'grid', gap: '4' })}>
      <h1 className={heading({ size: 'big' })}>{title}</h1>
      <div className={cx(card, css({ display: 'grid', gap: '4' }))}>{children}</div>
    </main>
    <Footer />
  </div>
);
