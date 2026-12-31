import type { Metadata } from 'next';

import { gameById } from '@playtypus/games/games';
import { readCode } from '@playtypus/protocol/codes';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';

import type { GameId } from '@/games/list';

import { RoomScreen } from '@/room/RoomScreen';
import { shared } from '@/ui/shared';

interface Props {
  readonly params: Promise<{ code: string }>;
  readonly searchParams: Promise<{ game?: string | string[] }>;
}

/** An invitation, to a game if the link says which. The room isn't asked: a chat isn't somebody who has come in. */
export const generateMetadata = async ({ searchParams }: Props): Promise<Metadata> => {
  const t = await getTranslations();
  const { game: asked } = await searchParams;
  const id = typeof asked === 'string' ? gameById(asked)?.id : undefined;
  const text = t('room.invitationText');
  return {
    ...(id === undefined
      ? await shared(t('room.invitation'), text)
      : await shared(
          t('room.invitationTo', { game: t(`games.${id as GameId}.name`) }),
          `${t(`games.${id as GameId}.pitch`)} ${text}`,
          id,
        )),
    title: t('room.label'),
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
