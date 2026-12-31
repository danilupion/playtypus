import {
  hasEnough,
  picturesIn,
  type Size,
  sizes,
  type ZasConfig,
  zasDecks,
} from '@playtypus/games/zas/config';
import { decks, deckWith } from '@playtypus/pictures/decks';
import { useLocale, useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { Choice } from '@/ui/Choice';
import { CardPicture } from '@/ui/Sprite';
import { quiet } from '@/ui/styles';

const CARDS = [10, 20, 30, 40] as const;

export const Settings = ({
  config,
  onChange,
}: {
  config: ZasConfig;
  onChange: (config: ZasConfig) => void;
}) => {
  const t = useTranslations('zas.settings');
  const locale = useLocale();
  return (
    <>
      <div className={css({ display: 'grid', gap: '1.5' })}>
        <Choice
          name="pictures"
          legend={t('pictures')}
          options={sizes.map((size) => ({ value: String(size), label: size }))}
          value={String(config.pictures)}
          onChange={(value) => {
            const pictures = Number(value) as Size;
            // Eight take more pictures than any deck has by itself.
            const deck = hasEnough(config.deck, pictures) ? config.deck : 'everything';
            onChange({ ...config, pictures, deck });
          }}
        />
        <p className={quiet}>{t('picturesHint')}</p>
      </div>
      <Choice
        name="deck"
        legend={t('deck')}
        options={zasDecks.map((id) => {
          const [first = ''] = picturesIn(id);
          return {
            value: id,
            disabled: !hasEnough(id, config.pictures),
            label:
              id === 'everything' ? (
                t('everything')
              ) : (
                <>
                  <CardPicture
                    deck={deckWith(first)?.id ?? id}
                    picture={first}
                    className={css({ w: '7' })}
                  />
                  {decks[id].name[locale]}
                </>
              ),
          };
        })}
        value={config.deck}
        onChange={(deck) => {
          onChange({ ...config, deck });
        }}
      />
      <Choice
        name="look"
        legend={t('look')}
        options={(['neat', 'messy'] as const).map((look) => ({ value: look, label: t(look) }))}
        value={config.look}
        onChange={(look) => {
          onChange({ ...config, look });
        }}
      />
      <Choice
        name="cards"
        legend={t('cards')}
        options={CARDS.map((cards) => ({ value: String(cards), label: cards }))}
        value={String(config.cards)}
        onChange={(cards) => {
          onChange({ ...config, cards: Number(cards) });
        }}
      />
    </>
  );
};
