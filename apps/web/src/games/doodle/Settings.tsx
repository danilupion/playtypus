import { type DoodleConfig, type Kind, kindIds, kinds } from '@playtypus/games/doodle/config';
import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { Choice } from '@/ui/Choice';
import { quiet } from '@/ui/styles';

import { Thing } from './Thing';

const OPTIONS = [6, 9, 12] as const;
const SECONDS = [30, 60, 90] as const;
const LAPS = [1, 2, 3] as const;

const numbers = (all: readonly number[]) =>
  all.map((each) => ({ value: String(each), label: each }));

export const Settings = ({
  config,
  onChange,
}: {
  config: DoodleConfig;
  onChange: (config: DoodleConfig) => void;
}) => {
  const t = useTranslations('doodle.settings');
  const from: readonly (Kind | 'all')[] = ['all', ...kindIds];
  return (
    <>
      <p className={quiet}>{t('hint')}</p>
      <Choice
        name="from"
        legend={t('from')}
        options={from.map((id) => ({
          value: id,
          label:
            id === 'all' ? (
              t('all')
            ) : (
              <>
                <Thing picture={kinds[id][0]?.id ?? ''} className={css({ w: '6' })} />
                {t(id)}
              </>
            ),
        }))}
        value={config.from}
        onChange={(id) => {
          onChange({ ...config, from: id });
        }}
      />
      <Choice
        name="options"
        legend={t('options')}
        options={numbers(OPTIONS)}
        value={String(config.options)}
        onChange={(value) => {
          onChange({
            ...config,
            options: OPTIONS.find((each) => String(each) === value) ?? config.options,
          });
        }}
      />
      <Choice
        name="seconds"
        legend={t('seconds')}
        options={numbers(SECONDS)}
        value={String(config.seconds)}
        onChange={(value) => {
          onChange({
            ...config,
            seconds: SECONDS.find((each) => String(each) === value) ?? config.seconds,
          });
        }}
      />
      <Choice
        name="laps"
        legend={t('laps')}
        options={numbers(LAPS)}
        value={String(config.laps)}
        onChange={(value) => {
          onChange({ ...config, laps: LAPS.find((each) => String(each) === value) ?? config.laps });
        }}
      />
    </>
  );
};
