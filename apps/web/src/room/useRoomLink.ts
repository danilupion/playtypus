'use client';

import { useRoom } from './context';

/** What the QR code says, and what's shared. */
export const useRoomLink = (): string => `${location.origin}/r/${useRoom().view.code}`;
