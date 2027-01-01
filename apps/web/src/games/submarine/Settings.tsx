import { paceIds, type SubmarineConfig } from '@playtypus/games/submarine/config';
import { useTranslations } from 'next-intl';

import { Choice } from '@/ui/Choice';
import { quiet } from '@/ui/styles';

const CONTROLS = [3, 4, 6] as const;
const DEPTHS = [3, 5, 8] as const;

export const Settings = ({
  config,
  onChange,
}: {
  config: SubmarineConfig;
  onChange: (config: SubmarineConfig) => void;
}) => {
  const t = useTranslations('submarine.settings');
  return (
    <>
      <p className={quiet}>{t('hint')}</p>
      <Choice
        name="controls"
        legend={t('controls')}
        options={CONTROLS.map((controls) => ({ value: String(controls), label: controls }))}
        value={String(config.controls)}
        onChange={(value) => {
          onChange({
            ...config,
            controls: CONTROLS.find((each) => String(each) === value) ?? config.controls,
          });
        }}
      />
      <Choice
        name="dials"
        legend={t('dials')}
        options={(['simple', 'all'] as const).map((each) => ({ value: each, label: t(each) }))}
        value={config.dials ? 'all' : 'simple'}
        onChange={(value) => {
          onChange({ ...config, dials: value === 'all' });
        }}
      />
      <Choice
        name="pace"
        legend={t('pace')}
        options={paceIds.map((pace) => ({ value: pace, label: t(pace) }))}
        value={config.pace}
        onChange={(pace) => {
          onChange({ ...config, pace });
        }}
      />
      <Choice
        name="depths"
        legend={t('depths')}
        options={DEPTHS.map((depths) => ({ value: String(depths), label: depths }))}
        value={String(config.depths)}
        onChange={(value) => {
          onChange({
            ...config,
            depths: DEPTHS.find((each) => String(each) === value) ?? config.depths,
          });
        }}
      />
    </>
  );
};
