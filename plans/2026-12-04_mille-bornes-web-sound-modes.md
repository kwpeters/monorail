# Mille Bornes web: three sound modes (Muted, Subtle, Full)

Status: design, awaiting approval.

## Intent

Today the game has one sound setting: on (synthesized sounds) or muted.
Some sounds could get annoying after a while,
and a recorded, more "real" soundscape is wanted for players who like it.
Replace the mute switch with three modes:

- **Muted:** no sound.
- **Subtle:** the synthesized sounds the game plays today, unchanged.
- **Full:** recordings (Creative Commons 0, so free to bundle) for the events below,
  and today's synthesized sound for the few events that have no recording.

The player chose every sound of Full mode one at a time,
after listening to candidates on a sound page
(`plans/2026-12-04_cc0-sounds-mockup/index.html`, with notes in
`plans/2026-12-04_mille-bornes-cc0-sound-research.md`).

## Goals

- A three-way sound setting that is remembered between visits.
- Subtle behaves exactly as the game does today, test for test.
- Full plays the sounds in the table below, lined up with the animations as sounds are today.
- Every recording is CC0, with its author and source page listed in the repository.
- Existing players keep their choice: a saved "muted" stays muted, everyone else starts in Subtle.

## Non-goals

- No music, no per-sound volume controls, no new vibration patterns.
- No change to the rules, the server, the animations or when events happen.
- No change to Subtle's sounds, or to how the audio context is unlocked and kept alive.
- No new npm dependency: the clips are processed once with the `ffmpeg` command line and committed.

## Anti-goals

- Full mode must never be needed to play: a clip that fails to load or decode
  falls back to the named Subtle stand-in for that sound (see 3), and where Subtle has none,
  to silence, exactly as Subtle is silent there today.
  Never an error on screen.
- Subtle and Muted must not download any clip.
- Loading clips must not delay the first screen, or the first Subtle sound after a switch to Full.
- A sound must not announce something the player should not know:
  the hazard-window clock plays only for the hit team, every member the same,
  whatever they hold (as the window alert does today).
- A single loud clip must not startle: clips are level-matched (see "Preparing the files").

## Constraints from the existing code

- `AudioEngine` (`src/sound/audioEngine.mts`) has `play(name)`, `unlock()`, a boolean `muted`,
  `setMuted()`, and keeps the choice in `localStorage` under `milleBornes.muted`;
  it is built on small `*Like` interfaces so tests pass fakes.
- `soundsFor(event, view)` (`src/sound/soundPack.mts`) is pure and returns sound names;
  `useSound` plays them one per event slot, 120 ms apart, skips a skipped batch,
  and buzzes the phone unless muted.
- `soundPack` holds the synthesized recipes for the 13 `SoundName`s.
- `MuteButton` has an icon variant (the shell header, `App.tsx`) and a menu-item variant (`TableMenu`).
- `HazardLanded` carries the hazard `card`, so a sound can depend on which hazard it is.
- The web app is built by Vite into `dist`, which the game server serves from `/`.

## Approaches

1. **Web Audio buffers, loaded lazily in Full mode (chosen).**
   The engine decodes each clip once into an `AudioBuffer` and plays it through the same context,
   gain and "at most 8 sounds" limit as the synthesized sounds.
2. One `HTMLAudioElement` per clip.
   Rejected: more latency, awkward overlap, and the iOS audio-session workaround already assumes Web Audio.
3. One audio sprite file with all clips.
   Rejected: fewer requests, but trims, levels and fallbacks become harder to manage for 27 small clips.
4. Replace the synthesized sounds with recordings and drop Subtle.
   Rejected: the player wants Subtle exactly as it is.

## Design

### 1. The mode and its storage

- `soundModeSchema = z.enum(["muted", "subtle", "full"])` and `SoundMode`.
- The engine gets `mode: SoundMode` and `setMode(mode)`;
  `muted` stays as a getter (`mode === "muted"`) because `useSound` buzzes only when not muted.
  `setMuted` goes away (its callers move to `setMode`).
- The mode is stored under a new key, `milleBornes.soundMode`.
  When it is missing, the old key decides:
  `milleBornes.muted === "true"` gives `"muted"`, anything else `"subtle"`.
  A corrupt value or a storage that throws gives `"subtle"`.
  The old key is left alone.
- Switching to Muted cuts sounds already playing, as muting does now.
  Switching to Full starts loading the clips (only after the context is unlocked).

### 2. Which sounds play

`soundsFor(event, view, mode)` stays pure.
For `"subtle"` it returns exactly what it returns today (the existing tests stay as they are).
`"muted"` returns nothing.
For `"full"`, per event (the viewer's `me` is as today; "honk" is added after a play by the robot
Sir Honks-a-Lot, as today, with the new horn clip):

- `RaceDealt`: the deal, six card slides, 130 ms apart, each a random one of the eight (never the same twice in a row).
- `TurnStarted` (you) and `ExtensionOffered` (you): the "your turn" ding.
- `CardDrawn` and `DiscardTaken` (you): a card slide (random of eight).
- `DrawPileReplenished`: the shuffle.
- `DistancePlayed`: a card place (random of four), then the engine sound.
- `HazardPlayed`: a card place; for the hit team also the clock (see 4).
- `HazardLanded`: the hazard's own sound, by card: Stop and Speed Limit the tire screech,
  Accident the squeal-and-crash, Flat Tire the air hiss, Out of Gas the sputter;
  this also stops the clock.
  In a batch where the hazard played and landed at once (no window opened),
  the landing's sound is not skipped in Full (it is the only hazard sound), and there is no clock.
- `RemedyPlayed`: a card place, then the "ta-da"; for a Roll also today's synthesized boing.
- `SafetyPlayed`: a card place, then the safety sound.
- `CoupFourrePlayed`: a card place, then the Coup Fourre stinger (orchestra hit, then a ka-ching 500 ms later); this also stops the clock.
- `CardDiscarded`: a card place.
- `RaceEnded` (your team won): the fanfare, then the cheer starting 2.5 s into the fanfare.
- `GameEnded`: today's synthesized closing cadence.
  The engine puts `RaceEnded` and `GameEnded` in the same batch on the final race,
  so when the viewer's team won that race the cadence starts only after the fanfare and cheer have finished
  (about 7.5 s after the fanfare starts: the delay is worked out from the clip lengths, not typed in);
  for everyone else it plays at once, as the 120 ms slot of the batch gives it.
- Everything else stays silent, as today.

### 3. Playing recordings

- The engine's `SoundName` set grows by the names Full needs
  (for example `deal`, `cardSlide`, `cardPlace`, `shuffle`, `screech`, `accident`, `flatTire`,
  `outOfGas`, `windowClock`, `coupFourreFull`, `raceWonFull`); the builder names them.
- Each name maps, per mode, to a `Playback`:
  tones (today's recipes), a clip, a random one of several clips,
  or a short sequence of clips and tones, each with a delay.
  A sequence counts as one sound toward the limit of 8.
- `AudioContextLike` gains `decodeAudioData` and `createBufferSource` (and the minimal node types for them),
  so the engine stays testable with fakes.
- Each Full name has a `fallback`: the Subtle sound that plays when its clip is missing, failed or still loading.
  The stand-ins are:
  shuffle and card slide play today's `draw` tick;
  the deal plays nothing (as the silent `RaceDealt` does today);
  card place plays today's `discard` "bwip" for a discard and nothing for any other card;
  the engine sound plays `drive`;
  each hazard sound plays `hazard`;
  the clock plays `windowAlert`;
  the "ta-da", the safety sound and the Coup Fourre stinger play `remedy`, `safety` and `coupFourre`;
  the fanfare-and-cheer plays `raceWon`; the horn plays `honk`; the ding plays `yourTurn`.
  The fallback is per sound, not per event, so a missing card place never brings back a whole Subtle event.
- Clips are fetched and decoded on first need after unlock in Full mode,
  or ahead of time when the mode changes to Full; a failed fetch or decode is remembered
  (not retried every play) and means the fallback plays instead.
  Playing never throws.
- The first Full sound after a switch may find its clip still loading:
  it plays the fallback rather than waiting.

### 4. Stopping a sound (the clock)

- The engine gets `stop(name)`.
  `stopsFor(event, view, mode)` (pure) says which sounds an event ends:
  `HazardLanded` and `CoupFourrePlayed` end the clock.
  `useSound` calls it for each event of a batch, in order.
- The hazard window lasts 8 s by default (`hazardWindowMs` in the game server's config; the environment variable
  `MB_HAZARD_WINDOW_MS` can change it, and the end-to-end tests use under a second).
  The clock clip (4.0 s, one tick a second) loops until `HazardLanded` or `CoupFourrePlayed` ends it
  (so it lasts the whole window, whatever its length),
  and is also stopped on unmount, on a switch to Muted or Subtle, and after 15 s at most as a safety net.
  The sound code does not learn the window's length.
  The loop point must not click or skip a tick: the builder checks it and trims the clip if needed.
- Today's four-bleep window alert plays in Subtle only.

### 5. The clips

All are CC0 on the sound's own page (checked 2026-12-04); the research file has the source URLs.
The sound page folder has the preview files to start from.

- Shuffle: Shuffle.wav, BMacZero, Freesound 96130.
- Deal and draw: card-slide 1 to 8, Kenney (Casino Audio pack, converted from Ogg).
- Card played: card-place 1 to 4, Kenney (converted from Ogg).
- Car drives on: passing motorcycle (mouth imitation), hy96, Freesound 48180.
- Hazard (Stop, Speed Limit): Tire.ogg, egomassive, Freesound 536769.
- Accident: Car Accident with Squeal and Crash, HoBoTrails, Freesound 426021.
- Flat Tire: Air Hiss, Jofae, Freesound 367125.
- Out of Gas: Engine Sputtering, craigsmith, Freesound 481707; trimmed to 1.5 s with a short fade-out.
- Hazard window: Clock Ticking, BenjaminNelan, Freesound 321084; made loop-safe at 4.0 s.
- Horn: Honk Honk High Pitched Car Horn, FartMuffin, Freesound 721413.
- Your turn: Notification Sound 1, deadrobotmusic, Freesound 750607.
- Remedy: Tada Fanfare (G), plasterbrain, Freesound 397353.
- Safety: Magic Shield, Qvantor, Freesound 880762.
- Coup Fourre: Orch Hit, astro_denticle, Freesound 822414, then Purchase Ka-Ching, Qvantor, Freesound 878619.
- Race won: Game Success Fanfare Short, el_boss, Freesound 677858, then Cheer 1 short, jayfrosting, Freesound 333405.

That is 27 clips (the two Kenney sets are 8 and 4).

### 6. Preparing the files

- One format everywhere: mono MP3 (Ogg Vorbis does not decode in older Safari),
  from the preview or Ogg files, with the `ffmpeg` command line, once.
- Level-match: bring each clip to a common peak of about -3 dBFS,
  then apply a per-clip gain in the manifest so that no group is much louder than the rest.
  The player listens once and says "too loud" or "too quiet" for the rest; the builder adjusts.
- Commit the processed clips under `apps/mille-bornes-web/src/sound/clips/`
  with the exact `ffmpeg` command lines in `clips/README.md`, so they can be reproduced.
  Do not commit the sound page's `audio` folder.
- `CREDITS.md` (next to the clips) lists, per clip, the author, the title, the source page URL and "CC0 1.0".
  Credit is not required by CC0, but provenance is kept.

### 7. The control

- One `SoundModeControl` replaces `MuteButton`, with two variants as today.
- In the shell header (icon variant): one button that cycles Muted, Subtle, Full.
  Its name says the current mode and what a press does (for example "Sound: Subtle. Press for Full"),
  with an icon per mode (🔇, 🔉, 🔊).
- In the table menu: a group labelled "Sound" with three `menuitemradio` rows (Muted, Subtle, Full),
  the current one `aria-checked`, in the same menu keyboard model as now.
- A press also counts as the first gesture that unlocks audio, as the mute press does.

### 8. Tests

- Pure tests: `soundsFor` and `stopsFor` for every event in every mode
  (Subtle equal to today's results; the Full list above);
  the storage migration (missing key, old `muted` true or false, corrupt value, throwing storage).
- Engine tests with fakes: a clip plays through the buffer source; a sequence's delays;
  a failed fetch or decode falls back to Subtle and is not retried; `stop`; the limit of 8;
  nothing loads in Subtle or Muted; muting cuts a sequence in flight.
- Component tests for the control in both variants (names, `aria-checked`, keyboard, the unlock on press);
  the existing `MuteButton`, `TableMenu`, `App` and engine tests are updated to the new API.
- A test that every clip in the manifest exists on disk with a non-zero size
  and has a line in `CREDITS.md`.
- End-to-end: the menu test is updated (three radios, remembered between reloads);
  a new test switches to Full, plays a turn, and checks that every clip request returned 200
  and that nothing was requested in Subtle.

### 9. Docs

- The web README says what the three modes are and where the clips and credits are.

## Calls I made (not yet agreed)

- New players start in **Subtle**.
- The hazard's own sound plays when it **lands** (after the window, or at once when there is none),
  not when the card is played, so the clock ticks during the window and the screech follows if it is not countered.
- A card-place sound plays under every card play, including a hazard and a Coup Fourre.
- The cheer starts 2.5 s into the race-won fanfare; the six deal slides are 130 ms apart; the ka-ching follows the orchestra hit by 500 ms.
- A Roll in Full plays today's boing plus the remedy "ta-da" (you chose to keep the boing; a Roll is also a remedy).
- A sequence counts as one sound toward the limit of 8.
- A missing clip falls back per sound to a named Subtle stand-in (see 3); where Subtle has none (the deal, a card place that is not a discard) it is silent.
- The clock runs until the hazard lands or is blocked, with a safety cap of 15 s, because the sound code does not know the window's length.
- Final race: you chose the winners' fanfare and cheer first, then the cadence once they finish; the cadence's delay comes from the clip lengths.
- The old `milleBornes.muted` key is read once for migration and then left alone.
- Clips are mono MP3s, committed in the app's source tree, not downloaded at run time.

## Left to the builder

- The names of the new `SoundName`s and the shape of `Playback`.
- Whether the clips are imported by Vite (fingerprinted URLs) or served from `public/`;
  it must work on the dev server and when the game server serves `dist` from `/`.
- The exact levels (a first pass, then the player's ears), and the clock clip's loop point.
- Where the preload is triggered (on unlock in Full, on a switch to Full, or both).
- Updating every test and the end-to-end menu test that reads "Mute sounds".
