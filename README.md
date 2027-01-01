# Playtypus

Small games to play together: everyone on their own phone, several sharing one, or all in front of a TV. Open a room,
show its QR code, play.

- **Mnemo**, a memory game with as many settings as you can bear.
- **Knockout**, rock-paper-scissors for up to sixteen, with or without lizard and Spock.
- **Zas**, a race of eyes: your card and the one in the middle have one picture in common. Who sees it first?
- **Incognito**, everyone knows the secret but one of you, who has to pretend. Who is it?
- **Submarine**, shout your orders, obey everybody else's, and go deep. You win or sink together.
- **Doodle**, one of you draws with a finger, and the rest race to say what it is.

It's being built: the six can be played, and more games and ways to play them are coming ([the plan](docs/PLAN.md)).

- What it is and what it must respect: [docs/BRIEF.md](docs/BRIEF.md)
- Milestones and where it stands: [docs/PLAN.md](docs/PLAN.md)
- Decisions: [docs/adr/](docs/adr/)

## Development

Node 26 (`.nvmrc`), pnpm 12 and Docker, for Postgres.

```bash
pnpm install
cp .env.example .env
pnpm db:up && pnpm db:migrate
pnpm dev           # http://localhost:3000
pnpm demo          # a match of each game between random players, in the terminal
```

| Command                                         | What it does                                |
| ----------------------------------------------- | ------------------------------------------- |
| `pnpm build` · `pnpm build:check` · `pnpm test` | Build · type check · unit tests             |
| `pnpm lint` · `pnpm format`                     | oxlint (type-aware) and Markdown · Prettier |
| `pnpm test:db`                                  | The API and the roles, against Postgres     |
| `pnpm test:e2e`                                 | The whole app, in Chromium                  |
| `pnpm load`                                     | 500 rooms playing at once                   |
| `pnpm lint:charts`                              | The Helm charts (needs Helm)                |
| `pnpm release:note`                             | A note of what a change brings, for release |

Packages use each other's builds: after changing one, `pnpm build` before testing another (`pnpm test` does it for you).

## Adding a game

A game is data and pure functions: no clock, no chance and no network of its own. See
[ADR-0002](docs/adr/0002-games.md).

1. Write it in `packages/games/src/<game>/`, as a `Game` of `@playtypus/engine/game`.
2. Add it to the list in `packages/games/src/games.ts`.
3. Say how to try it in `packages/games/src/testing/trials.ts`: any settings, any move, and what a player can't see.
4. Give it its screens in `apps/web/src/games/<game>/`, its texts in `packages/i18n`, and the picture its links show in
   `apps/web/scripts/links.js` (`pnpm --filter @playtypus/web draw`).

The tests then play hundreds of matches of it, and fail if one doesn't end, can't be saved, or tells somebody what they
shouldn't know. The end-to-end tests fail if its links have no picture.

## Releasing

`pnpm release:note` with every change to a deployable. After CI passes on `main`, the release workflow bumps the
versions, builds the images that changed (migrations, API, web app) and writes their tags into
`helm-charts/playtypus/values.yaml`.

To go back to an earlier version, put its tags there again, in a commit that says `[skip ci]`: without it, the release
workflow finds the newer versions ahead of the chart and ships them again. So will the next push to `main`, which should
bring the fix.

A deployment gives the chart its host, gateway, registry and secrets; `helm-charts/playtypus/ci/example-values.yaml` has
one of everything. It needs Postgres with the two roles in `db/local/init.sh`, and the name and email of whoever runs it,
which the privacy page shows. That page also says that the gateway's log lasts a few days and the backups about three
months: if yours last longer, change it (`privacy`, in `packages/i18n`). Visits are counted with Plausible if it's given
one ([ADR-0008](docs/adr/0008-statistics.md)). There is one API, always: it has the rooms in memory
([ADR-0005](docs/adr/0005-saving-and-running-rooms.md)).

## Pictures

They come from [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT),
[Noto Emoji](https://github.com/googlefonts/noto-emoji) (Apache 2.0) and [game-icons.net](https://game-icons.net) (CC BY
3.0, by Lorc, Delapouite and Skoll). Each one's author is in `packages/pictures/src/credits.ts`, and the licences in
`packages/pictures/licences/`.

Rock-paper-scissors-lizard-Spock was invented by Sam Kass and Karen Bryla.

## License

MIT for the code.
