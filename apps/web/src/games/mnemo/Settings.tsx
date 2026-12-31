import {
  cardsOf,
  groupsOf,
  limits,
  mixOf,
  type MnemoConfig,
  mnemoConfig,
  type MnemoReason,
  specialsOf,
} from '@playtypus/games/mnemo/config';
import { movements } from '@playtypus/games/mnemo/living';
import { type Special, specials } from '@playtypus/games/mnemo/special';
import { deckIds, decks } from '@playtypus/pictures/decks';
import { useLocale, useTranslations } from 'next-intl';
import { css } from 'styled-system/css';

import { Choice, Choices } from '@/ui/Choice';
import { CardPicture, Sign } from '@/ui/Sprite';
import { Stepper } from '@/ui/Stepper';

const TURNS = [null, 10, 15, 20, 30, 45, 60] as const;
const EVERY = [1, 2, 3, 5] as const;
const EACH = [1, 2, 3] as const;
const MATCHES = {
  one: { kind: 'rounds', rounds: 1, by: 'rounds' },
  three: { kind: 'rounds', rounds: 3, by: 'rounds' },
  five: { kind: 'rounds', rounds: 5, by: 'rounds' },
  threePoints: { kind: 'rounds', rounds: 3, by: 'points' },
  fivePoints: { kind: 'rounds', rounds: 5, by: 'points' },
  first2: { kind: 'first', wins: 2 },
  first3: { kind: 'first', wins: 3 },
} as const satisfies Record<string, MnemoConfig['match']>;
type MatchId = keyof typeof MATCHES;

const same = (a: MnemoConfig['match'], b: MnemoConfig['match']): boolean =>
  a.kind === 'first'
    ? b.kind === 'first' && a.wins === b.wins
    : b.kind === 'rounds' && a.rounds === b.rounds && (a.rounds === 1 || a.by === b.by);

/** Why these settings can't be played, by the same rules the server has. */
const whyNot = (config: MnemoConfig): MnemoReason | null => {
  const read = mnemoConfig.safeParse(config);
  return read.success ? null : ((read.error.issues[0]?.message ?? 'tooFewCards') as MnemoReason);
};

export const Settings = ({
  config,
  onChange,
}: {
  config: MnemoConfig;
  onChange: (config: MnemoConfig) => void;
}) => {
  const t = useTranslations('mnemo.settings');
  const reasons = useTranslations('mnemo.reasons');
  const says = useTranslations('mnemo.special');
  const locale = useLocale();
  const set = (change: Partial<MnemoConfig>): void => {
    onChange({ ...config, ...change });
  };
  const live = (living: MnemoConfig['living'] | null): void => {
    // A board that stays still says nothing of it, as those from before there was another.
    const { living: _, ...still } = config;
    onChange(living ? { ...still, living } : still);
  };
  const race = (isOn: boolean): void => {
    const { realTime: _, ...turns } = config;
    // What's about turns goes with them.
    const { living: _living, special: _special, ...plain } = turns;
    onChange(isOn ? { ...plain, turnSeconds: null, realTime: true } : turns);
  };
  const have = (kinds: Special[], each: number): void => {
    const { special: _, ...plain } = config;
    onChange(kinds.length > 0 ? { ...plain, special: { kinds, each } } : plain);
  };
  const reason = whyNot(config);
  const matchLabel = (id: MatchId): string => {
    const match: MnemoConfig['match'] = MATCHES[id];
    if (match.kind === 'first') {
      return t('first', { wins: match.wins });
    }
    return t(match.by === 'points' ? 'points' : 'rounds', { rounds: match.rounds });
  };
  const whatThereIs = (): string => {
    const cards = cardsOf(config);
    const special = specialsOf(config).length;
    const groups =
      config.group === 'mixed'
        ? t('mix', { cards, ...mixOf(cards - special) })
        : t('cards', { cards, groups: groupsOf(config) });
    return special > 0 ? `${groups} ${t('specialToo', { count: special })}` : groups;
  };
  const numbers = Array.from(
    { length: limits.group.max - limits.group.min + 1 },
    (_, index) => limits.group.min + index,
  );
  return (
    <>
      <Choice
        name="group"
        legend={t('group')}
        options={[
          ...numbers.map((group) => ({ value: String(group), label: group })),
          { value: 'mixed', label: t('mixed') },
        ]}
        value={String(config.group)}
        onChange={(group) => {
          set({ group: group === 'mixed' ? group : Number(group) });
        }}
      />
      <div className={css({ display: 'grid', gap: '2' })}>
        <Stepper
          label={t('columns')}
          value={config.columns}
          {...limits.columns}
          onChange={(columns) => {
            set({ columns });
          }}
        />
        <Stepper
          label={t('rows')}
          value={config.rows}
          {...limits.rows}
          onChange={(rows) => {
            set({ rows });
          }}
        />
        <p role="status" className={css({ fontWeight: '800', minH: '2.7em' })}>
          {reason ? reasons(reason) : whatThereIs()}
        </p>
      </div>
      <Choice
        name="deck"
        legend={t('deck')}
        options={deckIds.map((id) => ({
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
          set({ deck });
        }}
      />
      <Choice
        name="pace"
        legend={t('pace')}
        options={(['inTurns', 'atOnce'] as const).map((pace) => ({ value: pace, label: t(pace) }))}
        value={config.realTime ? 'atOnce' : 'inTurns'}
        onChange={(pace) => {
          race(pace === 'atOnce');
        }}
      />
      {config.realTime ? (
        <p>{t('atOnceIs')}</p>
      ) : (
        <>
          <Choice
            name="turn"
            legend={t('turn')}
            options={TURNS.map((seconds) => ({
              value: String(seconds),
              label: seconds === null ? t('noClock') : t('seconds', { seconds }),
            }))}
            value={String(config.turnSeconds)}
            onChange={(seconds) => {
              set({ turnSeconds: seconds === 'null' ? null : Number(seconds) });
            }}
          />
          <Choice
            name="living"
            legend={t('living')}
            options={(['still', ...movements] as const).map((how) => ({
              value: how,
              label: t(how),
            }))}
            value={config.living?.how ?? 'still'}
            onChange={(how) => {
              live(how === 'still' ? null : { how, every: config.living?.every ?? 2 });
            }}
          />
          {config.living && (
            <Choice
              name="every"
              legend={t('every')}
              options={EVERY.map((every) => ({
                value: String(every),
                label: t('turns', { every }),
              }))}
              value={String(config.living.every)}
              onChange={(every) => {
                live({ how: config.living?.how ?? 'both', every: Number(every) });
              }}
            />
          )}
          <Choices
            legend={t('special')}
            className={css({ display: 'grid', gap: '2' })}
            optionClass={css({ justifyContent: 'start', textAlign: 'left', py: '1.5' })}
            options={specials.map((kind) => ({
              value: kind,
              label: (
                <>
                  <Sign sign={kind} className={css({ w: '9' })} />
                  <span>
                    <b className={css({ fontWeight: '800' })}>{says(`${kind}.name`)}</b>
                    <span className={css({ display: 'block', fontSize: 'sm', fontWeight: '600' })}>
                      {says(`${kind}.does`)}
                    </span>
                  </span>
                </>
              ),
            }))}
            values={config.special?.kinds ?? []}
            onChange={(kinds) => {
              have(kinds, config.special?.each ?? 1);
            }}
          />
          {config.special && (
            <Choice
              name="each"
              legend={t('each')}
              options={EACH.map((each) => ({ value: String(each), label: each }))}
              value={String(config.special.each)}
              onChange={(each) => {
                have(config.special?.kinds ?? [], Number(each));
              }}
            />
          )}
        </>
      )}
      <Choice
        name="match"
        legend={t('match')}
        options={(Object.keys(MATCHES) as MatchId[]).map((id) => ({
          value: id,
          label: matchLabel(id),
        }))}
        value={
          (Object.keys(MATCHES) as MatchId[]).find((id) => same(MATCHES[id], config.match)) ?? null
        }
        onChange={(id) => {
          set({ match: MATCHES[id] });
        }}
      />
    </>
  );
};
