# ADR-0005: Saving and running rooms

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Every merge deploys, and a deploy must not end a game. Rooms live in memory, because everyone in one must see the same
order of things, so two processes must never both think a room is theirs.

## Decision

### 1. What is saved

Four tables: `devices`, `guests`, `rooms` and `writers`. A room is one row: its code, whether it's listed, when it was
last used, and the whole room as JSON, with the match, its clock, its generator, the recent ids of moves, and the game's
`id` and `version`.

A room is written after every change, without making anyone wait: while one write is on its way, changes pile up into
the next. If the process dies without warning, at most the last instants are lost, and everyone sees the board as it was
just before. If Postgres is away, matches go on and the writes are retried; new rooms are refused until it's back.

### 2. One writer, and the database makes sure

There's one replica, and a deployment stops the old one before it starts the new one (`strategy: Recreate`). That covers
rollouts, not a pod deleted by hand or a node that comes back, so:

- On start, the API takes an advisory lock in Postgres and waits for it before it's ready. It says every 5 seconds that
  it's still there, and after 15 without a word Postgres lets the lock go: a machine that vanishes keeps it no longer.
- It then adds its row to `writers`, whose number is the new `epoch`. Every write of a room carries the epoch, and one
  with an old epoch changes nothing and makes that process exit.

### 3. A deploy

1. SIGTERM: the API stops being ready, stops every match's clock, saves every room, closes the sockets with "restarting"
   (code 1012), frees the lock and exits. A second or so.
2. The new one takes the lock, and loads each room when the first of its people knocks.
3. Browsers have been retrying meanwhile. Each match waits for the player whose turn it is, 10 seconds at most, and then
   its clock runs from where it stopped.

People see "Reconnecting…" over the board. The aim is under 15 seconds, measured in the first release: with the images
on a laptop, from telling the old one to stop until a card can be turned takes under 2. A change only to the web app
doesn't restart the API, so it's not even noticed.

After a crash nobody stopped the clocks. The API writes the time to its row every 5 seconds, and the clocks resume from
the last one: the time without a server counts for nobody.

### 4. A match saved by older rules

- **Same `version`:** it goes on.
- **Older, and the game can `upgrade` it:** it's upgraded, checked against the state's schema, and goes on.
- **Anything else** (no upgrade, it doesn't fit the schema, or it's newer, after a rollback): the match ends without a
  winner. The room, its people and its settings are still there, with a message: "Mnemo changed while you were playing.
  Deal again?" Settings that are no longer valid go back to the classic.

Matches last minutes, so an upgrade is written only when it's easy.

### 5. Tidying up

- A room nobody is connected to leaves memory after 10 minutes, and the database after 48 hours.
- Devices and their guests go 90 days after the last visit.
- A deployment's backups keep all of it for longer. The privacy page says about three months.
- The API does it every hour. There's one, so it needs no job of its own.

### 6. Roles

`playtypus_owner` runs the migrations and owns everything. `playtypus_app` can read and write the rows of those four
tables and nothing else; the API refuses to start as the owner. There's no row-level security: rooms have no tenant, and
who may see what is decided by the room's rules, which Postgres can't know.

### 7. What growing would take

One process holds the 500 rooms it allows, with room to spare. On a laptop, with 500 rooms of four making a move every
two seconds each, 95 of every 100 moves reached all four within 2 ms, with a fifth of a core and 250 MB (`pnpm load`).
Beyond that:

1. The epoch moves from the server to each room: a lease on its row, renewed while it's held.
2. The gateway must send everyone in a room to the same process: by a hash of the code, which would go in the socket's
   path, or by asking first (`GET /api/rooms/:code` answers with where to connect).
3. The limits and the lobby move to Postgres, or to something faster.

Nothing in the rules, the protocol or the games would change. Not built.

## Options considered

- **Redis for the rooms:** another service to run, for something Postgres does well at this size.
- **A rolling update with a handover between the two:** saves some seconds and needs exactly the overlap to avoid.
- **Saving only on SIGTERM:** a crash would end every match.
- **Waiting for the save before telling anyone:** adds a round trip to every tap, to protect the last instants before a
  crash.

## Consequences

- During a deploy of the API nobody can play for some seconds. Batching merges is the cure if it ever annoys.
- One bad room can't stop the others from loading, but one bad process stops them all.
- The end-to-end tests restart the API in the middle of a turn.
