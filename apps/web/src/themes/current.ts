'use client';

import type { Theme } from '@playtypus/room/room';

import { createContext, useContext } from 'react';

import type { Look } from './look';

import { album } from './album/look';

export const Current = createContext<{ theme: Theme; look: Look }>({ theme: 'album', look: album });

export const useLook = (): Look => useContext(Current).look;
/** Its name, for the few texts that go with it. Nothing else should need it. */
export const useThemeId = (): Theme => useContext(Current).theme;
