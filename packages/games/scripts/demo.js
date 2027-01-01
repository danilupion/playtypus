// Plays a match of each game between random players and prints it, as somebody without a seat sees it.
//   pnpm demo [seed]      the same seed is the same match
import { isRefusal } from '@playtypus/engine/game';
import { playMove, resultOf, startMatch, timeoutMatch } from '@playtypus/engine/match';
import { openRandom, testSeed } from '@playtypus/engine/random';
import { clues } from '@playtypus/pictures/clues';
import { decks } from '@playtypus/pictures/decks';

import {
  doodleTrial,
  incognitoTrial,
  knockoutTrial,
  mnemoTrial,
  submarineTrial,
  zasTrial,
} from '../dist/testing/trials.js';

const seed = Number(process.argv[2] ?? Math.floor(Math.random() * 1_000_000));
const watching = { seats: [] };

/** One at a time: what happened, and what can be seen after it. */
function* play({ game, move }, preset, seats) {
  const { config } = game.presets.find(({ id }) => id === preset);
  const chance = openRandom(testSeed(seed + 1));
  let now = 0;
  let { match, events } = startMatch(game, config, seats, testSeed(seed));
  for (;;) {
    yield {
      events: events.map((event) => game.seen(event, watching)),
      view: game.view(match.state, watching),
      result: resultOf(game, match),
    };
    if (resultOf(game, match)) {
      return;
    }
    const waiting = [...game.waiting(match.state), ...game.free(match.state)];
    const due = game.deadline(match.state);
    if (waiting.length > 0 && (due === null || now + 1_000 < due)) {
      const seat = chance.pick(waiting);
      now += 1_000;
      const next = playMove(game, match, seat, move(match.state, seat, chance), now);
      if (isRefusal(next)) {
        throw new Error(next.refused);
      }
      ({ match, events } = next);
    } else {
      now = due;
      ({ match, events } = timeoutMatch(game, match, now));
    }
  }
}

const podium = (result) =>
  result.map((place, index) => `${index + 1}. ${place.join(' and ')}`).join('   ');

const nameOf = new Map(
  [...Object.values(decks).flatMap(({ pictures }) => pictures), ...clues].map(({ id, name }) => [
    id,
    name.en,
  ]),
);

/** Face down, a dot; open, the picture; found, the picture and whose it is. */
const board = ({ cards, columns }) => {
  const cells = cards.map(({ face, finder }) =>
    face ? `${nameOf.get(face)}${finder ? ` (${finder[0]})` : ' ←'}` : '·',
  );
  const width = Math.max(...cells.map((cell) => cell.length)) + 2;
  return Array.from({ length: cards.length / columns }, (_, row) =>
    `    ${cells
      .slice(row * columns, (row + 1) * columns)
      .map((cell) => cell.padEnd(width))
      .join('')}`.trimEnd(),
  ).join('\n');
};

console.log(`Seed ${seed}\n\nMNEMO, quick: twelve cards, in pairs\n`);
for (const { events, view, result } of play(mnemoTrial, 'quick', ['Ana', 'Bruno', 'Carla'])) {
  for (const event of events) {
    if (event.kind === 'found' || event.kind === 'missed') {
      const faces = event.cards.map((card) => nameOf.get(view.cards[card].face)).join(' and ');
      console.log(`  ${event.seat} turns over ${faces}${event.kind === 'found' ? ': found!' : ''}`);
      if (event.kind === 'found') {
        console.log(`${board(view)}\n`);
      }
    }
  }
  if (result) {
    console.log(`  ${podium(result)}\n`);
  }
}

console.log('KNOCKOUT, rock-paper-scissors-lizard-Spock: everyone together\n');
for (const { events, view, result } of play(knockoutTrial, 'spock', [
  'Ana',
  'Bruno',
  'Carla',
  'Dora',
  'Edu',
  'Fran',
])) {
  if (events.some(({ kind }) => kind === 'revealed')) {
    const [{ hands, byChance }] = view.phase.outcomes;
    const out = events.find(({ kind }) => kind === 'out');
    const thrown = Object.entries(hands).map(([seat, hand]) => `${seat} ${hand ?? 'nothing'}`);
    console.log(`  ${thrown.join(', ')}`);
    console.log(
      `    ${out ? `out: ${out.seats.join(' and ')}${byChance ? ', by chance' : ''}` : 'nobody is out'}`,
    );
  }
  if (result) {
    console.log(`\n  ${podium(result)}`);
  }
}

console.log('\nZAS, for the little ones: four pictures on each card, ten to win\n');
for (const { events, view, result } of play(zasTrial, 'little', ['Ana', 'Bruno', 'Carla'])) {
  for (const event of events) {
    if (event.kind === 'dealt') {
      const pictures = view.middle.map(({ picture }) => nameOf.get(picture));
      console.log(`  ${event.turn}. In the middle: ${pictures.join(', ')}`);
    } else {
      const said = { won: 'finds it', missed: 'taps' }[event.kind];
      const wrong = event.kind === 'missed' ? ', which isn’t there' : '';
      console.log(`     ${event.seat} ${said}: ${nameOf.get(event.picture)}${wrong}`);
    }
  }
  if (result) {
    console.log(`\n  ${podium(result)}`);
  }
}

console.log('\nINCOGNITO, with pictures: twice round, three secrets\n');
for (const { events, view, result } of play(incognitoTrial, 'pictures', [
  'Ana',
  'Bruno',
  'Carla',
  'Dora',
])) {
  for (const event of events) {
    if (event.kind === 'vote') {
      for (const seat of view.order) {
        const given = view.given.filter((clue) => clue.seat === seat);
        console.log(`  ${seat}: ${given.map(({ picture }) => nameOf.get(picture)).join(', ')}`);
      }
    } else if (event.kind === 'counted') {
      console.log(`    ${event.caught ?? 'nobody'} is caught`);
    } else if (event.kind === 'told') {
      const how = { away: 'gets away', guessed: 'guesses it', failed: 'can’t guess it' };
      console.log(
        `    ${event.incognito} was incognito, and ${how[event.outcome]}: ${nameOf.get(event.secret)}\n`,
      );
    }
  }
  if (result) {
    console.log(`  ${podium(result)}`);
  }
}

console.log('\nSUBMARINE, for the little ones: three depths\n');
for (const { events, view, result } of play(submarineTrial, 'little', ['Ana', 'Bruno', 'Carla'])) {
  for (const event of events) {
    const said = {
      depth: () => `\n  Depth ${event.depth}`,
      done: () =>
        `    ${event.for} shouts, and ${event.by} does it: ${view.done || view.goal} of ${view.goal}`,
      jammed: () => `    ${event.seat} touches what nobody asked for`,
      leak: () => `    nobody listens to ${event.for}: water, ${view.water} of ${view.full}`,
      ended: () => `\n  ${event.won ? 'They made it to the bottom' : 'They’ve sunk'}`,
    }[event.kind];
    if (said) {
      console.log(said());
    }
  }
  if (result) {
    console.log(`  ${view.obeyed} orders obeyed, ${view.leaks} leaks`);
  }
}

console.log('\nDOODLE, for the little ones: one drawing each\n');
for (const { events, view, result } of play(doodleTrial, 'little', ['Ana', 'Bruno', 'Carla'])) {
  for (const event of events) {
    const said = {
      turn: () => `  ${event.turn}. ${event.artist} draws`,
      right: () => `     ${event.seat} has got it: ${event.points}`,
      wrong: () => `     ${event.seat} is wrong, ${event.left} tries left`,
      told: () => `     with ${view.strokes.length} strokes, it was: ${nameOf.get(event.picture)}`,
      passed: () => `     ${event.seat} would rather not`,
    }[event.kind];
    if (said) {
      console.log(said());
    }
  }
  if (result) {
    console.log(`\n  ${podium(result)}`);
  }
}
