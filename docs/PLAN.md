# Plan

| Milestone      | State            |
| -------------- | ---------------- |
| M1 Design      | done, 2026-12-29 |
| M2 Foundations | done, 2026-12-29 |
| M3 Playable    | done, 2026-12-29 |
| M4 Live        | online, checking |
| M5 Crazy       | in progress      |
| M6 TV          | not started      |

Each milestone ends with its checks passing and a short demo note here.

## M1 Design

- [Brief](BRIEF.md), this plan, and ADRs [0001](adr/0001-stack.md) to [0007](adr/0007-themes.md).
- Mock-ups: the room and a Mnemo board on a phone, and the board on a TV. Two rounds: the sticker album chosen as the
  look, and the pool as a second theme.

**Done:** the look, the rules, the plan and the ADRs were approved on 2026-12-29.

## M2 Foundations

Everything that can be pure, played by tests alone.

- The monorepo: tooling, CI, changesets, git hooks.
- `engine`: what a game is, the generator, and the harness of ADR-0002.
- `games`: Mnemo with groups of any one size, rounds, points and turn time; Knockout. The classic, plus the presets that
  only need these: Threes, Quick, Marathon, Clocks.
- `room`: seats, host, absence, pausing, matches one after another.
- `pictures`: three decks and the cruel one, with credits.

**Checks:** the harness on both games; the table of absences in ADR-0003, line by line, with a fake clock; every refused
combination with its reason. **Demo:** a match of each game between random players, printed in the terminal.

`room` moves here from M3: it's as pure as the games, and M3 is then only the shell around it.

**Done:** `pnpm demo` plays both games in the terminal, and `pnpm demo 7` always the same match.

- Both games pass the harness: every preset, and 240 random settings each, with people leaving, skipped and late. Given
  games that tell a secret on purpose, the harness notices all four.
- ADR-0003's table has a test for each line. Another one lets anything happen to 150 rooms, in any order, 200 times
  each: they never get stuck, and nobody is told the id of a device or a guest.
- Decided on the way: in Knockout, five draws in a row leave it to chance with everyone together too, and those who lose
  in the same round of duels share a place. A stand-in can't remove the host.
- A room that wakes up after a restart isn't here yet: it's in M3, with the API that saves it.

## M3 Playable

- The two themes, the sticker album first: tokens, 16 marks, pieces and motion. The QR code, scanned from a real screen.
- `protocol`, the API with its limits, storage and restarts, and the database.
- The web app: nickname and avatar, room, settings, public lobby, both games, results and playing again, credits,
  privacy. In English and Spanish from the first screen.
- Remote play and pass and play, mixed. Keyboard, screen reader, reduced motion, sounds.
- A bare page that watches a room without a seat, so that M6 finds the protocol ready.

**Checks:** end to end with several browsers, on a phone's size and a desktop's:

- drop the connection in the middle of a turn, reload, close and reopen: back within 2 seconds, in the same seat;
- restart the API in the middle of a match, by SIGTERM and by `kill -9`, with a turn's clock running;
- two players on one device against one on another; the same player in two tabs; the host leaves;
- a script that reads every message a browser gets, looking for what it shouldn't;
- axe on every screen in both themes, and a whole match by keyboard;
- the largest board on 360 × 640.

A load test says how many rooms one process holds; the aim is 500 rooms of four with an answer in under 50 ms for 95 of
every 100 moves. By hand: a match with VoiceOver, and one between two real phones, one of them locking its screen.

**Done:** `pnpm dev` and <http://localhost:3000>. A room opens in one tap, and friends come in with its QR code, its
link or its six letters, on their own phones or sharing one.

- Every check above passes in Chromium, at a phone's size and a computer's: a reload is back in its seat within 2
  seconds, and a match goes on after the API is stopped or killed, with what was left of the turn's clock.
- 500 rooms of four, a move every two seconds in each: 95 of every 100 reached all four within 2 ms, with a fifth of a
  core.
- Decided on the way: rooms have names ("Sleepy Otter"), the same for everyone, each in their language; the lizard is a
  lizard, since no set of emoji has the hand; Spanish avoids saying anyone's gender; a phone lying down gets a layout of
  its own.
- Left for a person: a match with VoiceOver now; one between two real phones, and the QR code from a real screen, once
  it's online, since on a developer's machine the API only answers to that machine.

## M4 Live

- Images, charts (`migrations`, `api`, `web`) and the release workflow, as in the sibling projects.
- The deployment's own configuration, outside this repository.
- The first release, and then an evening of real games.

**Checks:** a deploy in the middle of a match, timed (aim: under 15 seconds); a WebSocket open for an hour through the
gateway; a rollback.

**So far:** 0.1.0 is online since 2026-12-30.

- A match between two browsers: a card turned on one shows on the other in about a tenth of a second.
- Three restarts of the API in the middle of a match: people were out for 1 to 3 seconds, and came back to the same
  board.
- The second release, 0.2.0, in the middle of a match: about 6 seconds, with the new images to download, and the same
  board. The pages took some 10 seconds more than the server, and until then "Try again" brought the old one again. Now
  it goes on by itself until the new one comes.
- The end-to-end tests (all but the restarts, which start an API of their own) pass against the three images, run with a
  read-only disk, no privileges and the charts' memory limits.
- A room left open for 62 minutes with nobody touching it: one WebSocket all along, never closed.
- **Visits can be counted** with Plausible, through the site itself and without saying which room
  ([ADR-0008](adr/0008-statistics.md)). Online, and Plausible takes them. To check with a person's visit: that it shows,
  with the country.
- **A security review** of the repository, the deployment and the app. What it changed here: a connection that never says
  which room it wants is closed, there's a limit to how many there are in all, and to how many visits an address can
  count; the privacy page says what the server's log and the copies keep; in a release, whatever runs dependencies can't
  write to the repository; and there's a private way to report a problem ([SECURITY.md](../SECURITY.md)).
- A link to here shows a picture and words of its own in chats and social networks (missed until the site was shared for
  real). The site's has nothing of any game, so it doesn't get old; a room's is an invitation to the game it's playing,
  with that game's picture, which every new game must bring. The link itself says which game: nobody asks the room, since
  that would tell anybody whether a code is somebody's. The words are in the language that whoever asks for the page
  says, or English if it doesn't.
- A rollback wasn't tried: decided that it isn't worth it here. How to do one is in the [README](../README.md#releasing).
- Still to do, what a person checks: VoiceOver, two real phones,
  the QR code from a real screen, and an evening of real games.

## M5 Crazy

In this order, each one released by itself:

1. Mixed groups.
2. Living board.
3. Special cards.
4. Real time.
5. The presets that combine them.

**So far:**

- **Mixed groups:** ready. A mixed deck has pairs, threes and fours, as many of each as the cards allow: 30 cards are 3
  pairs, 4 threes and 3 fours. A card shows its dots only once it's turned over, and says them aloud too. The rules
  still mean the same for the matches being played, so a release doesn't end them.
- To try it: in a room, Change, Mixed bag. For a short one: Quick, More options, Mixed.
- **The living board:** two cards swap or a row shifts, every so many turns. It's a moment of its own between one turn and
  the next, so nobody plays meanwhile and the next one has all their time; whoever comes back halfway sees it too. What
  moves is drawn by chance from which places are face down, never from what's in them: the harness catches a board that
  cheats. Whoever has asked for less movement sees the cards outlined and reads which ones they are. Matches being played
  go on, and pages from before are told to reload. Still to do, if we like it: the board that turns, and found cards that
  are replaced.
- To try it: in a room, Change, Earthquake. For a lot of it: Quick, More options, One or the other, After every turn.
- **The special cards:** the six of them, each with its picture, its sound and a line that says what it does this time
  ("Leo misses the next turn"). Used ones stay on the board, faded. A peek leaves the server only for whoever peeks: the
  harness catches one that everyone sees, and a test reads all that the other phone is sent. On a shared phone the two
  cards stay covered until a finger, or a key, is held down on one of them, for three seconds at most. Matches being
  played go on, and pages from before are told to reload.
- To try it: in a room, Change, Minefield. For a lot of them: Quick, More options, choose some, and 3 of each.
- **Real time:** everyone turns cards over at once, on their own phone. A game can now say who's free to play as well as
  who it waits for, so nobody holds up the rest: whoever loses the connection finds the board as it is when they return.
  After a restart it begins again for everyone together, or ten seconds later. Whoever is late for a card isn't told
  off. The board doesn't move from its place while the words above it change.
- To try it: on two phones, in the same room, Change, Frenzy. For a short one: Quick, More options, Everyone at once.

**Checks:** the harness over every preset and thousands of random settings, since what breaks here is combinations; the
leak test above all, for peek.

## M6 TV

- `/tv`: its own code and QR, and pairing from the host's phone.
- The board for the TV and the controller for the phones, in both games and both themes. The QR code stays on the TV
  during a match.
- Sound from the TV, and the phones quiet.

**Checks:** a TV and three phones end to end; the TV reloads, or sleeps and wakes; text readable from three metres.

## More games

Not a milestone: one by one, each drawn first for us to look at, and then built and released by itself.

- **Zas** (which picture is on both cards?): ready. It's the first where everyone plays at once and there's nothing to
  hide: the next card is drawn when its time comes, so nobody can be told before. A tap says which card it's for, so one
  that arrives late never counts as a mistake. The cards come from a rule and not from a list, and a test looks at every
  pair of them. Matches being played go on, and pages from before are told to reload.
- To try it: on two phones, in the same room, Change, Zas. With small children, Little ones.
- **Incognito** (who hasn't seen the secret?): ready. It's the first with a secret that all but one share, so the
  harness is asked two things: that whoever is incognito, or only watches, can't know what it is, and that nobody else
  can know who they are. The eight pictures to guess from are drawn before the secret, and the secret from them, so that
  neither their order nor which they are says anything. If somebody leaves during the vote, everyone votes again: to take
  back only the votes for them would say whose those were.
- To try it: three or more, Change, Incognito. Out loud with one phone for all is the quickest.
- **Submarine** (shout your orders and obey everybody else's): ready, and not online yet. It's the first where they all
  win or lose at once: the first place has everyone, or nobody, and a game can say how it ended in its own words. What
  each has on their panel is a secret, and so is whose an order is for, or nobody would have to shout. The harness now
  lets the time run out before anyone moves again, as a room does. How much time there is comes from crews made up by a
  program, which read, wait for their turn to shout, and take a while to find things: with Crew, people used to it get to
  the bottom, and a first time is close. Real people may say otherwise.
- To try it: two or more phones in the same room, Change, Submarine. With children who can't read, Little ones: every
  order is a picture and a sign too.
- **Doodle** (what are they drawing?): ready, and not online yet. It's the first where people make something, so a game
  can now say that it's only among friends, and the room refuses to play it where anyone can walk in. What's drawn is
  seen at once by whoever draws it, and told to the server a few times a second as only what's missing there, so that
  what was drawn without a connection arrives when there's one. The harness is asked that nobody can tell which of the
  pictures it is from anything but the drawing.
- To try it: two or more phones, Change, Doodle.

**Checks:** the harness, as for any game. End to end, for Zas, a race with a wrong tap, three to the end while one
of them loses the connection, and somebody who only watches; for Incognito, a whole secret with nothing in any
browser that it shouldn't have, a match with one phone for all, and somebody who loses the connection and finds the
same secret; for Submarine, orders and controls that no other browser has been told of, all the way to the bottom
while one of them loses the connection, and sinking when nobody listens; for Doodle, a drawing that arrives at the
rest as it was made without anything that says what it is, one that goes on without a connection and after a reload,
and a public room that refuses it.

## Risks

| Risk                                                      | What we do                                                                                 |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Combinations of settings that make a dull or endless game | The harness bounds every match; presets are played by people before they get a name        |
| iOS closes sockets as soon as the screen locks            | Coming back fast is the design, not the exception; tested on a real iPhone in M4           |
| A restart takes longer than people wait                   | Timed in M4; what's slow (pulling the image, most likely) is known before anyone complains |
| Real time over a bad connection feels unfair              | Its preset, Frenzy, goes away if it isn't fun between two homes                            |
| Someone opens public rooms to annoy                       | No chat, limits, a host who can remove people, and one switch to close the public lobby    |

## Cut first, if something has to go

The pool, which can follow the first release; rows that shift and the board that turns; steal and reshuffle; Knockout's
board for the TV; more than two decks.
