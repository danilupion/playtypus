# ADR-0006: Pictures

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Everyone in a room must see the same cards, so they can't be drawn with each device's emoji. A picture must not be
guessable before it's turned over, not even from what the browser downloads. The sources have different licences.

## Decision

- **Sources:** Fluent Emoji (MIT), Noto Emoji (Apache 2.0) and game-icons.net (CC BY 3.0), from their iconify packages,
  as development dependencies. The packages are large (Fluent's gradients alone are 100 MB), so only what's used is
  kept.
- **A deck is a list of names** in `packages/pictures`, each with its name in English and Spanish, for screen readers. A
  script turns each deck into one sprite.
- **The whole deck loads before the match,** as that one image. Nothing is requested when a card is turned over. Which
  of its pictures are in play isn't said.
- **At least 30 pictures a deck, except the cruel one:** enough for the largest board in pairs. The settings refuse a
  board the deck can't fill.
- **The cruel deck is the 24 clocks,** which both emoji sets have: the same face with the hands moved. It's hard by
  shape, never by colour alone, so it's as cruel to everyone.
- **Credits:** a page in the app names every source and its licence, and the licences' texts ship with the images. The
  icons on game-icons.net have about 35 authors, whose names must be given and aren't in the iconify package: they're
  taken from the project's own repository, where each author has a folder, and kept in `credits.ts`. A picture without
  one fails the tests.
- **Reactions, and the hands of Knockout,** are one more sprite, from Fluent Emoji. No set has a hand for the lizard, so
  it's a lizard.
- **Incognito's clues** are another, also from Fluent Emoji: 68 things that could go with almost anything. None is in a
  deck whose pictures can be the secret, since to give that one would be to say it, and a test looks. Submarine's
  controls are called by them too: eight panels of six take 48.
- **The platypuses are our own drawings,** one for each theme ([ADR-0007](0007-themes.md)). No set has one.

## Options considered

- **One file for each picture:** the request for it would say what the card is.
- **Pictures inside the page's code:** the same, once someone reads it, and heavier.
- **Moon phases, or hearts of several colours, as the cruel deck:** eight moons are too few, and hearts differ only by
  colour.

## Consequences

- A new deck is a list of names and a sprite.
- Checked on 2026-12-29: of 4,134 icons in the iconify package, one has no author in the repository, and 63 names belong
  to more than one. None of those is used.
