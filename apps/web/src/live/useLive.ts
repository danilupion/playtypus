'use client';

import { LIVE_PATH } from '@playtypus/protocol/live';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { introduce } from '@/me/store';

import { type Ears, Live, type Seen, type Socket } from './connection';

const open = ({ opened, heard, closed }: Ears): Socket => {
  const socket = new WebSocket(
    `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${LIVE_PATH}`,
  );
  const ears = new AbortController();
  socket.addEventListener('open', opened, { signal: ears.signal });
  socket.addEventListener('close', closed, { signal: ears.signal });
  socket.addEventListener(
    'message',
    ({ data }) => {
      heard(String(data));
    },
    { signal: ears.signal },
  );
  return {
    send: (text) => {
      socket.send(text);
    },
    close: () => {
      ears.abort();
      socket.close();
    },
  };
};

const nothing: Seen = { view: null, at: 0, news: [], turn: 0, lost: false, bye: null };

/** The connection with this room, for as long as its page is open. */
export const useLive = (code: string, tv: boolean): { live: Live; seen: Seen } => {
  const [live] = useState(
    () =>
      new Live(
        code,
        { tv },
        {
          open,
          introduce: async () => {
            await introduce(true);
          },
          now: () => performance.now(),
          random: () => Math.random(),
        },
      ),
  );
  useEffect(() => {
    let isGone = false;
    // The cookie first: on the first visit there's none, and without it the server doesn't open.
    void introduce().finally(() => {
      if (!isGone) {
        live.start();
      }
    });
    const check = (): void => {
      if (document.visibilityState === 'visible') {
        live.check();
      }
    };
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    window.addEventListener('online', check);
    return () => {
      isGone = true;
      live.stop();
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('online', check);
    };
  }, [live]);
  const seen = useSyncExternalStore(
    (listener) => live.subscribe(listener),
    () => live.seen,
    () => nothing,
  );
  return { live, seen };
};
