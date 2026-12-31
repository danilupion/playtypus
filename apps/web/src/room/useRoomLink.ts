'use client';

import { useRoom } from './context';

/** What the QR code says. */
export const useRoomLink = (): string => `${location.origin}/r/${useRoom().view.code}`;

/**
 * What's sent to somebody: it says which game too, so that the chat shows that one's picture. What a chat shows is fixed
 * when the link is sent, so it doesn't matter if they change games later.
 */
export const useInvitation = (): string => `${useRoomLink()}?game=${useRoom().view.game}`;
