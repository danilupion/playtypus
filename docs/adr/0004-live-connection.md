# ADR-0004: The live connection

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

Phones lock, networks change, servers restart, and strangers will try things. The client must end up with the right
state every time, and a move must count once however often it's sent.

## Decision

### 1. One socket, small messages

A plain WebSocket at `/api/live`, with JSON. The server checks with zod everything it's told; the browser checks only
that it speaks the same version. `packages/protocol` has every message:

| From the browser |                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------ |
| `join`           | The first message: the room's code, the protocol's version, and whether it's a TV                      |
| `do`             | An intention, with an `id` of its own: sit, a move for a seat, a setting, start, react, remove, leave… |
| `ping`           | Is anyone there?                                                                                       |

| From the server |                                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| `room`          | `epoch`, `seq`, the whole room and match as this device may see them, and the events since the last one |
| `done`          | The answer to a `do`: accepted, or refused with a reason                                                |
| `pong`, `bye`   | `bye` says why: removed, left, locked, full, no such room, restarting, too much, reload the page        |

### 2. Every update is the whole view

The usual design is a full view first and numbered changes after. This keeps the numbers and drops the changes: each
`room` message is numbered and complete. A 60-card board is about 2 KB, so patches would save little and add a second
way to be wrong and a second place to leak. The number says whether the events can be animated: with a gap, or a new
`epoch` (the server restarted), the client shows the new state as it is.

- **A drawing is the heaviest view there is,** up to some 30 KB, and it changes several times a second. The more there is
  in it, the less often whoever draws says more: about 50 KB a second for each phone at most, and half that as a rule.

### 3. Coming back

- **The server notices** by pinging every 20 seconds and closing after two without an answer.
- **The browser notices** by hearing nothing for 25 seconds (the server speaks at least every 15), and at once when the
  page becomes visible, comes back from the cache or the network changes: it sends `ping` and reconnects if there's no
  `pong` in 1.5 seconds.
- **A new version of the page:** the server says `reload` to a page that speaks an older protocol, and the page offers to
  do it. In a release the server is replaced some seconds before the pages, so what comes may be the old page again: once
  asked, it goes on by itself every 3 seconds, for about a minute.
- **It retries** at once, then after 0.5, 1, 2, 4 and 8 seconds, each with some randomness, and never gives up while the
  page is visible. After a second it says "Reconnecting"; the board stays on screen.
- **Moves are safe to resend.** The client keeps each `do` until its `done` arrives and sends it again on reconnecting.
  The room remembers the last 64 ids of each device, saved with the room, and repeats the answer instead of the move.
- A screen wake lock keeps the phone and the TV awake while a match is on, where the browser has one.

### 4. Time

The server sends the match's clock and the deadline in it; the browser counts from when the message arrived. Nobody's
own clock matters. A turn's deadline has 300 ms of grace on the server, which is never shown.

### 5. Limits

| What         | Limit                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------- |
| Origin       | Exactly the app's own, or 403 before the upgrade                                            |
| Message      | 4 KB; anything larger, or not in the schema, closes the socket                              |
| Messages     | 10 a second for each connection, in bursts of 20. Reactions, one a second                   |
| Slow readers | Over 256 KB waiting to be sent, the socket is closed; the client comes back to a fresh view |
| Connections  | 5 a device, 40 an address, 50 a room, 2,500 on the server                                   |
| Silence      | 10 seconds to say which room, or the socket is closed                                       |
| Rooms        | 3 open for each device, 10 an hour for each address, 500 on the server                      |
| Wrong codes  | 10 in ten minutes for each address. Whoever is already in a room isn't kept out of it       |
| A room       | 16 seats                                                                                    |

Codes are drawn from the system's generator: 28 letters and digits, six of them. With 500 rooms open, a guess finds one
once in about 960,000. Compression is off: it costs memory for each connection, and the messages are small.

The code travels in `join`, never in the socket's address, which ends up in logs. The API keeps
addresses in memory only; what a gateway writes down of each request is the deployment's, and the privacy page says so.

### 6. The rest is HTTP

Creating a room, the guest's nickname and avatar, and the public lobby, which the browser asks for every 5 seconds while
it's on screen.

### 7. The gateway

`/api/live` needs a route of its own without a request timeout: gateways commonly cut requests at 15 seconds, and a
WebSocket is one long request. What the server says every 15 seconds keeps idle timeouts away.

## Options considered

- **Socket.IO:** see [ADR-0001](0001-stack.md).
- **Patches** (JSON Patch, or the events as the update): smaller messages, and a client that can drift.
- **Refusing a move made on an old view:** in real time everyone's view is always a little old. The game decides whether
  a move still makes sense.

## Consequences

- What a player can learn is one function's result, tested in one place.
- An old tab after a deploy: if the protocol's version no longer fits, the server says to reload, and nothing is lost.
- If a view ever reaches tens of kilobytes, patches can be added under the same numbers.
