# Mille Bornes game server

The server for a Mille Bornes game night on one local network.
Players open it on their phones;
the computer that runs it shows the host page with a QR code.
It speaks tRPC over HTTP,
with one Server-Sent Events subscription per player.

## Running

From the repository root:

```powershell
npm run build
npm start -w @repo/mille-bornes-game-server
```

`npm run build` builds the server and the web app it serves.

The server prints the URLs that phones on the network can open,
a QR code for the first one,
the data directory,
and the address of the host page.
Press Ctrl+C to stop it;
it waits for every save to finish before it exits.

## Environment variables

| Variable      | Default                              | Meaning                                                |
| ------------- | ------------------------------------ | ------------------------------------------------------ |
| `PORT`        | `3000`                               | The port to listen on (1 to 65535), on all interfaces. |
| `MB_DATA_DIR` | `apps/mille-bornes-game-server/data` | Where games and sessions are saved.                    |
| `MB_WEB_ROOT` | `apps/mille-bornes-web/dist`         | The built web app to serve.                            |

An empty variable counts as unset.
The default data directory belongs to the package,
so the server finds its games wherever it is started from;
a relative `MB_DATA_DIR` is taken from the current directory.
The web app is found the same way once it is built,
that is, once `apps/mille-bornes-web/dist/index.html` exists
(`npm run build` at the repository root builds both).
If `MB_WEB_ROOT` is unset and the web app has not been built,
`/` shows a short notice instead.

## The data directory

| Path                | What it holds                                                     |
| ------------------- | ----------------------------------------------------------------- |
| `games/<id>.json`   | One pending, running or finished game.                            |
| `failed/<id>.json`  | A game the server ended because it got stuck, kept for debugging. |
| `sessions.json`     | Every player's id, name and token.                                |
| `sessions.json.bad` | A `sessions.json` that could not be read, kept for debugging.     |

Each file is written to a `.tmp` file first and then renamed over the old one,
so a crash never leaves a half-written game.
At startup a leftover `.tmp` file is removed,
and a game file that cannot be read is skipped with a warning;
the other games still load.
A bad record in `sessions.json` is skipped the same way.
If the file as a whole cannot be read,
it is renamed to `sessions.json.bad` (replacing an older one)
and the server starts with no sessions.
A game's file is deleted when the game is cancelled or ended,
or when every human has left it after it is over.

## API

Everything is under `/trpc`.
Every mutation answers with a plain `Result`:
`{ succeeded: true, value }` or `{ succeeded: false, error }`,
where the error is a message to show the player.
tRPC errors are used only for a missing or bad credential (`UNAUTHORIZED`)
and malformed input (`BAD_REQUEST`).

| Procedure            | Kind         | Input                        | What it does                                   |
| -------------------- | ------------ | ---------------------------- | ---------------------------------------------- |
| `session.create`     | mutation     | `{ name }`, name may be null | Signs up; returns `{ playerId, token, name }`. |
| `session.rename`     | mutation     | `{ name }`                   | Changes the player's name.                     |
| `session.me`         | query        | none                         | Returns `{ playerId, name }`.                  |
| `lobby.createGame`   | mutation     | none                         | Opens a game with the caller as organizer.     |
| `lobby.join`         | mutation     | `{ gameId }`                 | Takes a seat in an open game.                  |
| `pending.leave`      | mutation     | none                         | Leaves the game being set up.                  |
| `pending.cancel`     | mutation     | none                         | The organizer cancels the game.                |
| `pending.addRobot`   | mutation     | none                         | The organizer adds a robot.                    |
| `pending.removeSeat` | mutation     | `{ seat }`                   | Removes a seat (the organizer, or oneself).    |
| `pending.swapSeats`  | mutation     | `{ a, b }`                   | The organizer swaps two seats.                 |
| `pending.setOptions` | mutation     | `{ options }`                | The organizer sets the length and draw rules.  |
| `pending.start`      | mutation     | none                         | The organizer deals the first race.            |
| `game.play`          | mutation     | a `PlayerCommand`            | Plays a move.                                  |
| `game.end`           | mutation     | none                         | The organizer ends the game for everyone.      |
| `game.leave`         | mutation     | none                         | Goes back to the lobby after the game.         |
| `watch`              | subscription | none                         | Streams the player's `Screen`.                 |

A new game starts with the Quick length and both draw options on.
Until the game starts,
`pending.setOptions` takes `{ length, drawOptions }`,
where `drawOptions` is `{ replenish, drawFromDiscard }`
(both booleans; `drawFromDiscard` needs `replenish`).

`watch` first sends the current screen
(the lobby, a waiting room, or the game),
then each later one.
Missed events are not replayed,
so a phone that reconnects lands on the current state.

In a game,
only the organizer's screen carries `connected`
(the robots and the humans with an open `watch`, in seat order)
and `robots`;
both are `null` for every other player,
so nobody can tell robots from humans by elimination.
A player's connection change is shown to the organizer only.

## The credential

`session.create` returns a `playerId` and a `token`.
Every later call sends them as the header
`Authorization: Bearer <playerId>.<token>`.
A browser's `EventSource` cannot set headers,
so the `watch` subscription sends the same string
as the tRPC connection parameter `authorization`.
The token never appears in a screen, a log line or an error message.

## The host page

`/host` lists the addresses with their QR codes
and every game with an End game button.
It answers only requests from the computer that runs the server:
the connection must come from a loopback address
and the `Host` header must be `localhost`, `127.0.0.1` or `[::1]`.
A phone on the network gets 403.

## Timings

The timings are the `defaultTimings` in `src/config.mts`.
Each one can be overridden with an environment variable,
mainly for tests:
the browser end-to-end tests of the web app use them to play whole games in seconds.
A value is a whole number of milliseconds,
at least 1 for the window, the offer and the pause
and at least 0 for the robot delays and the grace,
and at most 2,147,483,647 (the longest wait a Node timer can make);
the robot delay minimum must not be more than the maximum.
The server refuses to start with a bad value and says which variable is wrong.

| Variable                 | Default | What it is                                                  |
| ------------------------ | ------- | ----------------------------------------------------------- |
| `MB_HAZARD_WINDOW_MS`    | 8,000   | How long the target team has to play a Coup Fourre.         |
| `MB_EXTENSION_OFFER_MS`  | 30,000  | How long the decider has to call or decline Extension.      |
| `MB_RACE_OVER_PAUSE_MS`  | 20,000  | How long the scores show before the next race is dealt.     |
| `MB_ROBOT_DELAY_MIN_MS`  | 1,000   | The shortest wait before a robot plays or answers.          |
| `MB_ROBOT_DELAY_MAX_MS`  | 3,000   | The longest wait before a robot plays or answers.           |
| `MB_DISCONNECT_GRACE_MS` | 3,000   | How long after a dropped connection a player is shown gone. |

A robot answers a Coup Fourre window after its usual random wait,
so its speed does not reveal that it is a robot,
but always at least 1,000 ms before the window closes.
The window always runs its full length,
so its length reveals nothing about anyone's hand.
The one exception is a hazard whose matching safety is already on any team's drive pile:
no one can hold that card, so no window opens and the hazard lands at once.

Under the draw options a robot answers a draw step
after half the usual robot delay
(its plays keep the full delay).
A human's draw step has no time limit.
The reshuffle of the discard pile into the draw pile (`Replenish`) is immediate:
it waits for no delay and is not shown as a countdown.

## Tests

```powershell
npm test -w @repo/mille-bornes-game-server
```

`src/endToEnd.test.mts` runs whole games against a real server
on an ephemeral port,
using the scripted client in `src/scriptedPlayer.mts`.
