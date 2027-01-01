import type { IncognitoView } from '@playtypus/games/incognito/incognito';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { clueSheetUrl, sheetOf } from '@/ui/sheets';

import type { MatchProps } from '../game-ui';

import { Choose } from './Choose';
import { Clues } from './Clues';
import { DISGUISE } from './disguise';
import { Looking } from './Looking';
import { Told } from './Told';
import { Counted, Vote } from './Vote';
import { still } from './whose';

/** Each part of a round is a screen of its own, and all of them are here: this game has no scores while it goes on. */
export const Board = (props: MatchProps<IncognitoView>) => {
  const t = useTranslations('incognito');
  const { view, mine, act } = props;
  const { phase, deck, round } = view;
  useEffect(() => {
    // For everyone, whichever they'll see: nobody's card may take longer to show.
    for (const url of [sheetOf(deck), clueSheetUrl, DISGUISE]) {
      new Image().src = url;
    }
  }, [deck]);

  switch (phase.kind) {
    case 'looking':
      return <Looking {...props} />;
    case 'clue':
      return <Clues turn={phase} props={props} />;
    case 'vote':
      return <Vote key={round} voted={phase.voted} votes={phase.mine} props={props} />;
    case 'counted':
      return <Counted votes={phase.votes} caught={phase.caught} props={props} />;
    case 'lastChance': {
      const seat = still(view, mine).find((id) => id === view.incognito);
      return (
        <Choose
          kind={deck}
          label={t('options')}
          pictures={phase.options}
          confirm={(picture) => (picture === null ? t('chooseOne') : t('thisOne'))}
          {...(seat !== undefined && {
            onChoose: (picture: string) => {
              act(seat, { kind: 'guess', picture });
            },
          })}
        />
      );
    }
    case 'told':
    case 'over':
      return <Told outcome={phase.outcome} guess={phase.guess} props={props} />;
  }
};
