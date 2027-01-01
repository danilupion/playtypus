# ADR-0002: Games are pure code

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Every game plugs into one platform, and the platform must never mention cards. A match has to survive a restart, be
replayed in a test, and never tell a player what they shouldn't know. The first version kept its state behind timers and
emitters, and gave card ids out before shuffling, so cards _n_ and _n_ + 16 were always a pair.

## Decision

### 1. What a game is

A game is data and functions, with no clock, randomness or I/O of its own:

```ts
interface Game<Config, State, Move, View, Event> {
  id: string;
  version: number; // goes up when a saved state changes shape or meaning
  config: ZodType<Config>; // refuses impossible combinations, each with the key of its reason
  presets: readonly Preset<Config>[]; // the first is the default
  seating(config: Config): { min: number; max: number; oneDeviceEach: boolean };
  state: ZodType<State>; // a saved state is checked before it's trusted
  move: ZodType<Move>;

  setup(config: Config, seats: readonly SeatId[], at: Moment): Step<State, Event>;
  play(state: State, seat: SeatId, move: Move, at: Moment): Step<State, Event> | Refusal;
  waiting(state: State): readonly SeatId[]; // who it can't go on without
  free(state: State): readonly SeatId[]; // who else can play now: where there are no turns, everyone
  deadline(state: State): number | null; // when the game wants to be woken
  timeout(state: State, at: Moment): Step<State, Event>;
  skip(state: State, seat: SeatId, at: Moment): Step<State, Event>; // go on without them, this time
  leave(state: State, seat: SeatId, at: Moment): Step<State, Event>; // out of the match for good
  result(state: State): Ranking | null; // null while it's being played

  view(state: State, viewer: Viewer): View;
  seen(event: Event, viewer: Viewer): Event | null;
}
type Moment = { now: number; random: Random };
type Refusal = { refused: string }; // a key; the texts are the web app's
type Ranking = readonly (readonly SeatId[])[]; // best first; those who tie share a place
type Viewer = { seats: readonly SeatId[] }; // several on a shared phone; none for the TV and whoever watches
```

- **A game where people make something** that the others see says so (`amongFriends`), and the room only plays it by link:
  nobody looks at what's made before it's shown.
- **Where they all win or lose at once,** the first place has everyone, or nobody. An empty first place is a match that
  nobody has won.
- **Time** is the match's own clock, in milliseconds since it began. It stops when the match is paused or the server is
  down, so a deadline kept in the state is still right afterwards.
- **`seating` depends on the settings:** Mnemo allows a shared phone, but not in real time. The TV needs no flag: it's a
  viewer without seats.
- **Rounds and points are the game's.** The platform only sees a match and its result. What several games need (counting
  rounds, turns in order) is a helper in `engine`, not a rule of the platform.

### 2. What a player sees

- **`view` is the only way out.** The server sends its result and nothing else about the match. A card face down is
  `{ face: null }`; its place on the board is its only id. The deck's picture is sent when it's face up.
- **Events only animate.** They say what just happened ("C4 turned over", "C4 and E1 swapped") and pass through `seen`.
  A client that ignored them all would still be right.
- **Moves are intentions:** "turn over the card at C4". A refusal has a reason fit to show, and never one that tells
  more than the view does.

### 3. Chance

The generator is ChaCha20 with a 256-bit seed from the system, kept with the match on the server. The code is public:
with an ordinary generator, or a 32-bit seed, someone could try seeds against the first cards turned over and learn the
rest of the board.

### 4. In the web app

Each game has a folder in `apps/web/src/games/` with its settings, its board and its board for the TV, loaded when
needed, and its own section in the messages. The settings form uses the game's own `config` schema.

### 5. Tests every game gets

The harness in `engine` runs them on the list of games, so a new game can't skip them:

- **It ends.** Random players, with random absences and timeouts, finish a match under every preset and hundreds of
  random settings, within a bounded number of steps.
- **It repeats.** The same seed and moves give the same states.
- **It doesn't leak.** At every step and for every viewer, the harness deals again whatever that viewer can't know (each
  game says how: Mnemo reshuffles the faces it hasn't shown them) and the view and events must come out identical. This
  catches a hint, an order or an id, and not only a picture's name.
- **It resumes.** At every step the state goes through JSON and its schema, and play goes on the same.
- **Its version is honest.** Matches played once are kept in the repository for each version, move by move, and today's
  rules must take them to the same place. Changing that without raising `version` fails.
- **It can be deserted.** Whenever everyone leaves, it's over, and the ranking has them all.

The harness is tested too: with games that tell a secret on purpose, in a view or in an event, it has to notice.

## Options considered

- **Events as the source of truth, replayed to get the state:** elegant for replays, but every old rule would have to
  stay in the code to read old events. Matches last minutes and nobody asked for replays.
- **A game framework** (boardgame.io and the like): close in spirit, but it brings its own server, transport and
  storage, which is where this project has its own needs.
- **Letting games redact a shared state** instead of building a view: one forgotten field is a leak. A view starts
  empty.

## Consequences

- A game can be written and played in a test before there's any screen or server.
- A game that needs the outside world (a dictionary, say) must have it as data in its package.
- Everything a game keeps must be JSON.
