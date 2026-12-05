# Mille Bornes web: three sound modes, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Muted / Subtle / Full sound setting, where Subtle is today's synthesized sounds and Full plays the player's chosen CC0 recordings.

**Architecture:** The engine gets a stored `SoundMode`.
`soundsFor` and a new `stopsFor` take the mode and name the sounds; a table maps each name to a `Playback` (tones, a clip, or a sequence) with a per-name Subtle fallback.
The engine decodes clips lazily with Web Audio and plays them through the same limit-of-8 machinery.
`useSound` passes the mode, calls the stops, and handles the Full-only timing rules; a new control replaces the mute button.

**Tech Stack:** TypeScript, React 18, Zod, Web Audio, Vitest (`npm run test -w @repo/mille-bornes-web`), Playwright (`npm run e2e -w @repo/mille-bornes-web`, which builds first), the `ffmpeg` command line (installed) to prepare the clips once.

**Spec:** `plans/2026-12-04_mille-bornes-web-sound-modes.md` (listening page: `plans/2026-12-04_cc0-sounds-mockup/index.html`; source URLs: `plans/2026-12-04_mille-bornes-cc0-sound-research.md`)

## Global Constraints

- Follow `AGENTS.md`:
  two blank lines after imports and between test blocks and class members,
  a blank line after the opening and before the closing of a `describe()`,
  JSDoc with `@param` and `@returns` on exported functions, comments wrapped at 80 columns,
  Zod enums, `Option` helpers where the surrounding code uses them, test files `baseName.test.mts` / `.test.tsx`.
- **Subtle is today's behavior exactly:** every existing `soundsFor`, `useSound` and engine test that does not mention the mute API stays as it is and passes.
- Nothing in the engine or the hook ever throws: sound is an enhancement.
- The audio engine keeps its `*Like` interfaces so tests use fakes; the limit of 8 simultaneous sounds stays, and a sequence counts as one sound.
- Vibration is unchanged: it buzzes unless the mode is Muted.
- No new npm dependency. Clips are mono MP3, committed under `apps/mille-bornes-web/src/sound/clips/`; `CREDITS.md` lists author, title, source URL and "CC0 1.0" for each.
- Subtle and Muted must not download any clip; Full downloads only after the audio context is unlocked.
- The hazard-window clock plays only for the hit team and stops when the hazard lands or is blocked.
- Hazard window default is 8 s (`hazardWindowMs`); the sound code never learns its length; looping sounds stop themselves after 15 s.

## Review Focus

- **A clip that fails to load or decode** (404, corrupt file): the sound's Subtle stand-in plays, the failure is remembered, nothing is thrown, no unhandled promise rejection.
  Pinned in Task 4.
- **Switching modes mid-game:** a running clock stops on a switch to Subtle or Muted; the choice survives a reload; an old saved "muted" stays muted.
  Pinned in Tasks 1 and 4.
- **A hazard blocked by a Coup Fourre:** the clock stops and no hazard sound plays.
  Pinned in Task 5.
- **The final race:** winners hear the fanfare and cheer, then the cadence after they finish; everyone else hears the cadence at once; a skipped batch and a reconnect snapshot play nothing in Full either.
  Pinned in Task 5.
- **Autoplay unlock:** no clip is requested before the first gesture, and none in Subtle or Muted.
  Pinned in Tasks 4 and 7.

---

### Task 1: The mode, its storage and the engine's mode API

**Files:**
- Create: `apps/mille-bornes-web/src/sound/soundMode.mts`, `soundMode.test.mts`
- Modify: `apps/mille-bornes-web/src/sound/audioEngine.mts`, `audioEngine.test.mts`
- Modify: `apps/mille-bornes-web/src/testing/fakeAudio.mts`
- Modify (temporary shim, replaced in Task 6): `apps/mille-bornes-web/src/sound/MuteButton.tsx`, `MuteButton.test.tsx`, `apps/mille-bornes-web/src/table/TableMenu.test.tsx`, `apps/mille-bornes-web/src/sound/SoundProvider.test.tsx`

**Interfaces:**
- Produces in `soundMode.mts`:
  `soundModeSchema = z.enum(["muted", "subtle", "full"])`, `type SoundMode`,
  `soundModeStorageKey = "milleBornes.soundMode"`, `legacyMuteStorageKey = "milleBornes.muted"`,
  `readSoundMode(storage: { getItem(key: string): string | null }): SoundMode`:
  the new key if it parses; else `"muted"` when the legacy key is `"true"`; else `"subtle"`; a throwing storage gives `"subtle"`.
- Produces on `AudioEngine`: `readonly mode: SoundMode`, `setMode(mode: SoundMode): void` (persists `mode` as the string under the new key, cuts running sounds when the new mode is `"muted"`, never throws);
  `muted` stays as a getter (`mode === "muted"`); `setMuted` and `muteStorageKey` are removed.
- Produces on `FakeEngine` (`fakeAudio.mts`): `createFakeEngine(mode: SoundMode = "subtle")`, with `mode`, `setMode` and the `muted` getter.

- [ ] **Step 1: Write the failing tests.**
  `soundMode.test.mts` for `readSoundMode`: nothing stored gives `"subtle"`; each of `"muted"`, `"subtle"`, `"full"` stored under the new key comes back; legacy `"true"` alone gives `"muted"`; legacy `"false"` or corrupt gives `"subtle"`; a corrupt new value gives `"subtle"` even with legacy `"true"` absent; the new key wins over the legacy key; a storage whose `getItem` throws gives `"subtle"`.
  In `audioEngine.test.mts` replace the `setMuted` and `muteStorageKey` tests with:
  `"starts in the stored mode"`, `"setMode stores the mode under soundModeStorageKey"`,
  `"switching to muted cuts running sounds and play is a no-op"`, `"switching from muted to subtle plays again"`,
  `"a storage that throws still lets setMode change the mode for this visit"`, `"muted is true only in the muted mode"`.
  Adapt `MuteButton.test.tsx`, `TableMenu.test.tsx` and `SoundProvider.test.tsx` to the new API and key (`storage.items.get(soundModeStorageKey)` is `"muted"` or `"subtle"`).

- [ ] **Step 2: Run them and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- soundMode audioEngine MuteButton TableMenu SoundProvider`
  Expected: FAIL (module and API missing).

- [ ] **Step 3: Implement** `soundMode.mts` and the engine changes to the signatures above.
  `MuteButton` (shim): a press calls `engine.setMode(engine.muted ? "subtle" : "muted")`; its words and icons stay as they are.
  Update `createFakeEngine`.

- [ ] **Step 4: Run the whole web test suite, lint and type-check.**
  Run: `npm run test -w @repo/mille-bornes-web && npm run lint -w @repo/mille-bornes-web && npm run type-check -w @repo/mille-bornes-web`
  Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web/src
git commit -m "feat(web): a stored sound mode (muted, subtle, full) on the audio engine"
```

---

### Task 2: Which sounds play in each mode

**Files:**
- Modify: `apps/mille-bornes-web/src/sound/soundPack.mts`
- Modify: `apps/mille-bornes-web/src/sound/soundPack.test.mts`

**Interfaces:**
- Consumes: `SoundMode` (Task 1); `Card` hazard names from `@repo/mille-bornes-core/card` (`Card.stop`, `Card.speedLimit`, `Card.accident`, `Card.flatTire`, `Card.outOfGas`).
- Produces:
  `fullSoundNameSchema = z.enum(["deal", "cardSlide", "cardPlace", "discardPlace", "shuffle", "screech", "accident", "flatTire", "outOfGas", "windowClock"])` and `type FullSoundName`;
  `type PlayableSoundName = SoundName | FullSoundName` (the existing `SoundName` and `soundPack` are unchanged);
  `soundsFor(event: GameEvent, view: PlayerView, mode: SoundMode = "subtle"): ReadonlyArray<PlayableSoundName>`;
  `stopsFor(event: GameEvent, view: PlayerView, mode: SoundMode = "subtle"): ReadonlyArray<PlayableSoundName>`.

Full-mode results of `soundsFor` (the viewer's `me` and the robot Sir Honks-a-Lot's `honk` appended last, exactly as `withHonk` does today):
- `RaceDealt`: `["deal"]`. `ExtensionCalled`, `ExtensionDeclined`: `[]`.
- `TurnStarted` and `ExtensionOffered` for the viewer: `["yourTurn"]`; otherwise `[]`.
- `CardDrawn` and `DiscardTaken` by the viewer: `["cardSlide"]`; otherwise `[]`.
- `DrawPileReplenished`: `["shuffle"]`.
- `DistancePlayed`: `["cardPlace", "drive"]` (+ honk).
- `HazardPlayed`: `["cardPlace"]`, plus `"windowClock"` when `targetTeam` is the viewer's team (+ honk).
- `HazardLanded`: one sound by `card`: `stop` and `speedLimit` give `"screech"`, `accident` gives `"accident"`, `flatTire` gives `"flatTire"`, `outOfGas` gives `"outOfGas"`.
- `RemedyPlayed`: `["cardPlace", "remedy"]`, plus `"roll"` for a Roll (+ honk).
- `SafetyPlayed`: `["cardPlace", "safety"]` (+ honk). `CoupFourrePlayed`: `["cardPlace", "coupFourre"]` (+ honk).
- `CardDiscarded`: `["discardPlace"]` (+ honk).
- `RaceEnded`: `["raceWon"]` when the viewer's team won, else `[]`. `GameEnded`: `["gameOver"]`.
`"muted"` returns `[]` for every event.
`"subtle"` returns exactly what the function returns today.
`stopsFor`: `["windowClock"]` for `HazardLanded` and `CoupFourrePlayed` in Full; `[]` for everything else and in the other modes.

- [ ] **Step 1: Write the failing tests** in `soundPack.test.mts`, reusing its existing fixtures:
  - `describe("soundsFor in muted")`: a table over every event type in the existing tests gives `[]`.
  - `describe("soundsFor in full")`: one test per bullet above, with the exact arrays;
    `"a hazard played on the viewer's team adds the clock for every member of it, whatever they hold"` (two views of one team differing in hand give equal results);
    `"a hazard on another team adds no clock"`;
    `"the robot Sir Honks-a-Lot adds honk last"`;
    `"the winners of a race hear raceWon and the others nothing"`.
  - `"soundsFor with no mode is subtle"` and a guard that every existing expectation still holds (the existing tests, untouched).
  - `describe("stopsFor")`: Full gives `["windowClock"]` for `HazardLanded` and `CoupFourrePlayed`, `[]` for `HazardPlayed`, `TurnStarted` and the like; Subtle and Muted always `[]`.

- [ ] **Step 2: Run them and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- soundPack`
  Expected: FAIL (no mode parameter, no `stopsFor`).

- [ ] **Step 3: Implement** the signatures above in `soundPack.mts`.
  Keep today's `switch` as the Subtle path unchanged; add the Full path beside it.
  Add JSDoc to both exports (the mode, the viewer, the lists).

- [ ] **Step 4: Run the whole suite, lint and type-check.**
  Run: `npm run test -w @repo/mille-bornes-web && npm run lint -w @repo/mille-bornes-web && npm run type-check -w @repo/mille-bornes-web`
  Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web/src
git commit -m "feat(web): choose the sounds of an event by sound mode"
```

---

### Task 3: The clips, their manifest and credits

**Files:**
- Create: `apps/mille-bornes-web/src/sound/clips/*.mp3` (27 files), `clips/README.md`, `clips/CREDITS.md`
- Create: `apps/mille-bornes-web/src/sound/clips.mts`, `clips.test.mts`

**Interfaces:**
- Produces in `clips.mts`:
  `clipNames` (a `const` tuple) and `type ClipName` with exactly these 27 names:
  `shuffle`, `slide1` to `slide8`, `place1` to `place4`, `engine`, `screech`, `accident`, `hiss`, `sputter`, `clock`, `horn`, `ding`, `tada`, `shield`, `orchestraHit`, `kaChing`, `fanfare`, `cheer`;
  `interface ClipInfo { readonly file: string; readonly gain: number }`;
  `clipManifest: Readonly<Record<ClipName, ClipInfo>>` with `file` equal to `<name>.mp3` and the first-pass gains below;
  `clipUrl(name: ClipName): string` (a URL Vite bundles: `new URL(`./clips/${file}`, import.meta.url).href`).
- First-pass gains: `1` for every clip except `cheer` 0.7, `fanfare` 0.8, `screech` 0.8, `accident` 0.8, `horn` 0.8 (the player will say "too loud" or "too quiet" later and these are then adjusted).

Source files (all under `plans/2026-12-04_cc0-sounds-mockup/audio/`; the author and source page of each is in the research file):
- `shuffle` from `shuffle/bmaczero-96130-shuffle.mp3`; `slide1`-`slide8` from `deal/kenney-card-slide-N.ogg`; `place1`-`place4` from `flip/kenney-card-place-N.ogg`.
- `engine` from `engine2/hy96-48180-passing-motorcycle-mouth.mp3`; `screech` from `screech/egomassive-536769-tire.mp3`; `accident` from `screech/hobotrails-426021-squeal-and-crash.mp3`; `hiss` from `bonus-hiss/jofae-367125-air-hiss.mp3`; `sputter` from `bonus-sputter/craigsmith-481707-engine-sputtering.mp3`.
- `clock` from `clock/benjaminnelan-321084-clock-ticking.mp3`; `horn` from `horn/fartmuffin-721413-honk-honk-high.mp3`; `ding` from `ding/deadrobotmusic-750607-notification-1.mp3`; `tada` from `tada/plasterbrain-397353-tada-fanfare-g.mp3`; `shield` from `invincible/qvantor-880762-magic-shield.mp3`.
- `orchestraHit` from `coupfourre/astro_denticle-822414-orchestra-stab.mp3`; `kaChing` from `coupfourre/qvantor-878619-purchase-ka-ching.mp3`; `fanfare` from `bonus-win/el_boss-677858-success-fanfare-short.mp3`; `cheer` from `bonus-cheer/jayfrosting-333405-cheer-1-short.mp3`.

- [ ] **Step 1: Write the failing test** `clips.test.mts`:
  `"has exactly the 27 clips named in clipNames"`;
  `"has a file with a size above zero for every clip"` (read with `node:fs` from `./clips/<file>`);
  `"credits every clip in CREDITS.md"` (the file contains a line with each `<name>.mp3`);
  `"gives every clip a gain above 0 and at most 2"`;
  `"clipUrl ends with the clip's file name"`.

- [ ] **Step 2: Run it and see it fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- clips`
  Expected: FAIL (module missing).

- [ ] **Step 3: Prepare the files** with the `ffmpeg` command line (once, from outside the clips folder):
  mono, 44.1 kHz, MP3 (`libmp3lame`, `-q:a 5`), the peak brought to about -3 dBFS (measure with `-af volumedetect`, then `-af volume=<dB>`);
  `sputter`: `-t 1.5` and a fade-out `afade=t=out:st=1.42:d=0.08`;
  `clock`: exactly 4.000 s, with a 5 ms fade at each end so the loop does not click.
  Verify the clock's loop: join the clip to itself with ffmpeg and use `silencedetect` or `astats` to confirm the tick spacing across the join stays 1.0 s within about 30 ms; trim differently if it does not.
  Write `clips/README.md` with the exact command lines used and `clips/CREDITS.md` with, for each of the 27 clips, the author, title, source page URL and "CC0 1.0" (the Kenney clips all credit "Kenney, Casino Audio pack, OpenGameArt").

- [ ] **Step 4: Implement** `clips.mts` to the interfaces above.

- [ ] **Step 5: Run the whole suite, lint and type-check.**
  Run: `npm run test -w @repo/mille-bornes-web && npm run lint -w @repo/mille-bornes-web && npm run type-check -w @repo/mille-bornes-web`
  Expected: PASS.

- [ ] **Step 6: Commit** (do not add the `plans/2026-12-04_cc0-sounds-mockup/audio` folder).

```bash
git add apps/mille-bornes-web/src/sound
git commit -m "feat(web): bundle the CC0 sound clips with a manifest and credits"
```

---

### Task 4: The engine plays recordings

**Files:**
- Modify: `apps/mille-bornes-web/src/sound/soundPack.mts` (the `Playback` types and the Full tables) or a new `fullPack.mts` if it reads better
- Modify: `apps/mille-bornes-web/src/sound/audioEngine.mts`, `audioEngine.test.mts`
- Modify: `apps/mille-bornes-web/src/testing/fakeAudio.mts`

**Interfaces:**
- Consumes: `ClipName`, `clipManifest`, `clipUrl` (Task 3); `PlayableSoundName`, `FullSoundName` (Task 2); `SoundMode` (Task 1).
- Produces:
  `type Playback = { kind: "tones"; tones: ReadonlyArray<Tone> } | { kind: "clip"; clips: ReadonlyArray<ClipName>; loop?: boolean } | { kind: "sequence"; steps: ReadonlyArray<{ atMs: number; play: Playback }> }`;
  `fullPack: Readonly<Partial<Record<PlayableSoundName, Playback>>>` with:
  `deal` a sequence of six `clip` steps over the eight slides at 0, 130, 260, 390, 520, 650 ms;
  `cardSlide` the slides; `cardPlace` and `discardPlace` the four places; `shuffle` the shuffle clip;
  `drive` the `engine` clip; `screech`, `accident` (clip `accident`), `flatTire` (clip `hiss`), `outOfGas` (clip `sputter`);
  `windowClock` the `clock` clip with `loop: true`; `honk` the `horn`; `yourTurn` the `ding`; `remedy` the `tada`; `safety` the `shield`;
  `coupFourre` a sequence `orchestraHit` at 0 and `kaChing` at 500; `raceWon` a sequence `fanfare` at 0 and `cheer` at 2500.
  Names with no entry (`roll`, `discard`, `draw`, `hazard`, `windowAlert`, `gameOver`) play today's tones in Full.
  `fullFallback: Readonly<Partial<Record<FullSoundName, SoundName>>>`:
  `cardSlide` and `shuffle` to `draw`; `discardPlace` to `discard`; `screech`, `accident`, `flatTire`, `outOfGas` to `hazard`; `windowClock` to `windowAlert`; `deal` and `cardPlace` have none (silent).
  A name that is in `fullPack` and also in `soundPack` falls back to its own tones.
- `AudioContextLike` gains `decodeAudioData(data: ArrayBuffer): Promise<AudioBufferLike>` and `createBufferSource(): BufferSourceLike`,
  with `AudioBufferLike { readonly duration: number }` and `BufferSourceLike extends AudioNodeLike { buffer: AudioBufferLike | null; loop: boolean; onended: ((event: Event) => unknown) | null; start(when?: number): void; stop(when?: number): void }`.
- `createAudioEngine` deps gain `fetchClip?: (url: string) => Promise<ArrayBuffer>` (default: `fetch`, rejecting when `!response.ok`).
- `AudioEngine` gains `play(name: PlayableSoundName)` (widened), `stop(name: PlayableSoundName): void` (stops every live sound of that name, loops included), `durationMs(name: PlayableSoundName): number` (in Full, the playback's length from decoded clips, `max(atMs + duration)` over a sequence; otherwise the fallback tones' length; 0 when there is none), and `preload(): void`.
- Behavior: in Muted `play` does nothing; in Subtle it plays `soundPack[name]` tones only for a `SoundName` (a `FullSoundName` plays its fallback, or nothing);
  in Full it plays `fullPack[name]`, scheduling every step on the context at `currentTime + atMs/1000` as one live sound, with each clip's `gain` from the manifest;
  a clip list picks a random clip that differs from the previous pick of the same list;
  when any clip of the playback is not decoded (still loading, failed, or never started) the whole sound plays its fallback instead, and a missing clip starts loading;
  a failed fetch or decode is remembered and not retried;
  a `loop` sound stops itself after 15 s (`maxLoopSeconds`);
  `preload()` fetches and decodes every clip (nothing before the context is unlocked, nothing outside Full); it runs when `setMode("full")` is called while unlocked and when `unlock()` finds the mode Full;
  `setMode` away from Full stops running looped sounds, and `setMode("muted")` stops every live sound.

- [ ] **Step 1: Write the failing tests** in `audioEngine.test.mts` (extend `fakeAudio.mts` first: a fake `decodeAudioData` returning `{ duration }`, a `createBufferSource` that records `buffer`, `loop`, start/stop times and connect/disconnect, and a fake `fetchClip` that can succeed, fail or stay pending):
  - `"plays a clip through a buffer source once it has loaded in full"`
  - `"plays the fallback tones while the clip is still loading, and starts loading it"`
  - `"plays the fallback and does not fetch again after a failed fetch or decode"` (no unhandled rejection)
  - `"picks a clip that differs from the last pick of the same list"`
  - `"plays a sequence's steps at their delays as one live sound"` (the coup fourre pair at 0 and 0.5 s, the deal's six at 130 ms)
  - `"plays the fallback for the whole sound when one clip of a sequence is unavailable"`
  - `"stop(name) stops a live clip and a loop"` and `"a loop stops itself after 15 s"`
  - `"loads no clip in subtle or muted, and none before unlock"`
  - `"loads every clip when the mode becomes full once unlocked, and when unlock finds full"`
  - `"switching to subtle stops a running loop; switching to muted stops a sequence in flight"`
  - `"a sequence counts once toward the limit of 8"`
  - `"names with no full playback play today's tones in full (roll, discard, gameOver)"`
  - `"a full-only name in subtle plays its fallback or nothing"`
  - `"durationMs gives a sequence's end from decoded clips and the fallback's length when not loaded"`

- [ ] **Step 2: Run them and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- audioEngine`
  Expected: FAIL.

- [ ] **Step 3: Implement** the types, tables and engine behavior above.
  One `live` list holds sounds with their name and a `stop`; a clip step releases its nodes when its source ends or is stopped.
  Wrap every browser call in try/catch as the engine does today.

- [ ] **Step 4: Run the whole suite, lint and type-check.**
  Run: `npm run test -w @repo/mille-bornes-web && npm run lint -w @repo/mille-bornes-web && npm run type-check -w @repo/mille-bornes-web`
  Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web/src
git commit -m "feat(web): the audio engine plays recorded clips in full mode"
```

---

### Task 5: `useSound` in Full mode

**Files:**
- Modify: `apps/mille-bornes-web/src/sound/useSound.ts`, `useSound.test.tsx`
- Modify: `apps/mille-bornes-web/src/testing/fakeAudio.mts` (`FakeEngine` gains `stop`, `durationMs`, `preload` mocks)

**Interfaces:**
- Consumes: `soundsFor`, `stopsFor` (Task 2); `engine.mode`, `engine.stop`, `engine.durationMs` (Tasks 1 and 4).
- Produces: `useSound()` keeps its signature; it passes `engine.mode` to `soundsFor` and `stopsFor`, calls `engine.stop(name)` for each stop of each event (in order, at that event's slot), and in Full:
  - a batch where a hazard played and landed at once (no window opened) sounds `HazardPlayed` as usual but does **not** skip `HazardLanded`'s sound, and plays no `windowClock`;
  - an event whose sounds include `"gameOver"` after an event whose sounds include `"raceWon"` in the same batch waits until the `raceWon` event's slot plus `engine.durationMs("raceWon")`.
  In Subtle the existing landed-at-once rule (skip `HazardLanded`, drop `windowAlert`) is unchanged.
  The cleanup that cancels the pending timers on unmount also calls `engine.stop("windowClock")`.

- [ ] **Step 1: Write the failing tests** in `useSound.test.tsx` with the fake engine set to `"full"` (reuse the engine batches the file already uses):
  - `"plays the full names for an event in order, one slot apart"`
  - `"a hazard against the viewer's team starts the clock; the landing stops it and sounds the hazard's own sound"`
  - `"a Coup Fourre stops the clock and no hazard sound plays"`
  - `"a hazard that lands at once sounds cardPlace then the hazard sound and no clock"`
  - `"winners of the final race hear the cadence only after raceWon's duration"` (`durationMs` mocked to 7500)
  - `"everyone else hears the cadence in its own slot"`
  - `"unmounting stops the clock"`
  - `"a skipped batch plays nothing in full"` and `"a reconnect snapshot with no batch plays nothing in full"`
  - `"vibration is the same in subtle and full, and absent when muted"`
  - Keep every existing test unchanged.

- [ ] **Step 2: Run them and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- useSound`
  Expected: FAIL.

- [ ] **Step 3: Implement** the changes in `useSound.ts`, and update its JSDoc.
  Stops are only for Full (`stopsFor` already returns `[]` otherwise).

- [ ] **Step 4: Run the whole suite, lint and type-check.**
  Run: `npm run test -w @repo/mille-bornes-web && npm run lint -w @repo/mille-bornes-web && npm run type-check -w @repo/mille-bornes-web`
  Expected: PASS.

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web/src
git commit -m "feat(web): useSound plays full-mode sounds, stops the clock and times the finale"
```

---

### Task 6: The control

**Files:**
- Create: `apps/mille-bornes-web/src/sound/SoundModeButton.tsx`, `SoundModeButton.test.tsx`, `SoundModeMenuGroup.tsx`, `SoundModeMenuGroup.test.tsx`
- Delete: `apps/mille-bornes-web/src/sound/MuteButton.tsx`, `MuteButton.test.tsx`
- Modify: `apps/mille-bornes-web/src/App.tsx` (line 68), `apps/mille-bornes-web/src/table/TableMenu.tsx`, `TableMenu.test.tsx`
- Modify: `apps/mille-bornes-web/e2e/menu.spec.ts` (lines 34-41, 114, 165-181, 197)

**Interfaces:**
- Consumes: `AudioEngine.mode`, `setMode`, `unlock` (Task 1).
- Produces:
  `SoundModeButton({ engine }: { engine: AudioEngine })`: one `button.button.mute-button`; cycles Muted, Subtle, Full, Muted; accessible name `Sound: Muted. Press for Subtle.`, `Sound: Subtle. Press for Full.` or `Sound: Full. Press to mute.` (no `aria-pressed`); icons `🔇`, `🔉`, `🔊` are `aria-hidden`; a press calls `engine.unlock()` first.
  `SoundModeMenuGroup({ engine }: { engine: AudioEngine })`: `<div role="group" aria-label="Sound">` with three `<button role="menuitemradio" tabIndex={-1} className="menu-item">` named `Muted`, `Subtle`, `Full` (icon decoration), `aria-checked` on the current one; a press calls `unlock()` then `setMode`, and the menu stays open.
  `TableMenu` renders `SoundModeMenuGroup` where `MuteButton` was, and its item list for the arrow keys, Home and End includes `[role=menuitemradio]` as well as `[role=menuitem]`.

- [ ] **Step 1: Write the failing tests.**
  `SoundModeButton.test.tsx`: the three names; a press cycles Muted to Subtle to Full to Muted and stores each; the icon is `aria-hidden`; a press unlocks the engine.
  `SoundModeMenuGroup.test.tsx`: the group is named "Sound"; three radios, the current `aria-checked`; a press sets the mode and moves `aria-checked`; a press unlocks.
  `TableMenu.test.tsx`: the menu lists Muted, Subtle, Full (then End game for the organizer) as items; the arrow keys, Home and End move across the radios; choosing Full leaves the menu open.
  `e2e/menu.spec.ts`: the header button is found by name `/^Sound:/`; the open menu's items are the three radios and End game; the "remembered" test selects Full in the menu, reloads, and finds Full still `aria-checked`; the non-organizer test finds the three radios and no End game.

- [ ] **Step 2: Run them and see them fail.**
  Run: `npm run test -w @repo/mille-bornes-web -- SoundMode TableMenu`
  Expected: FAIL.

- [ ] **Step 3: Implement** the components, switch `App.tsx` and `TableMenu.tsx` to them, delete `MuteButton` and its test, and update the `TableMenu` JSDoc.

- [ ] **Step 4: Run the unit tests, lint, type-check and the end-to-end suite.**
  Run: `npm run test -w @repo/mille-bornes-web && npm run lint -w @repo/mille-bornes-web && npm run type-check -w @repo/mille-bornes-web && npm run e2e -w @repo/mille-bornes-web`
  Expected: PASS (the 320px hazard stability test is known to flake in the waiting room, also on the original commit; rerun it before blaming this change).

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web
git commit -m "feat(web): a three-way sound control replaces the mute button"
```

---

### Task 7: Docs, the full-mode end-to-end test, and the final check

**Files:**
- Create: `apps/mille-bornes-web/e2e/sound.spec.ts`
- Modify: `apps/mille-bornes-web/README.md`
- Modify: `plans/2026-12-04_mille-bornes-web-sound-modes.md` (status)

**Interfaces:**
- Consumes: the control (Task 6), the clips (Task 3).

- [ ] **Step 1: Write the end-to-end test** `sound.spec.ts` (using the fixtures and helpers the other specs use):
  `"loads no clip in subtle"`: start a game with robots, play a turn; no response for an `.mp3` (or a `data:` audio load) was made.
  `"loads every clip it requests, with status 200, in full"`: choose Full in the table menu, play a turn, and expect at least one `.mp3` request and every `.mp3` response to be 200.
  `"keeps playing when a clip is missing"`: with the browser's route blocking one clip (HTTP 404), switch to Full and play a turn; the page raises no error and the game continues.
  Record the console errors in each test and expect none.

- [ ] **Step 2: Run it and see it fail or pass as expected.**
  Run: `npm run e2e -w @repo/mille-bornes-web -- sound.spec.ts`
  Expected: PASS once Tasks 1 to 6 are in (if Vite inlines the smallest clips as `data:` URLs, count only network `.mp3` responses and require at least one).

- [ ] **Step 3: Write the docs.**
  In the web README, a short section on the three modes, where the clips are (`src/sound/clips/`), `CREDITS.md`, and that the clips are CC0.
  Change `Status: design, awaiting approval.` to `Status: done.` in the design doc.

- [ ] **Step 4: Run everything.**
  Run (repository root): `npm run all && npm run type-check`; then `npm run e2e -w @repo/mille-bornes-web`
  Expected: exit 0 and all end-to-end tests pass (rerun the known flaky 320px hazard test before blaming this change).

- [ ] **Step 5: Commit.**

```bash
git add apps/mille-bornes-web plans
git commit -m "test(web): end-to-end sound modes; docs for the clips and the three modes"
```
