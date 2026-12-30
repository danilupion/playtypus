import type { Metadata } from 'next';

import { getTranslations } from 'next-intl/server';

import { Page } from '@/ui/Page';

import { PublicRooms } from './PublicRooms';

export const generateMetadata = async (): Promise<Metadata> => ({
  title: (await getTranslations('lobby'))('title'),
});

const Rooms = async () => {
  const t = await getTranslations('lobby');
  return (
    <Page title={t('title')}>
      <p>{t('text')}</p>
      <PublicRooms />
    </Page>
  );
};

export default Rooms;
