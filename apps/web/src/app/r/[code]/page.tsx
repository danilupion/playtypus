import type { Metadata } from 'next';

import { readCode } from '@playtypus/protocol/codes';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { RoomScreen } from '@/room/RoomScreen';

interface Props {
  readonly params: Promise<{ code: string }>;
}

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations();
  return {
    title: t('room.label'),
    robots: { index: false },
    openGraph: { title: t('home.title') },
  };
};

const RoomPage = async ({ params }: Props) => {
  const code = readCode(decodeURIComponent((await params).code));
  if (code === null) {
    notFound();
  }
  return <RoomScreen code={code} />;
};

export default RoomPage;
