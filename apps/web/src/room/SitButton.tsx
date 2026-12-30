'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { button } from '@/ui/styles';

import { SitDialog } from './Seats';

/** For whoever arrives in the middle of a match: they watch this one, and play the next. */
export const SitButton = ({ look = 'accent' }: { look?: 'accent' | 'plain' }) => {
  const t = useTranslations('room');
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={button({ look })}
        onClick={() => {
          setOpen(true);
        }}
      >
        {t('seatForNext')}
      </button>
      {isOpen && (
        <SitDialog
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
};
