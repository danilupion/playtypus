# ADR-0001: Application stack

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

The owner's newer projects share a stack, its tooling and its release pipeline. None of them runs a WebSocket on it yet.
The first version of this game was Express, Socket.IO and Create React App.

## Decision

- **Toolchain:** Node 26, pnpm 12, Turbo, TypeScript 7 strict and ESM through `@slango.configs/*`, oxlint (type-aware),
  Prettier, Vitest, Playwright, changesets. Versions as in the sibling projects; anything new, latest stable.
- **API:** Fastify, the only code that touches Postgres. It also holds the rooms and their WebSocket
  (`@fastify/websocket`, which is `ws` behind Fastify's hooks, so the origin, the cookie and the limits are checked
  before the upgrade).
- **Postgres**, with SQL migrations (dbmate) and typed queries (Kysely). Two roles: `playtypus_owner`, for the
  migrations only, and `playtypus_app`, which owns nothing.
- **Web:** Next.js and Panda CSS, on the same origin as the API. It has no database access.
- **Controls are the browser's own,** styled in `apps/web`: buttons, inputs, `<dialog>`, `popover`. Ark UI comes in for
  a control the browser lacks, when one appears. There's one web app, so no `packages/ui`.
- **Texts:** next-intl through `packages/i18n`, English as the source and Spanish typed against it, so a missing string
  fails the type check.
- **Sounds are made in the browser** (Web Audio): nothing to download or to license.

### Packages

| Package                        | What it holds                                                                       | May import             |
| ------------------------------ | ----------------------------------------------------------------------------------- | ---------------------- |
| `packages/engine`              | What a game is ([ADR-0002](0002-games.md)), the random generator, the test harness  | nothing                |
| `packages/games`               | `mnemo/`, `knockout/` and the list of games                                         | `engine`, `pictures`   |
| `packages/room`                | The rules of a room, as pure code too ([ADR-0003](0003-rooms-devices-and-seats.md)) | `engine`               |
| `packages/protocol`            | The messages, as zod schemas ([ADR-0004](0004-live-connection.md))                  | `room`                 |
| `packages/pictures`            | The decks, their sprites and their credits ([ADR-0006](0006-pictures.md))           | nothing                |
| `packages/db`, `packages/i18n` | Typed queries; every text, and the names of the rooms                               | nothing                |
| `apps/api`, `apps/web`         | Sockets, clocks and storage; screens, with one folder for each game                 | all; `db` only the API |

The last column holds by itself, since a package can only import what it declares. `room` declares the games for its
tests, and a lint rule keeps them out of the rest of it. `zod` is everywhere, and `engine` also has `@noble/ciphers`.
Games import `pictures` for the names of the decks and how many pictures each has, which their settings depend on.

## Options considered

- **Socket.IO:** what it adds is reconnection, rooms, acknowledgements and long polling. Its reconnection restores a
  transport, not a player's seat, which has to be ours anyway; rooms here are objects with rules; acknowledgements are
  one field; and every browser that runs the app has WebSockets. It would cost its own framing and a client of its own.
- **Server-sent events up, requests down:** simpler to proxy, but a tap would be a request with its own latency and
  order, and real time needs both.
- **A Vite app served by the API:** one process less, but then every web release would restart the rooms.

## Consequences

- Moving between the owner's projects costs nothing in tooling, and their CI, charts and release scripts are the start.
- The live connection is ours to design and to test: ADR-0004 and ADR-0005.
- In development Next.js passes `/api` on to the API, WebSocket included: its rewrites proxy upgrades (checked in the
  source of 16.5.3).
