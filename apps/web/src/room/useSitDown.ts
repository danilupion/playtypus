'use client';

import type { GuestInput } from '@playtypus/protocol/http';

import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

import { guestLike, introduce } from '@/me/store';

import { useRoom } from './context';

/** Sits someone down: whoever has been here before with that name and picture, or somebody new. */
export const useSitDown = () => {
  const t = useTranslations();
  const { tryTo, tell } = useRoom();
  return async (who: GuestInput): Promise<boolean> => {
    const tried: string[] = [];
    // The same name and picture may already be sitting here: then it's somebody else who's called the same.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const guest = await guestLike(who, tried);
      if (!guest.ok) {
        tell(t(`refusals.${guest.error}`));
        return false;
      }
      tried.push(guest.body.id);
      const refused = await tryTo({ kind: 'sit', guest: guest.body.id });
      if (refused !== 'alreadyHere') {
        if (refused !== null) {
          tell(refused);
        }
        return refused === null;
      }
    }
    return false;
  };
};

/** The last one who played on this device and isn't sitting here. */
export const useLastGuest = (): { isReady: boolean; guest: GuestInput | null } => {
  const { view } = useRoom();
  const [known, setKnown] = useState<{ isReady: boolean; guests: readonly GuestInput[] }>({
    isReady: false,
    guests: [],
  });
  useEffect(() => {
    let isGone = false;
    void introduce().then((me) => {
      if (!isGone) {
        setKnown({ isReady: true, guests: me.ok ? me.body.guests : [] });
      }
    });
    return () => {
      isGone = true;
    };
  }, []);
  const mine = view.seats.filter((seat) => seat.mine).map((seat) => seat.name);
  const guest = known.guests.find(({ name }) => !mine.includes(name)) ?? null;
  return { isReady: known.isReady, guest };
};
