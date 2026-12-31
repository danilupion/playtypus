# ADR-0003: Rooms, devices and seats

- **Status:** Accepted
- **Date:** 2026-12-29

## Context

In the first version the player was the socket: a reload made a new one, and if the player whose turn it was left, the
game was stuck. Now a room can hold people on their own phones, several on one, a TV and people watching, all at once.

## Decision

### 1. Three things, not one

|                | What it is                                                                                                                | How long it lasts                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **Connection** | An open WebSocket                                                                                                         | Seconds to hours. A device has none, one or several |
| **Device**     | A browser. A random 256-bit token in a cookie (`__Host-`, HttpOnly, Secure, SameSite=Lax); the database keeps its SHA-256 | 90 days since the last visit                        |
| **Seat**       | A guest's place in a room, held by a device                                                                               | The room's life                                     |

A **guest** is a nickname and an avatar with a permanent id, and belongs to a device, which can have several: that's how
"Leo" and "Mia" share a phone and are remembered on it. An account, one day, would be a column on the guest.

What a device sees follows from the seats it holds: one is remote play, several are pass and play, none is watching. The
TV is a device without seats that says it's a TV, so that the others can become controllers.

The others never see a guest's id: changing a name or an avatar names the seat, and the server knows whose it is.

### 2. The room is pure code too

`packages/room` is a function from a room, something that happened and the time, to a room and what to do about it.
"Phone locked for a minute" is a unit test, not a wait. The API adds sockets, real clocks and storage.

A room is in its lobby, playing, or showing results. Players, seats, settings and the running score of the evening
survive from one match to the next. Whoever arrives during a match watches, and is offered a seat for the next.

### 3. When someone goes

A device is **away** when it has had no connection for 5 seconds, so a reload doesn't show.

|                                  | What happens                                                                             |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| **Their turn, with a clock**     | It runs out as it would for anyone, and the turn passes                                  |
| **Their turn, without one**      | Skipped after 45 seconds away, with a countdown everyone sees. The host can skip sooner  |
| **Two turns missed in a row**    | Their turns are skipped at once until they return. They return by opening the page       |
| **Present, but not playing**     | With no clock nobody is forced. After 45 seconds the host can nudge or skip them         |
| **Secret or simultaneous moves** | The game decides, in `skip`: in Knockout, not throwing loses the throw                   |
| **Everyone at once** (real time) | Nobody is waited for: the others play on, and whoever returns finds the board as it is   |
| **They leave, or are removed**   | The seat closes for this match; the game plays on, or ends if too few are left           |
| **They never come back**         | The seat keeps its score until the match ends, and is free in the lobby after 10 minutes |
| **Another phone** (no battery)   | They join again with the code and ask for the seat; the host gives it to them            |
| **Everyone is away**             | The match pauses, its clock included, and goes on when the first one is back             |
| **The server restarted**         | Whoever has to play, or everyone in real time, has 10 seconds to return; then it goes on |

A shared phone is one device: if it goes, all its players are away.

### 4. The host

Whoever opened the room. Away for a minute, and the player who has been there longest stands in with the same powers;
the role goes back when the host returns, because a locked phone isn't a resignation. A stand-in can't remove the host.
If the host leaves on purpose, or is away for half an hour, it stays with the stand-in.

### 5. Two tabs

Both are connections of the same device: both see the same and can play. A move names its seat and is checked against
the seats the device holds, and the room handles one message at a time, so two tabs can't do more than one could.

### 6. The TV

It has no keyboard, so it shows a code of its own and a QR at `/tv`. The host scans it, and the server tells the TV
which room to join. A room with a TV tells its phones so, and they draw the controller. That's in the protocol from the
start and gets its screens in its own milestone.

## Options considered

- **A nickname and a password for each room:** survives a lost phone, and is a sign-up by another name.
- **A token in the page's storage** instead of a cookie: readable by any script, and Safari may drop it after a week.
- **Pausing for whoever left:** kind to them and unfair to the rest; a locked phone would hold everyone.
- **A computer player for whoever is away:** a memory game with a perfect memory in it isn't one.

## Consequences

- A link opened inside a messaging app's own browser and later in the real one is two devices. The page offers to
  continue in the browser, and the host can hand the seat over.
- Clearing cookies makes a new guest.
- The times above are constants in one place, to tune after playing.
