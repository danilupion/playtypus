# Brief

## What it is

A website where friends play small games together, each on their own device or sharing one. Every game is a plug-in to
one platform of rooms, seats and reconnection. The first is **Mnemo**, the memory game, plain by default and very
configurable. It replaces a 2022 proof of concept; only the idea is kept.

The name is **Playtypus**. A studio is called "Playtypus Games": that form is never used, and the look keeps clear of
theirs.

## Words

| Word   | Meaning                                                                                                  |
| ------ | -------------------------------------------------------------------------------------------------------- |
| Game   | A plug-in: Mnemo, Knockout, Zas, Incognito, Submarine, Doodle                                            |
| Room   | Where people meet. It has a code, a host, seats, and a game with its settings. It outlives its matches   |
| Match  | What a room plays in one go, ending in a winner, or with all of them winning or losing at once           |
| Round  | One board dealt and cleared, in Mnemo; one throw by everyone left, in Knockout; one secret, in Incognito |
| Device | A browser that has visited, known by a secret cookie                                                     |
| Guest  | A nickname and an avatar, with a stable id. A device can hold several                                    |
| Theme  | How a room looks: the sticker album or the pool. It never changes how a game plays                       |
| Seat   | A guest's place in a match. Whoever is in the room without one is watching                               |

## What it must do

1. **Play without signing up.** A nickname, an avatar, and in. An account could adopt a guest later; none are built now.
2. **Rooms by link, QR or short code.** Private unless the host lists one in the public lobby, where anyone can join or
   watch. The host can lock the room, remove someone, skip a turn and change the code.
3. **Every way of sitting down, mixed in one room.** Each on their own device, several passing one around, or both.
   Each game says which it supports for the settings chosen, and the lobby offers only those.
4. **A shared TV** right after the first release: the board on the big screen, phones as controllers. The protocol
   allows for it from the start.
5. **Coming back is normal.** A locked phone, a reload or a change of network: back in the seat, with the right state,
   in a second or two. A deploy doesn't end a game either.
6. **English and Spanish.** The browser's language by default, with a switch.
7. **Rooms with a theme,** chosen by the host: the sticker album or the pool.
8. **Two games at first:** Mnemo, and a tiny one that isn't memory-shaped, Knockout. Then more, one by one: Zas is the
   third, Incognito the fourth, Submarine the fifth, and Doodle the sixth.

## When someone doesn't come back

Decided in [ADR-0003](adr/0003-rooms-devices-and-seats.md); in short:

- Their seat, score and place are theirs until the match ends. Nobody else's game waits long: a turn with a clock runs
  out, one without is skipped after 45 seconds, and after two in a row their turns are skipped at once until they
  return.
- If the host is gone for a minute, another player stands in, and the role goes back when the host does.
- If everyone goes, the match pauses, clocks included.
- The same player in two tabs plays in both.

## Mnemo

**The classic** is the default and one tap away: pairs, 5 × 6 cards, turns, no clock, a match plays again. Everything
else is optional, set by the host, with named presets on top.

| Setting       | Choices                                                                                        |
| ------------- | ---------------------------------------------------------------------------------------------- |
| Group size    | Two to six of a kind, or mixed in one deck                                                     |
| Board         | 12 to 60 cards, at most 6 columns so that a card is never under 44 px on a 360 px phone        |
| Players       | 2 to 8                                                                                         |
| Match         | 1, 3 or 5 rounds, or the first to win 2 or 3; won by rounds or by points                       |
| Turn time     | None, or 10 to 60 seconds                                                                      |
| Living board  | Cards swap, rows shift, the board turns, found cards are replaced                              |
| Special cards | Bomb, joker, peek, steal a group, skip, reshuffle                                              |
| Real time     | No turns: everyone flips at once, with a cooldown for mistakes. One device each                |
| Deck          | One set of pictures a match, among them a cruel one: 24 clocks that differ only by their hands |

- **Mixed groups tell you how many to find.** In a deck with 2 foxes, 3 frogs and 4 owls, every owl has four dots in a
  corner. There are only pairs, threes and fours, as evenly as the cards allow, and any number of cards will do.
- **The living board is an option, off by default.** Every few turns, between turns, two cards that are face down change
  places, or a row shifts. Everyone sees them move, slowly and still face down, and it's also said in words ("C4 and E1
  swap places"): whoever pays attention still knows where the fox is. The host says which of the two it does, or either,
  and every how many turns. In a row that shifts every card goes one place along, found ones too, and the one at the end
  goes round to the other. The reshuffle card is the one-off version of it.
- **Special cards are hidden on the board among the others,** and work when someone turns them over. Nobody holds one.
  After any of them but the bomb, the turn goes on. The host says which ones there are and how many of each, up to half
  of the board; there may be one or two more, so that every group is whole. The round ends with the last group, even if
  a special card is still face down.
  - **Bomb:** your turn ends, and the last group you found is turned face down again.
  - **Joker:** completes the group of the card it's turned over with, and the whole group is yours.
  - **Peek:** choose two cards that only you see for three seconds (on a shared phone, while you hold your finger down).
  - **Steal:** a group another player found becomes yours, and changes to your mark.
  - **Skip:** the next player loses a turn.
  - **Reshuffle:** the cards still face down change places, and nobody can follow them.
- **Presets, to begin with:** Classic; Threes; Quick (12 cards, 10 seconds a turn); Marathon (60 cards); Clocks (the
  cruel deck); Mixed bag (mixed groups); Earthquake (living board); Minefield (special cards); Frenzy (real time).
- **The board has the same rows and columns on every screen,** phone or TV. "The one at C4" means the same to everyone,
  and a row that shifts is the same row.
- **Impossible or silly settings are refused, with the reason,** by one schema, in the lobby and on the server: fours on
  30 cards, 30 pairs from a deck of 24 pictures, real time on a shared phone, quarter turns of a board that isn't
  square.
- **Found cards stay on the board, face up, marked as their finder's:** with their colour and with their pattern or
  shape, never by colour alone. The board tells the story of the match.
- **A turn ends at the first card that doesn't match,** whatever the size of the group.
- **A point for every card in a group after the first:** a pair 1, a three 2, a four 3. A tied round counts for everyone
  who tied. A match goes to whoever wins most rounds, then to most points, and otherwise it's shared. The first to play
  is drawn, then moves on one player each round.
- **In real time everyone sees everything,** and a group goes to whoever turns over its last card, in the order the
  server hears them. A miss closes your cards and stops you for two seconds. A slow connection does lose close calls.
  Whatever is face up counts, a miss that hasn't closed yet too, and each open card says who turned it over. Everyone
  begins together, after three seconds to be ready. What's about turns isn't for real time: the clock, the living board
  and the special cards.
- **Everyone sees the same pictures:** never the device's own emoji ([ADR-0006](adr/0006-pictures.md)).

## Knockout

Rock, paper, scissors for 2 to 16 players, each on their own device. Throws are secret until everyone has thrown or 10
seconds pass. Last one standing wins. The host chooses two things:

- **The hands:** the classic three, or rock, paper, scissors, lizard, Spock, the version by Sam Kass and Karen Bryla
  that The Big Bang Theory made famous. Each hand beats two and loses to two. They're credited; nothing of the show's is
  used.
- **How everyone meets:**
  - **All at once,** the default. Everyone throws, and your hand meets everyone else's: whoever loses to more people
    than they beat is out. The last two play the best of three. The usual rule, where all three hands on the table is a
    draw, doesn't work in a crowd: in a simulation 16 players needed 232 throws on average, and with this one, 5.
  - **Duels.** Everyone left is paired, and each pair plays the best of three. With an odd number, one goes through.
    Those who lose in the same round share a place.

Either way, after five draws in a row chance decides.

Moves are secret and simultaneous, players drop out, and several duels run at once: nothing Mnemo does. Secret moves
also rule out passing one phone around.

## Zas

A race of eyes for 2 to 8 players, each on their own device. Everyone has a card with some pictures, and there's another
in the middle for all. Between any two cards there's one picture that's the same, and only one.

- **Whoever taps it first, on their own card, wins the one in the middle,** which becomes their new card. Everyone sees
  who it was and with which picture, and a second and a half later there's another. When there are no more to win,
  whoever has most wins, and a tie is shared.
- **A wrong one stops you for two seconds,** and nobody else. A tap that arrives after somebody else's isn't a wrong one.
- **Nobody is waited for.** Whoever loses the connection finds the card that's there when they return.
- **The host chooses** how many pictures there are on each card (4, 5, 6 or 8), which (animals, food, fantasy, or a bit
  of everything), whether they're all the same size or big, small and leaning, and how many cards there are to win. With
  8 on each there must be 57 different ones, so it's a bit of everything. The clocks aren't for this: turned round, one
  is as good as another.
- **Presets:** Classic (6 pictures, 20 cards); Little ones (4 pictures, all the same size, 10 cards); Eagle eyes (8).
- The next card is never the one that whoever has just won could find with the same picture again.
- The idea is a very old one in geometry, and there are well-known card games with it. Neither their names nor their
  looks are used.

## Incognito

Everyone knows the secret but one of you, who has to pretend. For 3 to 8 players, on their own devices or sharing one.

- **Everyone sees the same picture except one**, who is only told what kind of thing it is. They know that they're the
  one, and nobody else does.
- **Each gives a clue, twice round:** one word out loud, or one small picture out of twelve. It has to show that you know
  the secret, and not say what it is. Words are never typed: that would be a chat.
- **Then everyone votes at once** for whoever they think it is. Votes can be changed until the last one, and then they're
  all seen. With a tie nobody is caught.
- **Whoever is caught has a last chance:** to pick the secret out of eight pictures.
- **Points:** two for whoever is incognito if they get away, one if they're caught and guess it; and one for each of the
  others if they don't. After three secrets, whoever has most points wins.
- **The host chooses** how clues are given, how many each gives (1 to 3), what the secret can be (animals, food,
  fantasy), whether there's a clock, and how many secrets there are (1, 3 or 5).
- **Presets:** Out loud; With pictures (60 seconds for each); Lightning (pictures, once round, 30 seconds, 5 secrets).
- **Sharing a device,** each looks while they hold a finger on the card, and passes it on. To vote they all point at
  somebody at once, and one of them taps whoever gets the most fingers.
- **Nothing gives them away:** the two kinds of card look alike from across a table, the big words on top are the same for
  all, and so are the sounds.
- If whoever was incognito leaves, that secret is over with no points. With fewer than three left, so is the match.
- Clues with pictures are to be tried: if they aren't fun, they go.

## Submarine

Everyone shouts and everyone obeys. For 2 to 8 players, each on their own device, in the same room or on a call. It's the
first where nobody plays against anybody: all win, or all lose.

- **Each has a panel of controls,** called by their pictures: buttons to press, levers that are up or down, and dials
  from 1 to 4. No two in the submarine have the same picture.
- **Each has one order at a time,** and it's always for somebody else's panel, without saying whose: "Cactus: up!". So
  it has to be shouted, and everybody has to listen while they shout theirs.
- **An order that nobody obeys in time is a leak.** The water rises behind the controls, on every phone at once. If it
  gets to the top, they sink.
- **After enough orders they go deeper:** other controls, five seconds to look at them, less time for each order, and
  some of the water goes out. At the bottom of the last one they've won.
- **Touching what nobody asked for** leaves it as it was and that panel stuck for a second and a half, so that trying
  everything doesn't pay. What was asked for a moment ago is forgiven.
- **The more they are, the more time they have,** and the orders don't double if the people do: they can't all be heard
  at once.
- **The host chooses** how many controls each has (3, 4 or 6), whether there are numbers, how fast it goes, and how many
  times they go deeper (3, 5 or 8).
- **Presets:** Crew (4 controls, 5 depths); Little ones (3, without numbers, calm, 3 depths); Storm (6, frantic).
- **Whoever isn't there** is left alone after three orders that run out without them touching anything: nobody is asked
  for anything of theirs until they're back. With only two left that can't be, and they'll sink.
- Everyone has a win more in the room if they get to the bottom, and nobody has if they sink.
- There are well-known games where people shout orders at each other. Neither their names nor their looks are used.

## Doodle

One draws with a finger, and the rest say what it is before anyone else does. For 2 to 8 players, each on their own device.

- **Whoever draws chooses one of three pictures** that only they see. They can leave it to somebody else, too: nobody has
  to draw. The others see the drawing as it's being made.
- **The rest choose from twelve,** all of the same kind, with one tap. Each can get three wrong; with more it would be a
  matter of tapping them all. Nobody is told what somebody else has tapped.
- **Points:** three for the first to guess it, two for the second and one for the rest. Whoever draws has one for each of
  them, up to three. When everybody has drawn twice, whoever has most points wins.
- **To draw with:** six colours, a thin line and a thick one, taking back the last line, and starting again.
- **The time starts with the first line.** Without one in twenty seconds, it's somebody else's turn.
- **The host chooses** what's drawn (animals, food, fantasy, things, or a bit of everything), how many pictures there are
  to choose from (6, 9 or 12), the seconds for each drawing (30, 60 or 90), and how many each of them draws (1 to 3).
- **Presets:** Sketch; Little ones (animals, 6 pictures, 90 seconds, one each); In a hurry (things, 30 seconds).
- **Never in a public room.** What's drawn can be anything, words too, and nobody looks at it first. Among friends that's
  fine; with strangers it would be the chat that there isn't. Nor can a room be made public while it's being played.
- Drawings aren't kept: each goes when the next one starts, and the last one with the match.
- The game is an old one, for a board and two teams. There are well-known versions of it, on paper and online: neither
  their names nor their looks are used.

## The look

- **The sticker album** is the look of the site and the default theme of a room: pink dots, white pages, stickers with a
  white edge, and a purple platypus with a card in its hand, which is also the site's icon and is in the pictures that
  chats show of a link: one for the site, and one for each game.
- **The pool** is the second theme: water, tiles, beach towels, and a platypus with goggles seen from above.
- A theme changes the whole room, on every phone and on the TV, and nothing about the rules
  ([ADR-0007](adr/0007-themes.md)).
- **The QR code is always in sight,** in the room and on the TV, during a match too. Tapping it on a phone fills the
  screen with it. Next to it, the code in letters.

## Strangers will come

- No text chat: six quick reactions instead. Room names are generated ("Sleepy Otter"), never typed.
- Codes have six characters from 28, without look-alikes or vowels: about 480 million. Ten wrong ones and an address
  waits ten minutes.
- What a device can open, join and send is limited ([ADR-0004](adr/0004-live-connection.md)).
- **What is deleted:** a room 48 hours after the last person leaves it; a guest and its device 90 days after the last
  visit. There is no other record of who played what, but for the server's copies, for about three months, and its log
  of requests, for a few days, with each one's address and page. The privacy page says both.

## What it must respect

- **The server decides.** What a player shouldn't know never reaches their device, and nothing hints at it.
- **WCAG 2.2 AA:** the whole game by keyboard and by screen reader, never colour alone, reduced motion respected, and
  sounds that can be muted. A card is announced by its place and what shows ("C4, frog").
- **No tricks and no trackers:** no ads, no third-party scripts, one necessary cookie for the device and one for the
  language. Visits may be counted, but never which room or who ([ADR-0008](adr/0008-statistics.md)).

## Not now

Accounts, players' statistics, chat, a native app, more than one server.

## Maybe later

Special cards that are earned and kept; mixed groups without dots, as a gamble; a living board that only says how many
cards moved; more themes; talking to each other in a room, for whoever is allowed to.
