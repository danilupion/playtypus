import type { KnockoutConfig } from '@playtypus/games/knockout/knockout';

import { useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { Choice } from '@/ui/Choice';
import { quiet } from '@/ui/styles';

export const Settings = ({
  config,
  onChange,
}: {
  config: KnockoutConfig;
  onChange: (config: KnockoutConfig) => void;
}) => {
  const t = useTranslations('knockout');
  return (
    <>
      <div className={css({ display: 'grid', gap: '1.5' })}>
        <Choice
          name="hands"
          legend={t('settings.hands')}
          options={(['classic', 'spock'] as const).map((value) => ({
            value,
            label: t(`summary.${value}`),
          }))}
          value={config.hands}
          onChange={(hands) => {
            onChange({ ...config, hands });
          }}
        />
        <p className={quiet}>{config.hands === 'spock' && t('settings.spockHint')}</p>
      </div>
      <div className={css({ display: 'grid', gap: '1.5' })}>
        <Choice
          name="meet"
          legend={t('settings.meet')}
          options={(['together', 'duels'] as const).map((value) => ({
            value,
            label: t(`settings.${value}`),
          }))}
          value={config.meet}
          onChange={(meet) => {
            onChange({ ...config, meet });
          }}
        />
        <p className={quiet}>{t(`settings.${config.meet}Hint`)}</p>
      </div>
    </>
  );
};
