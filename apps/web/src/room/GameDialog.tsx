'use client';

import { gameById } from '@playtypus/games/games';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { css } from 'styled-system/css';

import { type GameId, gameIds, gameUi, isGame } from '@/games/list';
import { Choice } from '@/ui/Choice';
import { Dialog } from '@/ui/Dialog';
import { button, quiet } from '@/ui/styles';

import { useRoom } from './context';

/** Whatever order they're in. */
const sorted = (config: unknown): string =>
  JSON.stringify(Object.entries(config as object).toSorted(([a], [b]) => a.localeCompare(b)));
const same = (a: unknown, b: unknown): boolean => sorted(a) === sorted(b);

/** The quick choice this is, if it's one. */
const presetOf = ({ id, config }: { id: GameId; config: unknown }) =>
  gameById(id)?.presets.find((each) => same(each.config, config));

/** Which game, and how. Nothing changes for the others until the host says "play this". */
export const GameDialog = ({ onClose }: { onClose: () => void }) => {
  const t = useTranslations();
  const { view, ask } = useRoom();
  const [draft, setDraft] = useState({
    id: isGame(view.game) ? view.game : ('mnemo' as GameId),
    config: view.config,
  });
  // Open from the start if there's something of one's own in there. From then on it's theirs to open and fold: what they
  // choose may well be one of the quick choices.
  const [hasMore, setMore] = useState(() => !presetOf(draft));
  const game = gameById(draft.id);
  const { Settings } = gameUi(draft.id);
  if (!game) {
    return null;
  }
  const read = game.config.safeParse(draft.config);
  const seating = read.success ? game.seating(read.data) : null;
  const preset = presetOf(draft);
  return (
    <Dialog keeps title={t('settings.title')} onClose={onClose}>
      <Choice
        hideLegend
        name="game"
        legend={t('room.game')}
        options={gameIds.map((id) => ({ value: id, label: t(`games.${id}.name`) }))}
        value={draft.id}
        onChange={(id) => {
          setDraft({ id, config: gameById(id)?.presets[0]?.config });
        }}
      />
      <p>{t(`games.${draft.id}.pitch`)}</p>
      <Choice
        name="preset"
        legend={t('settings.presets')}
        options={game.presets.map(({ id }) => ({
          value: id,
          // Each game's texts have a name for each of its presets.
          label: t(`${draft.id}.presets.${id}` as 'mnemo.presets.classic'),
        }))}
        value={preset?.id ?? null}
        onChange={(id) => {
          setDraft({ ...draft, config: game.presets.find((each) => each.id === id)?.config });
        }}
      />
      <details
        open={hasMore}
        onToggle={(event) => {
          setMore(event.currentTarget.open);
        }}
      >
        <summary className={css({ fontWeight: '800', py: '2.5', cursor: 'pointer' })}>
          {t('settings.more')}
        </summary>
        <div className={css({ display: 'grid', gap: '4', pt: '2' })}>
          <Settings
            config={draft.config}
            onChange={(config) => {
              setDraft({ ...draft, config });
            }}
          />
        </div>
      </details>
      <div
        className={css({
          position: 'sticky',
          bottom: '-1px',
          bg: 'page',
          pt: '2',
          pb: '1',
          display: 'grid',
          gap: '1.5',
        })}
      >
        {seating && (
          <p className={quiet}>
            {t('settings.players', { min: seating.min, max: seating.max })}.{' '}
            {t(seating.oneDeviceEach ? 'settings.oneEach' : 'settings.sharing')}.
          </p>
        )}
        <button
          type="button"
          disabled={!read.success}
          className={button({ look: 'strong' })}
          onClick={() => {
            void ask({ kind: 'settings', game: draft.id, config: draft.config }).then((done) => {
              if (done) {
                onClose();
              }
            });
          }}
        >
          {t('settings.use')}
        </button>
      </div>
    </Dialog>
  );
};
