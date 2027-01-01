import {
  type IncognitoConfig,
  incognitoDecks,
  limits,
  ways,
} from '@playtypus/games/incognito/config';
import { decks } from '@playtypus/pictures/decks';
import { useLocale, useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { Choice } from '@/ui/Choice';
import { CardPicture } from '@/ui/Sprite';
import { quiet } from '@/ui/styles';

const LAPS = [1, 2, 3] as const;
const ROUNDS = [1, 3, 5] as const;
const SECONDS = [30, 60, 90].filter((each) => each <= limits.seconds.max);

export const Settings = ({
  config,
  onChange,
}: {
  config: IncognitoConfig;
  onChange: (config: IncognitoConfig) => void;
}) => {
  const t = useTranslations('incognito.settings');
  const locale = useLocale();
  return (
    <>
      <div className={css({ display: 'grid', gap: '1.5' })}>
        <Choice
          name="clues"
          legend={t('clues')}
          options={ways.map((way) => ({ value: way, label: t(way) }))}
          value={config.clues}
          onChange={(clues) => {
            onChange({ ...config, clues });
          }}
        />
        <p className={quiet}>{t(`${config.clues}Hint`)}</p>
      </div>
      <Choice
        name="laps"
        legend={t('laps')}
        options={LAPS.map((laps) => ({ value: String(laps), label: laps }))}
        value={String(config.laps)}
        onChange={(value) => {
          onChange({ ...config, laps: LAPS.find((laps) => String(laps) === value) ?? config.laps });
        }}
      />
      <Choice
        name="deck"
        legend={t('deck')}
        options={incognitoDecks.map((id) => ({
          value: id,
          label: (
            <>
              <CardPicture
                deck={id}
                picture={decks[id].pictures[0]?.id ?? ''}
                className={css({ w: '7' })}
              />
              {decks[id].name[locale]}
            </>
          ),
        }))}
        value={config.deck}
        onChange={(deck) => {
          onChange({ ...config, deck });
        }}
      />
      <Choice
        name="seconds"
        legend={t('seconds')}
        options={[
          { value: 'none', label: t('noClock') },
          ...SECONDS.map((seconds) => ({ value: String(seconds), label: `${seconds} s` })),
        ]}
        value={config.seconds === null ? 'none' : String(config.seconds)}
        onChange={(value) => {
          onChange({ ...config, seconds: value === 'none' ? null : Number(value) });
        }}
      />
      <Choice
        name="rounds"
        legend={t('rounds')}
        options={ROUNDS.map((rounds) => ({ value: String(rounds), label: rounds }))}
        value={String(config.rounds)}
        onChange={(value) => {
          onChange({
            ...config,
            rounds: ROUNDS.find((rounds) => String(rounds) === value) ?? config.rounds,
          });
        }}
      />
    </>
  );
};
