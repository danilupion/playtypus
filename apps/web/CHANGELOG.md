# @playtypus/web

## 0.11.1

### Patch Changes

- fea759b: Dependencies bump
- Updated dependencies [fea759b]
  - @playtypus/engine@0.3.1
  - @playtypus/games@0.8.1
  - @playtypus/i18n@0.9.1
  - @playtypus/pictures@0.4.1
  - @playtypus/protocol@0.8.1
  - @playtypus/room@0.3.1
  - @playtypus/visitors@0.2.1

## 0.11.0

### Minor Changes

- c732cfe: Doodle, a new game: one of you draws with a finger, and the rest race to say what it is. It's only for rooms by link: a
  public one refuses it, since what's drawn can be anything.
- c732cfe: Submarine, a new game: shout your orders, obey everybody else's, and go deep. It's the first where you all win or lose
  together.

### Patch Changes

- Updated dependencies [c732cfe]
- Updated dependencies [c732cfe]
  - @playtypus/engine@0.3.0
  - @playtypus/games@0.8.0
  - @playtypus/room@0.3.0
  - @playtypus/protocol@0.8.0
  - @playtypus/i18n@0.9.0

## 0.10.0

### Minor Changes

- cc76977: Incognito, a new game: everyone knows the secret but one of you, who has to pretend. Clues are a word out loud or a
  picture, and it's also for one phone shared by all.

### Patch Changes

- Updated dependencies [cc76977]
  - @playtypus/games@0.7.0
  - @playtypus/pictures@0.4.0
  - @playtypus/protocol@0.7.0
  - @playtypus/i18n@0.8.0
  - @playtypus/room@0.2.1

## 0.9.0

### Minor Changes

- 936c2bf: Zas, a new game: your card and the one in the middle have one picture in common, and whoever taps it first wins the card.

  After a restart, a match with no turns waits for everyone between one card and the next too.

### Patch Changes

- Updated dependencies [936c2bf]
  - @playtypus/games@0.6.0
  - @playtypus/pictures@0.3.0
  - @playtypus/room@0.2.1
  - @playtypus/protocol@0.6.0
  - @playtypus/i18n@0.7.0

## 0.8.0

### Minor Changes

- db7ebdb: Mnemo in real time: no turns, everyone at once, and a group is for whoever turns over its last card. And Frenzy, a
  version with it.

### Patch Changes

- Updated dependencies [db7ebdb]
  - @playtypus/engine@0.2.0
  - @playtypus/games@0.5.0
  - @playtypus/room@0.2.0
  - @playtypus/protocol@0.5.0
  - @playtypus/i18n@0.6.0

## 0.7.0

### Minor Changes

- ba62749: Special cards in Mnemo, hidden among the others: bomb, joker, peek, magnet, snooze and tornado. And Minefield, a version
  with all six.

### Patch Changes

- Updated dependencies [ba62749]
  - @playtypus/games@0.4.0
  - @playtypus/protocol@0.4.0
  - @playtypus/i18n@0.5.0
  - @playtypus/pictures@0.2.0
  - @playtypus/room@0.1.0

## 0.6.0

### Minor Changes

- c93c0a3: The picture of a link to the site has nothing of any game, and an invitation to a room has the picture and the name of
  the game it's playing.

### Patch Changes

- Updated dependencies [c93c0a3]
  - @playtypus/i18n@0.4.2

## 0.5.0

### Minor Changes

- 869c325: A link to here has a picture and words of its own in chats and social networks, and a room's link is an invitation.

### Patch Changes

- Updated dependencies [869c325]
  - @playtypus/i18n@0.4.1

## 0.4.0

### Minor Changes

- 1877ef1: Mnemo on a living board: between turns two cards swap places or a row shifts, in sight of everyone. And Earthquake, a
  version with both.

### Patch Changes

- Updated dependencies [1877ef1]
  - @playtypus/games@0.3.0
  - @playtypus/protocol@0.3.0
  - @playtypus/i18n@0.4.0
  - @playtypus/room@0.1.0

## 0.3.0

### Minor Changes

- 5e2088b: The privacy page says what the server's own notes and the copies keep. A connection that doesn't say which room it wants
  is closed, there's a limit to how many there are in all, and to how many visits an address can count. "Try again", when
  there's a new version, keeps trying until it's there.

### Patch Changes

- Updated dependencies [5e2088b]
  - @playtypus/visitors@0.2.0
  - @playtypus/i18n@0.3.0

## 0.2.0

### Minor Changes

- 79297c4: Mnemo with mixed groups: pairs, threes and fours in one deck, and dots on each card that say how many there are of it.
- c954c93: Visits can be counted with Plausible, through the site itself and without saying which room they are to. And the site
  has a `favicon.ico`.

### Patch Changes

- Updated dependencies [79297c4]
- Updated dependencies [c954c93]
  - @playtypus/games@0.2.0
  - @playtypus/protocol@0.2.0
  - @playtypus/i18n@0.2.0
  - @playtypus/room@0.1.0

## 0.1.0

### Minor Changes

- 8de254f: The first release: an image of each, and the charts that put them online.
- 6618701: Rooms to play in from any browser: their link and QR code, both games, two themes, in English and Spanish.

### Patch Changes

- Updated dependencies [2ba9ba3]
- Updated dependencies [6618701]
  - @playtypus/engine@0.1.0
  - @playtypus/games@0.1.0
  - @playtypus/pictures@0.1.0
  - @playtypus/room@0.1.0
  - @playtypus/i18n@0.1.0
  - @playtypus/protocol@0.1.0
