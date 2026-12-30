# ADR-0007: Themes

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

The look is the sticker album. A room should also be able to look like something else, and the first something else is
the swimming pool. A theme must change how a room feels without touching how it plays, and a new one must not mean
drawing every screen of every game again.

## Decision

### 1. The room has a theme

The host chooses it, like the game, and can change it at any moment, even during a match. It's saved with the room and
everyone in it sees the same one, the TV too: "the star's turn" has to mean the same to all. Outside a room, the site is
always the sticker album.

### 2. What a theme is

A folder in `apps/web/src/themes/` with four things, all required by its type:

|                                                                     | The sticker album      | The pool               |
| ------------------------------------------------------------------- | ---------------------- | ---------------------- |
| **Tokens:** colours, type, corners, shadows, how a card turns       | Pink dots, white page  | Water and tiles        |
| **Marks:** the 16 players, each a colour and a shape or pattern     | Stickers with a face   | Beach towels           |
| **Pieces:** card back, found card, seat, room backdrop, TV backdrop | Sunburst and a sticker | The card on a towel    |
| **Its platypus**                                                    | Sitting, with a card   | Swimming, with goggles |

- **Screens and games use the pieces and never ask which theme it is.** A test keeps theme names out of them. The
  layout is the same in every theme, so the tests that find a button find it in all of them.
- **A guest's avatar is a number from 1 to 16.** Each theme draws it its own way: the star of the album is the striped
  towel of the pool. If two people in a room have the same one, the second to arrive gets the next that's free.
- **The deck isn't part of the theme.** Which pictures are on the cards changes how hard the game is, so it's a setting
  of the game.
- **A theme has no texts of its own,** except the name of the button that starts a match ("Open the packs", "Dive in"),
  and what each mark is called, for screen readers.

### 3. How it's built

Panda CSS makes each theme's tokens a block of variables under `data-theme`. The pieces are components; what isn't one
(the room's cover, what the board lies on, a letter of the code) is a class of the theme's. Their pictures load only
when a room uses them, before the board shows. Every room already sends its settings to every device; the theme is one
more field, checked against the list of themes. The server knows nothing else about it.

### 4. What every theme has to pass

The same checks as the first: axe on every screen, 4.5:1 for text and 3:1 for cards and marks, the 16 marks told apart
without colour, reduced motion, the largest board on 360 × 640, and a TV that reads from three metres.

## Options considered

- **Only colours and fonts:** cheap, and the pool wouldn't be a pool.
- **Each theme draws whole screens:** free, and every new game would have to be drawn once for each theme.
- **Each person chooses their own:** nicer for one, but people playing together talk about what they see. It could come
  later for whoever needs more contrast.

## Consequences

- The second theme is built in the same milestone as the first, for the reason there's a second game: to prove the
  border is in the right place.
- A new game must be drawn with the pieces. If it needs one that doesn't exist, every theme gets it.
- A third theme (the game show has mock-ups already) is a folder and its pictures.
