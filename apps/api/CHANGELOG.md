# @playtypus/api

## 0.9.1

### Patch Changes

- fea759b: Dependencies bump
- Updated dependencies [fea759b]
  - @playtypus/db@0.1.1
  - @playtypus/engine@0.3.1
  - @playtypus/games@0.8.1
  - @playtypus/protocol@0.8.1
  - @playtypus/room@0.3.1
  - @playtypus/visitors@0.2.1

## 0.9.0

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

## 0.8.0

### Minor Changes

- cc76977: Incognito, a new game: everyone knows the secret but one of you, who has to pretend. Clues are a word out loud or a
  picture, and it's also for one phone shared by all.

### Patch Changes

- Updated dependencies [cc76977]
  - @playtypus/games@0.7.0
  - @playtypus/protocol@0.7.0
  - @playtypus/room@0.2.1

## 0.7.0

### Minor Changes

- 936c2bf: Zas, a new game: your card and the one in the middle have one picture in common, and whoever taps it first wins the card.

  After a restart, a match with no turns waits for everyone between one card and the next too.

### Patch Changes

- Updated dependencies [936c2bf]
  - @playtypus/games@0.6.0
  - @playtypus/room@0.2.1
  - @playtypus/protocol@0.6.0

## 0.6.0

### Minor Changes

- db7ebdb: Mnemo in real time: no turns, everyone at once, and a group is for whoever turns over its last card. And Frenzy, a
  version with it.

### Patch Changes

- Updated dependencies [db7ebdb]
  - @playtypus/engine@0.2.0
  - @playtypus/games@0.5.0
  - @playtypus/room@0.2.0
  - @playtypus/protocol@0.5.0

## 0.5.0

### Minor Changes

- ba62749: Special cards in Mnemo, hidden among the others: bomb, joker, peek, magnet, snooze and tornado. And Minefield, a version
  with all six.

### Patch Changes

- Updated dependencies [ba62749]
  - @playtypus/games@0.4.0
  - @playtypus/protocol@0.4.0
  - @playtypus/room@0.1.0

## 0.4.0

### Minor Changes

- 1877ef1: Mnemo on a living board: between turns two cards swap places or a row shifts, in sight of everyone. And Earthquake, a
  version with both.

### Patch Changes

- Updated dependencies [1877ef1]
  - @playtypus/games@0.3.0
  - @playtypus/protocol@0.3.0
  - @playtypus/room@0.1.0

## 0.3.0

### Minor Changes

- 5e2088b: The privacy page says what the server's own notes and the copies keep. A connection that doesn't say which room it wants
  is closed, there's a limit to how many there are in all, and to how many visits an address can count. "Try again", when
  there's a new version, keeps trying until it's there.

### Patch Changes

- Updated dependencies [5e2088b]
  - @playtypus/visitors@0.2.0

## 0.2.0

### Minor Changes

- 79297c4: Mnemo with mixed groups: pairs, threes and fours in one deck, and dots on each card that say how many there are of it.

### Patch Changes

- Updated dependencies [79297c4]
  - @playtypus/games@0.2.0
  - @playtypus/protocol@0.2.0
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
  - @playtypus/room@0.1.0
  - @playtypus/db@0.1.0
  - @playtypus/protocol@0.1.0
