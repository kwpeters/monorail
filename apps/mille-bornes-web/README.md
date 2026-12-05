# Mille Bornes web app

The phone client for a Mille Bornes game night.
Each player opens it in a phone's browser;
the game server (`apps/mille-bornes-game-server`) serves it
and referees every game.
It is a React app built with Vite.

## Running a game night

From the repository root:

```powershell
npm run build
npm start -w @repo/mille-bornes-game-server
```

`npm run build` builds the web app together with the server,
and the server serves the built app from `apps/mille-bornes-web/dist`
without any setting.
The server prints the addresses that phones on the same network can open.
On the computer that runs it,
open `http://localhost:3000/host`:
it shows each address with a QR code for the players to scan,
and every game with an End game button.

The organizer chooses the game's length and its **Draw rules** in the waiting room,
until the game starts
(both draw rules are on for a new game):

- **Discard pile replenishes draw pile:**
  when the draw pile runs out,
  the discards (all but the top one) are shuffled into a new draw pile,
  at most twice a race.
  After the second reshuffle,
  the race ends at the next draw point once the draw pile is empty,
  and the team farthest ahead wins it.
- **Allow draw from discard pile:**
  a turn may start with the top discard instead of the draw pile.
  It needs the replenishing, so it is on only with it.
- With both off the game is classic: no reshuffle, and a turn starts with a draw.
  The lobby marks such a game **Classic**.

At the table a player taps a card, then where it goes:
the lane it lands on (the player's own for most cards,
an opponent's for an attack; the whole lane is the target)
or the discard pile (the whole pile is the target, too).
When a game allows drawing from the discard pile,
the turn starts with a tap on a pile
(the draw step):
the draw pile, or the discard pile to take its top card
(an empty discard pile is dimmed).
A robot takes the top discard only when its team can use it at once,
and does not discard what the next player's team could use.
The table has no header:
the **Menu** button at the right of the message box on top
opens the sound mode (Muted, Subtle or Full)
and, for the organizer, End game.
A long press on a card explains it,
and so does the ❓ button (named **What's this?**),
which is there once a card is picked up
but shows only when a keyboard focuses it.

## Sound

The sound has three modes, remembered between visits.
The player picks one with the **Sound** button in the header of the other screens,
which cycles through them,
or with the **Muted**, **Subtle** and **Full** rows of the table's **Menu**.

- **Muted:** no sound.
- **Subtle:** short synthesized sounds, made with Web Audio.
  It is the default.
- **Full:** recorded clips for most events;
  an event with no clip keeps its synthesized sound,
  and so does one whose clip fails to load.

The clips are in `src/sound/clips/` (one mono MP3 each).
They are all CC0 (public domain),
and `src/sound/clips/CREDITS.md` names the author and source page of each.
Vite bundles them,
and the app fetches them only in Full mode,
after the first tap has unlocked the audio.
In Subtle and Muted nothing is downloaded.

## Development

Start the game server in one terminal
(build it first with `npm run build` at the repository root):

```powershell
npm start -w @repo/mille-bornes-game-server
```

and the Vite dev server in another:

```powershell
npm run dev -w @repo/mille-bornes-web
```

The dev server reloads the app as you edit it
and passes `/trpc` on to the game server at `http://localhost:3000`.
To try the app on a phone on the same network,
start the dev server from this directory with `npm run dev -- --host`
and open the network address it prints.

While the game server is down,
the dev server prints `http proxy error:` with the address it could not reach.
For the game's event stream that address carries the player's credential
(a browser's event stream cannot send it in a header),
so the token shows in the dev terminal.
Only `npm run dev` does this;
the game server never logs an address.

## Tests

```powershell
npm test -w @repo/mille-bornes-web
```

runs the unit and component tests (Vitest and jsdom).

```powershell
npm run e2e -w @repo/mille-bornes-web
```

runs the end-to-end tests in `e2e/` with Playwright:
several phone-sized Chromium pages play against the real game server.
It first builds the web app, the server and what they use,
then starts a server of its own for each test,
on a free port with a temporary data directory
and timings short enough that a whole game takes seconds
(see the `MB_*_MS` variables in the server's README).
It is not part of `npm run all`.
It needs Playwright's Chromium, installed once with:

```powershell
npx playwright install chromium
```

If the download fails with `unable to get local issuer certificate`
(a network that inspects TLS with its own certificate),
let Node use the system's certificates:

```powershell
$env:NODE_OPTIONS = "--use-system-ca"; npx playwright install chromium
```

A failed test leaves a trace, the server's log and its data
in its folder under `test-results/`;
`npx playwright show-trace <trace.zip>` replays the trace.

## Customizing

- **Card faces:** `cardFace()` in `src/text/cardFace.mts` is the one place
  that maps a card to its emoji, label and help sentence.
  Replace it to draw cards another way.
- **Sounds:** `soundPack` in `src/sound/soundPack.mts` maps each named sound
  to a small Web Audio recipe (the Subtle sounds).
  `src/sound/fullPack.mts` maps the sounds of Full mode to recorded clips,
  with their fallbacks.
  `src/sound/clips.mts` lists the clips (names, files and gains).
  Change a recipe or a sound's entry in those files,
  or add a clip to `src/sound/clips/` and list it in `clips.mts`
  (and in `CREDITS.md`).

## Known gaps

- Phones are not kept awake during a game (deferred by the owner).
  A phone that locks reconnects when it wakes
  and shows the game as it is then.
- On an iPhone, the ring/silent switch normally silences web audio.
  The app asks iOS for a playback audio session,
  so sounds play even in silent mode on newer iPhones
  (iOS 16.4 and later, as far as we know).
  Older iOS plays a silent clip in a loop to get the same session.
  Either way, the first tap can interrupt the player's own music or podcast app,
  even while the game is muted.
  If a very old iOS still stays silent,
  flip the switch to ring and raise the media volume.
- Dimmed cards are marked `aria-disabled`,
  but they can still be tapped:
  the tap explains why the card cannot be played
  and, on the player's own turn, picks it up to discard it.
  A screen reader therefore announces them as unavailable.
- On a screen shorter than the table (a 320 x 568 phone, say),
  the hand stays at the bottom while the rest scrolls under it.
  Picking up a card scrolls its Discard and lane buttons out from under the hand,
  but the lane comes first:
  the scroll stops before the topmost lane leaves the top of the screen
  (and scrolls back up to it if an earlier scroll left it there),
  so on the shortest screens Discard may stay under the hand
  until the player scrolls to it.
