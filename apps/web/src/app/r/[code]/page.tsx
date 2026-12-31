import type { Metadata } from 'next';

import { readCode } from '@playtypus/protocol/codes';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { RoomScreen } from '@/room/RoomScreen';
import { shared } from '@/ui/shared';

interface Props {
  readonly params: Promise<{ code: string }>;
}

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getTranslations('room');
  return {
    ...(await shared(t('invitation'), t('invitationText'))),
    title: t('label'),
    robots: { index: false },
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
