import type { Metadata } from 'next';

import { readCode } from '@playtypus/protocol/codes';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { RoomScreen } from '@/room/RoomScreen';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('room'))('label'),
  robots: { index: false },
});

/** A big screen that shows a room and doesn't play. Its pairing and its own layout come later (ADR-0003 §6). */
const TvPage = async ({ params }: { params: Promise<{ code: string }> }) => {
  const code = readCode(decodeURIComponent((await params).code));
  if (code === null) {
    notFound();
  }
  return <RoomScreen tv code={code} />;
};

export default TvPage;
