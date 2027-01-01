# CLAUDE.md

Small games to play together, each on their own device or sharing one. Every game is a plug-in to one platform of rooms,
seats and reconnection.

- Scope: `docs/BRIEF.md` · Milestones and state: `docs/PLAN.md` · Decisions: `docs/adr/` (0001 stack, 0002 games, 0003
  rooms and seats, 0004 live connection, 0005 saving and running, 0006 pictures, 0007 themes, 0008 statistics)

## Non-negotiables

- **This repository is public: nothing about the operator's infrastructure goes in it**, in files, comments or commit
  messages: no cluster, host or registry names, addresses, or where the deployment's configuration lives.
- **The server knows, the browser is told.** Only a game's `view` and `seen`, and the room's `viewFor` and `newsFor`,
  leave the server. Nothing else of a state does, not even an id that could be matched later.
- **Games and rooms are pure.** Time, chance and the outside world come in as arguments; the linter refuses the rest.
  States are plain JSON and never changed in place.
- **Every game passes the harness** (`packages/engine/src/testing/harness.ts`): it ends, it can be saved, the same seed
  is the same match, and it tells nobody what they shouldn't know. A new secret needs its line in the game's `redeal`.
- **A saved match keeps its meaning.** If `packages/games/saved/` changes, the game's `version` goes up.
- **Losing the connection is normal.** ADR-0003's table says what happens to whoever goes, and each line has its test.
- **Little about people:** a nickname and an avatar. No accounts, no chat (a game where people draw is `amongFriends`:
  never in a public room), nothing from third parties in the browser. Visits
  are counted without a room's code (ADR-0008): a new page goes on the list in `statistics/relay.ts`.
- **Every picture has an author and a licence** in `packages/pictures`.
- **Git:** no commit, push or branch operations without explicit permission.

## Layout

- `packages/engine`: what a game is (`game.ts`), a match of one (`match.ts`), chance that can be saved (`random.ts`),
  and the harness
- `packages/games`: `mnemo/`, `knockout/`, `zas/`, `incognito/`, `submarine/`, `doodle/`, the list of them (`games.ts`)
  and how to try each (`testing/trials.ts`)
- `packages/room`: `room.ts` (what a room is, and its times), `happen.ts` (what can happen to it), `playing.ts` (its
  match, and time going by), `view.ts` (what each device gets)
- `packages/pictures`: the decks, the reactions and hands, the clues, their credits, and a sprite of each made in the build
- `packages/protocol`: what the browser and the server say (`live.ts`, `http.ts`), and the rooms' codes
- `packages/visitors`: telling visitors apart by their address, and how much each may do; for both servers
- `packages/i18n`: every text, in English (the source) and Spanish; `packages/db`: typed queries
- `apps/api`: `writer.ts` (one process at a time has the rooms), `rooms/hub.ts` (rooms in memory, saved), `live/`
  (sockets), `devices/` (cookies and guests)
- `apps/web/src`: `live/` (the connection), `room/` (screens), `games/` (each game's board and settings), `themes/` (how
  a room looks), `ui/` (controls), `statistics/` (visits, through the site itself)
- `helm-charts/playtypus`: the umbrella chart; each deployable (`db`, `apps/api`, `apps/web`) has its own `Dockerfile` and
  `helm-chart`
- `e2e`: the whole app in browsers (`pnpm test:e2e`), and `load.ts` (`pnpm load`)

## Conventions

- TypeScript 7 strict via `@slango.configs/*`, ESM, no `any`. Tests next to the code as `*.spec.ts`.
- Dependencies: latest stable only, exact versions; pnpm's 3-day minimum release age applies.
- Refusals and reasons are keys (`tooFewPlayers`); the texts, in English and Spanish, are the web app's.
- A change to a package needs a changeset (`pnpm release:note`). One to a deployable must name it, or its image isn't
  built (`scripts/check-deployables-released.sh`).
- Markdown lines under 120 characters.
