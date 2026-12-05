# Mille Bornes: CC0 sound effect research

Researched on 2026-12-04.

## Summary

Every need has at least three sounds whose own page shows CC0.
Most come from freesound.org; the card sounds also come from Kenney's Casino Audio pack on OpenGameArt.
All accepted sounds are short (under about 5 seconds) except where a note says otherwise.
The weakest area is the engine start-up:
the CC0 start-and-pull-away recordings are all long (12 to 59 seconds) and need trimming,
and the only short one is a 1.7 second rev loop.
There is also no short "burst of several cards dealt" clip;
the practical answer is to play several single deal sounds a little apart.

I could not play audio, so loudness, leading silence and noise are not judged;
the notes only repeat what the pages say.

## How I checked

I fetched each Freesound sound page directly with `curl` and read the license link and label in the page's license box.
Every accepted Freesound page showed "Creative Commons 0" linking to <http://creativecommons.org/publicdomain/zero/1.0/>,
with the text "You can copy, modify, distribute and perform the sound, even for commercial purposes, all without the need of asking permission to the author."
(seen on the page for sound 256508, and the same box on the others).
I read the duration, type, file size, sample rate, bit depth and channels from the same page.
Web search snippets were only used to find candidates;
they were wrong several times (for example, they called sounds 435497, 755999 and 209864 CC0, but the pages show CC BY),
so every license below was read from the sound's own page.
The direct audio URLs are the `-hq.mp3` previews on `cdn.freesound.org` (taken from the page's player, with `-lq` changed to `-hq`);
each was checked with `curl -sIL` and returned HTTP 200 with `Content-Type: audio/mpeg`.
The original WAV/FLAC files need a Freesound login, so the `-hq` mp3 previews are what I downloaded.
`ffprobe` confirmed every downloaded file's format and duration.
The Kenney files come from the zip linked on the OpenGameArt page (HTTP 200, `Content-Type: application/zip`, 876,839 bytes);
`kenney.nl` itself refuses `curl` with HTTP 403, so I confirmed its license with a page fetch and read the zip's own `License.txt`.

Local files are under this base (called `LOCAL` below):

`C:/Users/kwpeters/AppData/Local/Temp/claude/dbb4a203bad71652/e964bfd9-976d-4674-b5ec-a5b2da5607a3/scratchpad/cc0-audio`

In each entry, "Source" is the original file on the page and "Preview" is the downloaded mp3 (size in bytes, duration from `ffprobe`).
Freesound page URLs have the form `https://freesound.org/people/<user>/sounds/<id>/`;
preview URLs have the form `https://cdn.freesound.org/previews/<path>`.

## 1. Card shuffle (`LOCAL/shuffle/`)

- **Card-shuffle.ogg** (Kenney Casino Audio pack), by Kenney
  - Page: <https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips>
  - License: page shows "License(s): CC0"; the license link is <http://creativecommons.org/publicdomain/zero/1.0/>.
    The zip's `License.txt` says "License (Creative Commons Zero, CC0)".
    Credit "Kenney.nl" is optional.
  - Audio: <https://opengameart.org/sites/default/files/kenney_casino-audio.zip> (200, `application/zip`, 876,839 bytes); the file is `Audio/card-shuffle.ogg` inside.
  - Facts: Ogg Vorbis, 44.1 kHz stereo, 30,002 bytes, 3.06 s.
  - Local: `LOCAL/shuffle/kenney-card-shuffle.ogg`
  - Note: the pack was recorded as real card sounds (per other projects that use it); it matches the other Kenney card files below.
- **Riffle Card Shuffle**, by Kodack
  - Page: <https://freesound.org/people/Kodack/sounds/256508/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>).
  - Audio: <https://cdn.freesound.org/previews/256/256508_2276808-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 48 kHz 16-bit mono, 398.7 KB; preview 110,112 bytes, 4.25 s.
  - Local: `LOCAL/shuffle/kodack-256508-riffle-shuffle.mp3`
  - Note: author describes "a standard riffle shuffle on an ordinary pack of playing cards"; mono.
- **Shuffling cards**, by ChrisGrundlingh
  - Page: <https://freesound.org/people/ChrisGrundlingh/sounds/765639/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/765/765639_15688696-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 48 kHz 24-bit stereo, 866.6 KB; preview 64,848 bytes, 3.08 s.
  - Local: `LOCAL/shuffle/chrisgrundlingh-765639-shuffling-cards.mp3`
  - Note: "Shuffling through a deck of cards quickly".
- **shuffle.wav**, by deathpie
  - Page: <https://freesound.org/people/deathpie/sounds/19245/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/19/19245_9190-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit stereo, 149.1 KB; preview 27,142 bytes, 0.86 s.
  - Local: `LOCAL/shuffle/deathpie-19245-shuffle.mp3`
  - Note: very short; "firmly shuffling cards on a table surface".
- **Shuffle.wav**, by BMacZero (from the pack "Card Game Collection", <https://freesound.org/people/BMacZero/packs/6171/>)
  - Page: <https://freesound.org/people/BMacZero/sounds/96130/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/96/96130_1554918-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit mono, 67.0 KB; preview 21,920 bytes, 0.78 s.
  - Local: `LOCAL/shuffle/bmaczero-96130-shuffle.mp3`
  - Note: very short and mono.

## 2. Card deal (`LOCAL/deal/`)

- **card-slide-1 to card-slide-8.ogg** (Kenney Casino Audio pack), by Kenney
  - Page: <https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips>
  - License: "CC0" on the page (<http://creativecommons.org/publicdomain/zero/1.0/>); the zip's `License.txt` says CC0.
  - Audio: <https://opengameart.org/sites/default/files/kenney_casino-audio.zip> (200, `application/zip`); files are `Audio/card-slide-N.ogg`.
  - Facts: Ogg Vorbis 44.1 kHz stereo, 7,912 to 9,863 bytes each, 0.46 to 0.67 s each.
  - Local: `LOCAL/deal/kenney-card-slide-1.ogg` through `kenney-card-slide-8.ogg`
  - Note: eight variations, so repeated deals do not sound identical.
    For a burst, play several with 80 to 150 ms gaps (my suggestion, not tested).
- **Playing Card Deal Variation 3** (louder) and **Variation 2** (quieter), by el_boss
  - Pages: <https://freesound.org/people/el_boss/sounds/571575/> and <https://freesound.org/people/el_boss/sounds/571576/>
  - License: Creative Commons 0 on both (same URL).
  - Audio: <https://cdn.freesound.org/previews/571/571575_9129912-hq.mp3> and <https://cdn.freesound.org/previews/571/571576_9129912-hq.mp3> (both 200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit stereo, 130.2 KB each; previews 21,813 and 21,815 bytes, 0.75 s each.
  - Local: `LOCAL/deal/el_boss-571575-card-deal-var3.mp3`, `LOCAL/deal/el_boss-571576-card-deal-var2.mp3`
  - Note: "a card dealing onto a wooden table ... for a card use sound effect in video games".
- **Card slide**, by BapttX
  - Page: <https://freesound.org/people/BapttX/sounds/843344/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/843/843344_18375445-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 48 kHz 16-bit stereo, 100.2 KB; preview 14,304 bytes, 0.53 s.
  - Local: `LOCAL/deal/bapttx-843344-card-slide.mp3`
- **Playing Cards Being Dealt**, by paulmerlo
  - Page: <https://freesound.org/people/paulmerlo/sounds/539274/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/539/539274_11914665-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit stereo, 4.3 MB; preview 605,497 bytes, 25.68 s.
  - Local: `LOCAL/deal/paulmerlo-539274-cards-being-dealt.mp3`
  - Note: long ("foley I made of me dealing some playing cards"); the only multi-card deal I found, and it needs cutting to a burst.

## 3. Card flip / card played (`LOCAL/flip/`)

- **card-place-1 to card-place-4.ogg** (Kenney Casino Audio pack), by Kenney
  - Page: <https://opengameart.org/content/54-casino-sound-effects-cards-dice-chips>
  - License: "CC0" on the page (<http://creativecommons.org/publicdomain/zero/1.0/>).
  - Audio: <https://opengameart.org/sites/default/files/kenney_casino-audio.zip> (200, `application/zip`); files are `Audio/card-place-N.ogg`.
  - Facts: Ogg Vorbis 44.1 kHz stereo, 8,046 to 11,503 bytes each, 0.46 to 0.88 s each.
  - Local: `LOCAL/flip/kenney-card-place-1.ogg` through `kenney-card-place-4.ogg`
  - Note: four variations of a card being placed down.
- **flipCard.wav**, by Splashdust
  - Page: <https://freesound.org/people/Splashdust/sounds/84322/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/84/84322_754949-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit mono, 81.0 KB; preview 24,004 bytes, 0.94 s.
  - Local: `LOCAL/flip/splashdust-84322-flipcard.mp3`
  - Note: "The sound of flipping a card on a table."
    Only one freesound CC0 flip found; the Kenney place sounds make up the numbers.
    Other "card flip" results were not CC0 (see rejected).

## 4. Car start-up / rev / pull-away (`LOCAL/engine/`)

- **Revving_2.ogg**, by FreeCarSoundsGaming
  - Page: <https://freesound.org/people/FreeCarSoundsGaming/sounds/535040/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/535/535040_11894201-hq.mp3> (200, `audio/mpeg`).
  - Facts: source Ogg Vorbis 44.1 kHz mono, 21.7 KB; preview 40,703 bytes, 1.74 s.
  - Local: `LOCAL/engine/freecarsoundsgaming-535040-revving-2.mp3`
  - Note: "Car engine revving ... recorded using a lavalier microphone and edited for loop optimization in FL Studio"; tags include "accelerating".
    Short and usable as a "go" sound; the source is already lossy.
- **Car Engine Start.wav**, by tbsounddesigns
  - Page: <https://freesound.org/s/405322/> (canonical: <https://freesound.org/people/tbsounddesigns/sounds/405322/>)
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/405/405322_5387364-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 24-bit stereo, 3.2 MB; preview 291,451 bytes, 12.5 s.
  - Local: `LOCAL/engine/tbsounddesigns-405322-car-engine-start.mp3`
  - Note: "Car engine starting, idling, then shutting off" (2004 Saturn Vue); trim to the start.
    It does not drive away.
- **Car Starting and Accelerating**, by jackthemurray
  - Page: <https://freesound.org/people/jackthemurray/sounds/433584/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/433/433584_5618682-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 48 kHz 24-bit stereo, 5.9 MB; preview 484,032 bytes, 21.43 s.
  - Local: `LOCAL/engine/jackthemurray-433584-starting-and-accelerating.mp3`
  - Note: "Starting a car and tapping the gas" (recorded near the exhaust).
    Long; needs trimming.
- **v8 engine rev.wav**, by overmedium
  - Page: <https://freesound.org/people/overmedium/sounds/651534/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/651/651534_2396512-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit stereo, 1.4 MB; preview 201,292 bytes, 8.53 s.
  - Local: `LOCAL/engine/overmedium-651534-v8-engine-rev.mp3`
  - Note: "Throaty V8 engine blipping its throttle ... plus some idling"; loud and aggressive in character, not light.
- Also see **Car peels off** in section 5 (3.2 s, a tire-skid pull-away).

## 5. Tire screech / skid (`LOCAL/screech/`)

- **Tires Squeaking.aif**, by RutgerMuller
  - Page: <https://freesound.org/people/RutgerMuller/sounds/104026/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/104/104026_179538-hq.mp3> (200, `audio/mpeg`).
  - Facts: source AIFF 48 kHz 24-bit stereo, 562.6 KB; preview 45,120 bytes, 2.0 s.
  - Local: `LOCAL/screech/rutgermuller-104026-tires-squeaking.mp3`
  - Note: "Rubber tires breaking and squeaking on the streets of Hilversum"; real street recording (Rode NT4 stereo mic); likely has street ambience.
- **Car peels off**, by therisingorder
  - Page: <https://freesound.org/people/therisingorder/sounds/271337/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/271/271337_2196252-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit stereo, 544.7 KB; preview 66,685 bytes, 3.16 s.
  - Local: `LOCAL/screech/therisingorder-271337-car-peels-off.mp3`
  - Note: "Car tires skid like mad in this clip I recorded for a feature in 08"; a burnout/pull-away rather than an abrupt stop, so it could also serve the pull-away need.
- **Car Accident with Squeal and Crash**, by HoBoTrails
  - Page: <https://freesound.org/people/HoBoTrails/sounds/426021/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/426/426021_6842851-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit stereo, 592.4 KB; preview 80,199 bytes, 3.44 s.
  - Local: `LOCAL/screech/hobotrails-426021-squeal-and-crash.mp3`
  - Note: "Tires squeal and a terrible impact is heard"; a squeal followed by a crash, so use only for a collision, not a plain stop.
- **Tire.ogg**, by egomassive
  - Page: <https://freesound.org/people/egomassive/sounds/536769/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/536/536769_1415754-hq.mp3> (200, `audio/mpeg`).
  - Facts: source Ogg Vorbis 24 kHz mono, 14.8 KB; preview 35,280 bytes, 1.90 s.
  - Local: `LOCAL/screech/egomassive-536769-tire.mp3`
  - Note: "A car screeching to a halt on pavement"; the page credits the original as "Tire Squeaking" by RutgerMuller (CC0), so it is a low-fidelity derivative of a similar recording.
- Verified CC0 but not downloaded: **car screech.wav** by SGAK, <https://freesound.org/people/SGAK/sounds/467794/> (1.50 s, sampled from a Yamaha RM1x groovebox, so synthetic).
  The long Chrysler LHS squeals by audible-edge (<https://freesound.org/people/audible-edge/sounds/71738/>, 13.8 s, and <https://freesound.org/people/audible-edge/sounds/71739/>, 16.5 s) are also CC0.

## 6. Car horn (`LOCAL/horn/`)

- **Car horn beep beep two beeps honk honk**, by AmishRob
  - Page: <https://freesound.org/people/AmishRob/sounds/423990/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/423/423990_4023430-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 24-bit mono, 109.7 KB; preview 19,726 bytes, 0.70 s.
  - Local: `LOCAL/horn/amishrob-423990-beep-beep.mp3`
  - Note: "A small car horn beeping or honking two times in quick succession."
    It is a remix of "63HornNTG2.wav" by Chippy569, which I checked: <https://freesound.org/people/Chippy569/sounds/162540/> also shows Creative Commons 0.
- **Honk Honk High Pitched Car Horn**, by FartMuffin
  - Page: <https://freesound.org/people/FartMuffin/sounds/721413/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/721/721413_10643288-hq.mp3> (200, `audio/mpeg`).
  - Facts: source MP3 48 kHz stereo, 27.9 KB; preview 16,464 bytes, 0.80 s.
  - Local: `LOCAL/horn/fartmuffin-721413-honk-honk-high.mp3`
  - Note: "Just the highest pitched horn ever -- from a delivery truck!"; tags include "cartoon" and "honk"; the closest to cartoonish.
- **car horn.wav**, by keweldog
  - Page: <https://freesound.org/people/keweldog/sounds/182474/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/182/182474_3153523-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit stereo, 744.6 KB; preview 98,930 bytes, 4.32 s.
  - Local: `LOCAL/horn/keweldog-182474-car-horn.mp3`
  - Note: "A simple car horn blow in traffic"; realistic, likely with traffic noise.
- **Honk! (Vintage Bicycle Horn)**, by Breviceps
  - Page: <https://freesound.org/people/Breviceps/sounds/468441/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/468/468441_9159316-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 32-bit stereo, 396.1 KB; preview 29,432 bytes, 1.15 s.
  - Local: `LOCAL/horn/breviceps-468441-bicycle-honk.mp3`
  - Note: a bicycle horn, not a car horn, but very cartoonish.

## 7. Positive ding / chime (`LOCAL/ding/`)

- **Notification**, by Fupicat
  - Page: <https://freesound.org/people/Fupicat/sounds/538149/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/538/538149_7724198-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit stereo, 119.3 KB; preview 14,188 bytes, 0.69 s.
  - Local: `LOCAL/ding/fupicat-538149-notification.mp3`
  - Note: "Short and punchy notification sound to highlight anything that happened in a game", made with Beepbox (synthesized); tags include "success" and "levelup".
- **Chime Notification**, by Jofae
  - Page: <https://freesound.org/people/Jofae/sounds/380482/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/380/380482_6512973-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 16-bit stereo, 55.8 KB; preview 8,453 bytes, 0.32 s.
  - Local: `LOCAL/ding/jofae-380482-chime-notification.mp3`
  - Note: "high pitch" phone-style chime; the shortest one.
- **Notification Sound 1**, by deadrobotmusic
  - Page: <https://freesound.org/people/deadrobotmusic/sounds/750607/>
  - License: Creative Commons 0 (same URL); the description is just "Notification Sound 1 // cc0".
  - Audio: <https://cdn.freesound.org/previews/750/750607_11532701-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 44.1 kHz 32-bit stereo, 207.3 KB; preview 11,947 bytes, 0.60 s.
  - Local: `LOCAL/ding/deadrobotmusic-750607-notification-1.mp3`
- **Airplane ding**, by Sadiquecat
  - Page: <https://freesound.org/people/Sadiquecat/sounds/845147/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/845/845147_5287430-hq.mp3> (200, `audio/mpeg`).
  - Facts: source WAV 48 kHz 24-bit mono, 236.2 KB; preview 16,464 bytes, 1.68 s.
  - Local: `LOCAL/ding/sadiquecat-845147-airplane-ding.mp3`
  - Note: "Re-creation of an airplane seatbelt chime. Made in Audacity."; a classic two-tone "bing", with a ring-out tail.
- Verified CC0 but not downloaded: **UI Notification - Success** by lowve, <https://freesound.org/people/lowve/sounds/772277/> (4.51 s).

## Bonus sounds (one or two each, downloaded)

All pages show Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>).
All audio URLs returned 200 with `audio/mpeg`.

- Small crash / thud (`LOCAL/bonus-crash/`)
  - **Collision** by qubodup: page <https://freesound.org/people/qubodup/sounds/332058/>, audio <https://cdn.freesound.org/previews/332/332058_71257-hq.mp3>, 0.91 s, 22,752 bytes, source FLAC 48 kHz 24-bit mono.
    Local `LOCAL/bonus-crash/qubodup-332058-collision.mp3`.
    "A collision sound of a vehicle crashing or some kind of mechanical object being hit and smashed."
  - **Wooden Thud (Mono)** by Breviceps: page <https://freesound.org/people/Breviceps/sounds/449955/>, audio <https://cdn.freesound.org/previews/449/449955_9159316-hq.mp3>, 0.50 s, 8,136 bytes, source WAV only 16 kHz mono (low fidelity).
    Local `LOCAL/bonus-crash/breviceps-449955-wooden-thud.mp3`.
- Win jingle (`LOCAL/bonus-win/`)
  - **Game Success Fanfare Short** by el_boss: page <https://freesound.org/people/el_boss/sounds/677858/>, audio <https://cdn.freesound.org/previews/677/677858_9129912-hq.mp3>, 3.38 s, 65,184 bytes.
    Local `LOCAL/bonus-win/el_boss-677858-success-fanfare-short.mp3`.
  - **Fanfare 2 - Rpg** by colorsCrimsonTears: page <https://freesound.org/people/colorsCrimsonTears/sounds/580310/>, audio <https://cdn.freesound.org/previews/580/580310_11785387-hq.mp3>, 1.81 s, 43,680 bytes.
    Local `LOCAL/bonus-win/colorscrimsontears-580310-fanfare-2-rpg.mp3`.
- Tire hiss (`LOCAL/bonus-hiss/`)
  - **DEFLATING TYRE** by SamuelGremaud: page <https://freesound.org/people/SamuelGremaud/sounds/457443/>, audio <https://cdn.freesound.org/previews/457/457443_8031303-hq.mp3>, 8.92 s, 210,000 bytes.
    Local `LOCAL/bonus-hiss/samuelgremaud-457443-deflating-tyre.mp3`.
    "Sound of air which exits inner tube."
  - **Air Hiss** by Jofae: page <https://freesound.org/people/Jofae/sounds/367125/>, audio <https://cdn.freesound.org/previews/367/367125_6512973-hq.mp3>, 2.22 s, 53,738 bytes.
    Local `LOCAL/bonus-hiss/jofae-367125-air-hiss.mp3`.
- Out-of-gas sputter (`LOCAL/bonus-sputter/`)
  - **R04-13-Noisy Engine Sputtering.wav** by craigsmith: page <https://freesound.org/people/craigsmith/sounds/481707/>, audio <https://cdn.freesound.org/previews/481/481707_2524442-hq.mp3>, 6.81 s, 148,320 bytes.
    Local `LOCAL/bonus-sputter/craigsmith-481707-engine-sputtering.mp3`.
    "Car with noisy engine sputtering. Steady." (a steady sputter, not a fade-out stall).
- Crowd cheer (`LOCAL/bonus-cheer/`)
  - **Small applause** by Breviceps: page <https://freesound.org/people/Breviceps/sounds/462362/>, audio <https://cdn.freesound.org/previews/462/462362_9159316-hq.mp3>, 4.49 s, 106,967 bytes.
    Local `LOCAL/bonus-cheer/breviceps-462362-small-applause.mp3`.
  - **Cheer 1 short.wav** by jayfrosting: page <https://freesound.org/people/jayfrosting/sounds/333405/>, audio <https://cdn.freesound.org/previews/333/333405_5884138-hq.mp3>, 5.02 s, 118,800 bytes.
    Local `LOCAL/bonus-cheer/jayfrosting-333405-cheer-1-short.mp3`.
    "Small crowd cheering like at the beginning of a show."

## Unverified / rejected

Rejected because the sound's own page shows a license other than CC0:

- "Card Flip" by f4ngy, <https://freesound.org/people/f4ngy/sounds/240776/>: Attribution 4.0 (<https://creativecommons.org/licenses/by/4.0/>).
- "carEngineStart.wav" by davidbain, <https://freesound.org/people/davidbain/sounds/209864/>: Attribution 4.0.
- "Car revs and drives away.WAV" by luminadii, <https://freesound.org/people/luminadii/sounds/336788/>: Attribution 4.0.
- "car interior, start and depart" by odilonmarcenaro, <https://freesound.org/people/odilonmarcenaro/sounds/235941/>: Attribution 4.0.
- "Car Revving (Engine and Exhaust Mix)" by EvanBoyerman, <https://freesound.org/people/EvanBoyerman/sounds/755999/>: Attribution 4.0.
- "Ding 3" by andersmmg, <https://freesound.org/people/andersmmg/sounds/523424/>: Attribution 4.0.
- "Car Horn Honk" by etcd_09, <https://freesound.org/people/etcd_09/sounds/435497/>: Attribution 3.0 (<http://creativecommons.org/licenses/by/3.0/>).
- "Car Horn.wav" by ceberation, <https://freesound.org/people/ceberation/sounds/235506/>: Attribution 3.0.
- "Tires.wav" by oldestmillennial, <https://freesound.org/people/oldestmillennial/sounds/538213/>: Attribution 3.0.
- "CAR STALL.wav" by Ch0cchi, <https://freesound.org/people/Ch0cchi/sounds/15284/>: Attribution 3.0.

Rejected for a conflicting or unclear license:

- "Short Crowd Cheer.flac" by qubodup, <https://freesound.org/people/qubodup/sounds/182571/>: the license box says Creative Commons 0, but the description also says "See profile for CC BY attribution requirements."
  The two statements conflict, so I did not accept it (and did not check "Short Crowd Cheer 2", sound 182572, which carries the same note per a search snippet).

Not fetched, so not accepted:

- "Playing cards being shuffled" by 140178sound, <https://freesound.org/people/140178sound/sounds/325539/>: a search snippet reported Attribution NonCommercial 3.0; I did not open the page.
- LittleRobotSoundFactory "Jingle_Win" sounds (270402, 270333, 274177) and Sheyvan/SilverIllusionist fanfares: search snippets suggested CC BY or no license; not opened.
- Qvantor's packs (<https://freesound.org/people/Qvantor/packs/46730/>, <https://freesound.org/people/Qvantor/packs/46677/>): search snippets say CC0, but I did not open individual sounds; check each before use.

Other sounds whose pages show CC0 but were too long or redundant to download:

- Shuffle: VKProduktion 217502 and 217501 (5.64 s, 96 kHz), deraj 202544 (10.18 s), Warrick_Lendon 542627 (24.94 s).
- Deal: MellowAudio 591486 (20.4 s, "various takes ... handled, shuffled, dealt, and picked up"), HogantheLogan 466796 (19.6 s).
- Engine: kingsrow 181569 (15.07 s, includes footsteps and a door), amthomas101 175836 (39.0 s), monotraum 210859 (59.4 s).
- Other BMacZero card sounds (Contact1.wav, 0.08 s; Cut.wav, 0.17 s).

## Recommended pick per need

All picks are previews or pack files I have not listened to, so audition them before committing.

- **Shuffle:** Kenney `card-shuffle.ogg` (3.06 s, 30 KB).
  Same author and style as the deal and place sounds, tiny Ogg.
  The tradeoff is that the direct URL is a zip, so use the local copy.
  Alternative with a direct mp3: Kodack "Riffle Card Shuffle" (4.25 s, mono).
- **Deal:** Kenney `card-slide-1` to `card-slide-8.ogg` (about 0.5 s each).
  Eight variations avoid repetition; there is no short multi-card burst under CC0, so stagger several slides.
  Alternative: el_boss "Playing Card Deal Variation 2" (0.75 s, wooden table).
- **Flip / card played:** Kenney `card-place-1` to `card-place-4.ogg` (0.46 to 0.88 s).
  Four variations and the same set as the shuffle and deal.
  Alternative: Splashdust "flipCard.wav" (0.94 s, mono).
- **Engine / pull-away:** FreeCarSoundsGaming "Revving_2.ogg" (1.74 s).
  The only short one, and it fits a "go" cue.
  The tradeoff is that it is a rev rather than a true start-up and the source is lossy;
  for a real start-up, trim the first seconds of tbsounddesigns "Car Engine Start.wav" (12.5 s) or jackthemurray "Car Starting and Accelerating" (21.4 s).
- **Tire screech:** RutgerMuller "Tires Squeaking.aif" (2.0 s).
  A real, braking street recording with a stereo mic, clean length.
  The tradeoff is possible street ambience; therisingorder "Car peels off" (3.16 s) is the fallback.
- **Horn:** AmishRob "Car horn beep beep" (0.70 s).
  Light double beep, 24-bit mono source, shortest and cleanest.
  For a cartoonish option use FartMuffin "Honk Honk High Pitched Car Horn" (0.80 s, MP3 source).
- **Ding / chime:** Fupicat "Notification" (0.69 s).
  Short, punchy and game-oriented, with a "success" tag.
  Jofae "Chime Notification" (0.32 s) is the lighter, shorter option.


## Round 2: short sounds for 'a car drives on'

Researched on 2026-12-04.

The first round only found a 1.7 second rev loop (rejected as annoying) and 8 to 21 second start-ups.
This round looks for sounds of 0.3 to about 1.5 seconds that can play on every distance card.
I found 10 accepted candidates from 10 different authors.
Five of them are 1.23 seconds or shorter,
and three of those (SGAK, victormalloy, iut_Paris8) are 1.11 seconds or shorter.
I could not find a clean cartoon "vroom" or "zoom" of a car under CC0;
the closest are a synthesized "car" sample (SGAK),
a mouth imitation of a passing motorcycle (hy96)
and an 8-bit "engine accelerating" blip (nomentero).

I cannot play audio.
Everything about character below comes from the page descriptions, tags, durations and the ffmpeg numbers,
so audition each file before choosing.

### How I checked

I found candidates with the freesound.org search page, filtered to "Creative Commons 0" and a maximum duration.
Then I fetched every sound's own page with `curl`/Python and read it directly:
the page must link `creativecommons.org/publicdomain/zero/1.0/` and must not link any `creativecommons.org/licenses/` URL.
Every accepted page below passed both tests.
I also read each description for added conditions (attribution requests, "see profile", usage restrictions) and rejected sounds that had them.
Each `-hq.mp3` preview URL was taken from the page's player (`-lq` changed to `-hq`),
checked with a HEAD request (HTTP 200, `Content-Type: audio/mpeg` for all), and downloaded.
The original WAV/FLAC/AIFF files need a Freesound login, so the previews are what I downloaded.
Durations come from `ffprobe`;
loudness comes from `ffmpeg -af volumedetect`;
leading silence comes from `silencedetect=noise=-40dB:d=0.05`.
"No leading silence" means silencedetect found no silence at the start longer than 50 ms at -40 dB.
The license on every accepted page reads "Creative Commons 0",
linking <http://creativecommons.org/publicdomain/zero/1.0/>.

Local files are under this base (called `LOCAL2` below):

`C:/Users/kwpeters/AppData/Local/Temp/claude/dbb4a203bad71652/e964bfd9-976d-4674-b5ec-a5b2da5607a3/scratchpad/cc0-audio-2/engine2`

Freesound pages have the form `https://freesound.org/people/<user>/sounds/<id>/`.
Previews live under `https://cdn.freesound.org/previews/`.
In each entry, "Source" is the original file on the page,
and "Preview" is the downloaded mp3 (ffprobe duration, size in bytes, sample rate and channels).
"Mean" and "max" are the volumedetect values of the preview.

### Accepted, 1.25 seconds or shorter

- **car.wav**, by SGAK
  - Page: <https://freesound.org/people/SGAK/sounds/467793/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>).
  - Audio: <https://cdn.freesound.org/previews/467/467793_371166-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 190.9 KB.
    Preview: 26,196 bytes, 1.108 s, 44.1 kHz stereo.
  - Loudness: mean -14.1 dB, max -0.8 dB.
    No leading silence.
  - Local: `LOCAL2/sgak-467793-car.mp3`
  - Note: "Sampled from my beloved Yamaha RM1x groovebox"; tags "car", "enginge", "fast", "race", "racing", "sample".
    Synthesized, so probably clean and game-like rather than a real recording.
    The description does not say what it sounds like, so audition it.
    Same author as the "car screech.wav" from round 1.
- **Ignition Porsche growl.aif**, by victormalloy
  - Page: <https://freesound.org/people/victormalloy/sounds/113200/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/113/113200_137116-hq.mp3> (200, `audio/mpeg`).
  - Source: AIFF 96 kHz 24-bit stereo, 620.5 KB.
    Preview: 27,744 bytes, 1.102 s, 48 kHz stereo.
  - Loudness: mean -16.3 dB, max -0.5 dB.
    No leading silence.
  - Local: `LOCAL2/victormalloy-113200-ignition-porsche-growl.mp3`
  - Note: from "96khz recordings of luxury sports cars"; a real engine turnover-and-catch of about 1 s.
    Realistic and clean (studio-style recording), but the name says "growl", so it may sound throaty rather than gentle.
- **TEVENY_Manuel_2019_Car.wav**, by iut_Paris8
  - Page: <https://freesound.org/people/iut_Paris8/sounds/466798/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/466/466798_907124-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 183.1 KB.
    Preview: 29,431 bytes, 1.063 s, 44.1 kHz stereo.
  - Loudness: mean -8.6 dB, max -0.1 dB.
    No leading silence.
  - Local: `LOCAL2/iut_paris8-466798-teveny-car.mp3`
  - Note: a student project; "a car outdoors ... Modified on Audacity ... Phaser, Fade Aperture, Amplification ... The original sound of the car is completely modified. We can compare to an approaching wave."
    Heavily processed and very loud (mean -8.6 dB), so it may be harsh or phasey; lower the volume if used.
- **V8 Supercar fly-by**, by FFKoenigsegg20012017
  - Page: <https://freesound.org/people/FFKoenigsegg20012017/sounds/339136/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/339/339136_6037438-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 209.9 KB.
    Preview: 29,010 bytes, 1.217 s, 44.1 kHz stereo.
  - Loudness: mean -21.9 dB, max -4.7 dB.
    No leading silence.
  - Local: `LOCAL2/ffkoenigsegg20012017-339136-v8-supercar-flyby.mp3`
  - Note: "V8 Supercar acceleration"; tags "acceleration", "race", "driving".
    The only real pass-by I found under 1.25 s.
    A supercar V8 is probably loud and aggressive in character, so it may grate when repeated.
    The same author's "Car About to Pass by Aggressive" (339700, 1.76 s) is also CC0, but its title says aggressive.
- **vehicles-engine_2.wav**, by Lau7
  - Page: <https://freesound.org/people/Lau7/sounds/156212/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/156/156212_2385138-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 211.7 KB.
    Preview: 30,263 bytes, 1.229 s, 44.1 kHz stereo.
  - Loudness: mean -20.1 dB, max -3.1 dB.
    No leading silence by the -40 dB test (the page says a fade in and out was applied).
  - Local: `LOCAL2/lau7-156212-vehicles-engine-2.mp3`
  - Note: "the sound of a vehicle", recorded with a Zoom H4 on a street in Barcelona and faded in and out.
    It is probably a street recording with some ambience, and the description does not say that the vehicle drives past.
    Low confidence.

### Accepted, 1.25 to 1.8 seconds

- **passing motorcycle.wav**, by hy96
  - Page: <https://freesound.org/people/hy96/sounds/48180/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/48/48180_538964-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit mono, 118.4 KB.
    Preview: 32,508 bytes, 1.374 s, 44.1 kHz mono.
  - Loudness: mean -14.4 dB, max -0.2 dB.
    No leading silence.
  - Local: `LOCAL2/hy96-48180-passing-motorcycle-mouth.mp3`
  - Note: "Imitation of a passing motorcycle using mouth" (tags "motorcycle", "mouth", "passing").
    A human "brrrm" is the nearest thing to a cartoon or toy vroom that I found.
    It is a motorcycle rather than a car, and a mouth sound may feel silly or breathy when repeated, so audition it.
- **PassingCar2.wav**, by JuhaniSankari
  - Page: <https://freesound.org/people/JuhaniSankari/sounds/663359/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/663/663359_14540845-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 48 kHz 64-bit mono, 554.7 KB.
    Preview: 35,232 bytes, 1.479 s, 48 kHz mono.
  - Loudness: mean -15.7 dB, max -0.6 dB.
    No leading silence.
  - Local: `LOCAL2/juhanisankari-663359-passingcar2.mp3`
  - Note: "car/van/truck/full trailer passing by from behind (passing) or from ahead (oncoming)", recorded with a phone's internal microphone.
    A realistic pass-by; probably some wind and road noise, and it may be a van or truck rather than a small car.
    The same author's PassingCar6 (663364) is 2.08 s, so I did not download it.
- **Engine accelerating**, by nomentero
  - Page: <https://freesound.org/people/nomentero/sounds/727935/>
  - License: Creative Commons 0 (same URL).
    The description only recommends Chiptone and links its page; it adds no condition.
  - Audio: <https://cdn.freesound.org/previews/727/727935_934979-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit mono, 127.6 KB.
    Preview: 44,833 bytes, 1.481 s, 44.1 kHz mono.
  - Loudness: mean -21.0 dB, max -12.0 dB.
    No leading silence.
  - Local: `LOCAL2/nomentero-727935-engine-accelerating-8bit.mp3`
  - Note: "Accelerating engine - distorted guitar like retro video game SFX", made with Chiptone; tags "8-bit", "chiptune", "retro".
    Clearly a game blip rather than a real car.
    It is quiet, so it will need gain, and "distorted guitar like" may sound buzzy when repeated.
- **BrazilianFunk/Phonk SFX 2**, by CAT-FOX_ALEX
  - Page: <https://freesound.org/people/CAT-FOX_ALEX/sounds/852502/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/852/852502_17675683-hq.mp3> (200, `audio/mpeg`).
  - Source: FLAC 44.1 kHz 24-bit stereo, 212.4 KB.
    Preview: 40,704 bytes, 1.714 s, 44.1 kHz stereo.
  - Loudness: mean -14.7 dB, max -2.8 dB.
    No leading silence; the last 0.22 s is silent, so it can be trimmed to about 1.5 s.
  - Local: `LOCAL2/cat-fox_alex-852502-phonk-sfx-2.mp3`
  - Note: the description is only "Randomized the init preset of oatmeal"; the tags are the only hint ("Cartoon", "Engine", "Motor", "Pass", "Passby", "Woosh", "car").
    A synthesized cartoon-style engine pass-by, but a funk/phonk FX preset may be punchy or odd, so audition it.
- **Car passing by**, by Raclure
  - Page: <https://freesound.org/people/Raclure/sounds/483607/>
  - License: Creative Commons 0 (same URL).
  - Audio: <https://cdn.freesound.org/previews/483/483607_6436863-hq.mp3> (200, `audio/mpeg`).
  - Source: MP3 44.1 kHz 136 kbps stereo, 29.8 KB.
    Preview: 44,146 bytes, 1.789 s, 44.1 kHz stereo.
  - Loudness: mean -25.0 dB, max -10.6 dB.
    No leading silence.
  - Local: `LOCAL2/raclure-483607-car-passing-by.mp3`
  - Note: "Created using a recording of me accidentally blowing in the mic and processed with Audacity."
    So it is a synthesized whoosh-like pass-by, not a real car; probably soft and noisy, and quiet (needs gain).
    A good gentle, repeat-friendly option if trimmed to about 1.2 s with a fade.

## Rejected

Rejected because the description adds conditions or a conflicting license note:

- "Retro Game Acceleration SFX [and copyright experiment]" by qubodup, <https://freesound.org/people/qubodup/sounds/862537/> (0.57 s):
  the license box says CC0, but the description says "See profile for CC BY attribution requirements" and says it samples a Beatles song.
- "carstart6_eq" by Mihacappy, <https://freesound.org/people/Mihacappy/sounds/868279/> (1.00 s, a car start that would have fit):
  the page shows CC0, but the description says "PLEASE do not use my sounds to train AI models!", which is an added condition.
  I did not check whether the author's other sounds carry the same request.

Rejected as a poor fit (all pages show CC0 and have a direct preview):

- "DCA Mechanical Engine Zoom.wav" by darcyadam, <https://freesound.org/people/darcyadam/sounds/651483/> (1.46 s):
  tagged "droid", "robot", "sci-fi"; it is not car-like, and it starts with 0.57 s of silence.
- "LaunchSound.wav" by Edise, <https://freesound.org/people/Edise/sounds/566349/> (2.41 s, kart racing-game tags):
  too long, and it starts with 0.40 s of silence.
- "S18 CAR.mp3" by AHTepsilon, <https://freesound.org/people/AHTepsilon/sounds/533367/> (2.05 s, "Passing car speeding up"):
  too long, a low-bitrate (89 kbps) lossy source, and very quiet (mean -34 dB).
- "sfx-motorcycle-doppler.flac" by Starscade, <https://freesound.org/people/Starscade/sounds/397313/> (2.13 s):
  too long, and a freeway recording with traffic noise.
- "PassingCar6.wav" by JuhaniSankari, <https://freesound.org/people/JuhaniSankari/sounds/663364/> (2.08 s): too long.
- "Revving.ogg" (535041, 1.56 s) and "Revving_3.ogg" (535039, 1.47 s) by FreeCarSoundsGaming:
  the same author and style as the 1.7 s rev loop that the user rejected, so I did not pursue them.
- Real engine revs, supercar and muscle car recordings (for example FlaxGod "Muscle Car Revving" 653226, 2.07 s; egomassive "Rev.ogg" 536755, 2.32 s; Henaway "Big Block V8 Rev 2" 127981, 2.05 s):
  too long and probably loud and aggressive, like the rejected rev loop.
- Short whooshes and cartoon sounds that do not read as a car (Qvantor "Whoosh Fast Pass-By" 877978, "Cartoon Zip Run Away" 882287; martian "hi speed electronic whoosh 1" 19307):
  CC0 and short, but nothing says "car", so they would not fit the idea.

Not checked or not reachable:

- BigSoundBank: `curl` got HTTP 403 from a Cloudflare challenge, so I could not read any page there.
- OpenGameArt: the "Car acceleration" entry by mikeask (a human-voice car acceleration, listed as CC0 in a search snippet) was not opened, so it is not accepted.
- archive.org and Wikimedia Commons were not searched.
- I found no CC0 toy car, RC car, slot car, scooter, moped or golf cart sound under 2 seconds on Freesound.
  The Freesound search is a text search, so a sound with poor tags could have been missed.

## Recommended picks for 'a car drives on'

None of these has been listened to, so audition all four.

- **SGAK "car.wav" (1.11 s):**
  short, synthesized and clean, with no leading silence and a moderate level (mean -14 dB),
  so it is the most likely to stay pleasant when it plays on every card.
- **hy96 "passing motorcycle.wav" (1.37 s):**
  a human-made "vroom" pass-by, the closest thing to a cartoon or toy sound, and unlikely to be harsh;
  its drawback is that it is a motorcycle and a mouth sound.
- **victormalloy "Ignition Porsche growl.aif" (1.10 s):**
  a real engine turnover-and-catch of about 1 s that clearly says "car", with no leading silence;
  check that the growl is not too throaty.
- **Raclure "Car passing by" (1.79 s, trim to about 1.2 s):**
  a soft, whoosh-like synthetic pass-by that is quiet (mean -25 dB) and should be the gentlest of the group;
  it needs a trim and some gain.

## Round 3: start signal, ta-da, power-up, Coup Fourre and clock

Researched on 2026-12-04.

This round looks for CC0 sounds for five game moments:
a race-start countdown, a "ta-da" for a remedy, an invincibility power-up for a safety card,
a Coup Fourre "gotcha!", and a ticking clock for the 5-second answer window.
Every need has at least three accepted sounds from at least two authors;
the Coup Fourre has two or more in each of its four flavors.
All 45 accepted sounds come from freesound.org.
I found no copyrighted game audio and rejected anything that says it copies a named game sound.

I cannot play audio.
Character notes come from page descriptions, tags and numbers only,
so audition every file before choosing.
This round I also measured the structure of the countdowns and clocks (see "How I checked"),
which is the part that cannot be judged from the page text.

Three things I could not find:

- a clean "gasp then cheer" crowd clip (the only gasp clips are almost inaudible, see Rejected);
- a clock that speeds up or ends in a ding (every clock below ticks at a steady rate);
- a good CC0 "coin cascade" (the one I downloaded was quiet and starts with 0.57 s of silence;
  the "Coins Shower" clips by boynet are tagged GenAI, so I did not use them).

OpenGameArt, BigSoundBank, Wikimedia Commons and archive.org were not searched this round.

### How I checked

I found candidates with the freesound.org search page, filtered to "Creative Commons 0" and a maximum duration,
using several phrases per need
(for example "race start beeps", "countdown beeps", "traffic light", "ta-da", "fanfare", "power up", "star power", "shield",
"sword clash", "parry", "cash register", "ka-ching", "air horn", "orchestra hit", "record scratch", "crowd gasp", "crowd cheer",
"clock ticking", "tick tock", "stopwatch").
Search snippets were only used to find candidates.
For every accepted sound I fetched its own page with `curl -sL https://freesound.org/s/<id>/`
and counted the links:
each accepted page has exactly one `publicdomain/zero/1.0` link and no `creativecommons.org/licenses/by` link.
I read each description for added conditions
(attribution, "see profile", AI-training bans, copyright notices) and rejected sounds that had them.
A few descriptions ask the listener to credit, comment, star or donate;
where the page says plainly that credit is optional, or the request is not phrased as a condition, I accepted the sound and noted it.
Each `-hq.mp3` preview URL was taken from the page's player (`-lq` changed to `-hq`),
checked with `curl -sIL` (HTTP 200, `Content-Type: audio/mpeg` for all) and downloaded.
The original WAV/FLAC/AIFF files need a Freesound login, so the previews are what I downloaded.
I never opened or ran a downloaded file;
I only passed its path to `ffprobe` and `ffmpeg` from outside the download directories.
`ffprobe` gave duration, sample rate and channels;
`ffmpeg -af volumedetect` gave mean and max loudness;
`ffmpeg -af silencedetect=noise=-40dB:d=0.05` gave leading silence and the sound-and-gap pattern.
"No leading silence" means silencedetect found no silence at the start longer than 50 ms at -40 dB.
For the countdowns and clocks I also decoded each preview with `ffmpeg` to raw samples on a pipe
and read the dominant frequency of each beep and the onset time of each tick with a small numpy script.
Those frequencies are estimates from a spectral peak, so a very bright or harmonic beep can read an octave off.
The Source line of each entry (format, sample rate, bit depth, channels, size) is from the sound's page.

Local files are under this base (called `LOCAL3` below), one new directory per need:

`C:/Users/kwpeters/AppData/Local/Temp/claude/dbb4a203bad71652/e964bfd9-976d-4674-b5ec-a5b2da5607a3/scratchpad/cc0-audio-3`

Freesound pages have the form `https://freesound.org/people/<user>/sounds/<id>/`.
Previews live under `https://cdn.freesound.org/previews/`.
"Source" is the original file on the page, "Preview" is the downloaded mp3,
and "mean" and "max" are the volumedetect values of the preview.
Low mean values for the clocks are normal, because a tick is a short click in a long clip.

### Accepted candidates

#### Race start: complete countdowns (`LOCAL3/start/`)

- **Race start D4 D5 Square-wave - Dry**, by Sadiquecat
  - Page: <https://freesound.org/people/Sadiquecat/sounds/845658/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/845/845658_5287430-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 48 kHz 24-bit mono, 473.0 KB.
    Preview: 46992 bytes, 3.36 s, 48 kHz mono.
  - Loudness: mean -8.1 dB, max -1.5 dB.
    No leading silence.
  - Local: `LOCAL3/start/sadiquecat-845658-race-start-d4-d5.mp3`
  - Note: Author's description: a race start or countdown made of square waves with a fade-out, a slight pitch-down from Audacity's chirp generator.
    Measured (spectral peak and silence detection on the preview): three 294 Hz (D4) beeps of 0.25 s starting at 0 s, 1 s and 2 s,
    then a 588 Hz (D5) tone from 3.0 s to the end at 3.36 s.
    So it has the Mario Kart shape (three low beeps, then a higher and slightly longer GO), but it is loud (mean -8 dB) and square-wave bright.
    The page says attribution is "greatly appreciated but not required", so it adds no condition.
- **S001_Countdown_Signal.wav**, by Pol
  - Page: <https://freesound.org/people/P%C3%B3l/sounds/385928/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/385/385928_7097737-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 48 kHz 24-bit stereo, 1.1 MB.
    Preview: 71352 bytes, 4.00 s, 48 kHz stereo.
  - Loudness: mean -18.7 dB, max -6.1 dB.
    No leading silence.
  - Local: `LOCAL3/start/pl-385928-countdown-signal.mp3`
  - Note: Author's description: "Beeps that countdown from three to one at the beginning of a rally".
    Measured: three 453 Hz beeps of 0.4 s at 0 s, 1 s and 2 s, then a long GO tone (0.95 s, spectral peak near 2.2 kHz) from 3.0 s to 3.95 s.
    This is the closest match to "three lowish beeps, then a higher, longer GO".
    The GO tone is very high and may be piercing when played often; audition it.
- **Countdown for race, game start**, by Pastew
  - Page: <https://freesound.org/people/Pastew/sounds/813525/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/813/813525_5957464-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 24-bit stereo, 1.0 MB.
    Preview: 96945 bytes, 4.00 s, 44.1 kHz stereo.
  - Loudness: mean -23.9 dB, max -11.4 dB.
    No leading silence.
  - Local: `LOCAL3/start/pastew-813525-countdown-race.mp3`
  - Note: Author's description: made with Analog Lab, "Do whatever you want with it".
    Measured: three 440 Hz (A4) tones, each about 0.9 s long with 0.1 s gaps, at 0 s, 1 s and 2 s,
    then an 879 Hz (A5) tone from 3.0 s to the end at 4.0 s.
    The long tones almost run together, so it sounds more like hum-hum-hum-GO than short beeps.
    It is soft and low in level (mean -24 dB), so it needs gain, but it is the gentlest of the countdowns.
- **Short beep countdown**, by gurie
  - Page: <https://freesound.org/people/gurie/sounds/368779/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/368/368779_6605122-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit mono, 301.5 KB.
    Preview: 39902 bytes, 3.50 s, 44.1 kHz mono.
  - Loudness: mean -13.7 dB, max -8.2 dB.
    No leading silence.
  - Local: `LOCAL3/start/gurie-368779-short-beep-countdown.mp3`
  - Note: Author's description: "A simple countdown sound (3.5 s long), I use in a sport timing program"; made with Audacity.
    Measured: four 0.5 s beeps at 0 s, 1 s, 2 s and 3 s: three at 420 Hz, then one at 720 Hz.
    The GO beep is higher but not longer than the others.
    Mono, mid-loud (mean -14 dB), plain and clean, probably fine when repeated.
- **Race Start Ready go**, by steel2008
  - Page: <https://freesound.org/people/steel2008/sounds/231277/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/231/231277_696454-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 659.8 KB.
    Preview: 91369 bytes, 3.83 s, 44.1 kHz stereo.
  - Loudness: mean -19.2 dB, max 0.0 dB.
    No leading silence.
  - Local: `LOCAL3/start/steel2008-231277-race-start-ready-go.mp3`
  - Note: Author's description: made with a synthesizer and some pitching, "3...2...1... go! begin"; tags 8bit, count, race, racestart.
    Measured: four events starting at 0 s, 0.64 s, 1.28 s and 1.92 s, the last longer (0.58 s), then 1.33 s of silence.
    The spectral peaks differ per event (2.3 kHz, 2.3 kHz, 0.8 kHz, 0.6 kHz), which fits pitched speech or voice-like synth rather than pure beeps.
    A faster countdown (about 2.5 s of content; trim the silent tail).
    Only useful if spoken numbers are acceptable; the peak is at 0 dB, so lower its gain.

#### Race start: single beeps for a home-made sequence (`LOCAL3/start/`)

- **Beep_06_low_2015-06-22.wav**, by PaulMorek
  - Page: <https://freesound.org/people/PaulMorek/sounds/330068/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/330/330068_172194-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 24-bit mono, 129.3 KB.
    Preview: 14762 bytes, 1.00 s, 44.1 kHz mono.
  - Loudness: mean -28.9 dB, max -11.5 dB.
    No leading silence.
  - Local: `LOCAL3/start/paulmorek-330068-beep-06-low.mp3`
  - Note: Author's description: "a sound for a user interface in a game".
    Measured: a single 265 Hz (about C4) beep of 0.31 s, followed by 0.69 s of silence (trim it).
    This is the low beep of a home-made sequence; play it three times a second apart.
    Quiet (mean -29 dB), so it needs gain.
- **beep.wav**, by jeckkech
  - Page: <https://freesound.org/people/jeckkech/sounds/391650/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/391/391650_7368738-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit mono, 20.0 KB.
    Preview: 7410 bytes, 0.23 s, 44.1 kHz mono.
  - Loudness: mean -12.7 dB, max -6.5 dB.
    No leading silence.
  - Local: `LOCAL3/start/jeckkech-391650-beep.mp3`
  - Note: Author's description: an 8-bit beep "made for a countdown" in a small game.
    Measured: a single 504 Hz beep of about 0.19 s.
    Short, mono and fairly loud (mean -13 dB); a mid-pitched chiptune blip that could serve as the repeated beep.
- **Countdown Start**, by stomachache
  - Page: <https://freesound.org/people/stomachache/sounds/680825/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/680/680825_177850-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit mono, 103.6 KB.
    Preview: 28180 bytes, 1.20 s, 44.1 kHz mono.
  - Loudness: mean -16.4 dB, max -3.7 dB.
    No leading silence.
  - Local: `LOCAL3/start/stomachache-680825-countdown-start.mp3`
  - Note: Author's description: "Quick tone with some reverb. Can be used as a start or stop indicator."
    Measured: one 740 Hz tone that lasts about 1.1 s.
    Use it as the long, higher GO after three plays of the low single (740 Hz is about 1.5 octaves above 265 Hz, so it is clearly higher).
    Mono, clean, mean -16 dB.
- **beepH.mp3**, by Hydranos
  - Page: <https://freesound.org/people/Hydranos/sounds/237716/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/237/237716_4270050-hq.mp3> (200, `audio/mpeg`).
  - Source: MP3 48 kHz 337 kbps stereo, 41.2 KB.
    Preview: 20736 bytes, 1.00 s, 48 kHz stereo.
  - Loudness: mean -28.9 dB, max -12.5 dB.
    No leading silence.
  - Local: `LOCAL3/start/hydranos-237716-beeph.mp3`
  - Note: Author's description: "Short beep sound. Nice for countdowns or clocks."
    Measured: a single 2 kHz beep of 0.30 s followed by 0.7 s of silence (trim it).
    A high, bright beep; very high, so it may grate if repeated; better as the GO beep than as the repeated one.

#### Ta-da for a remedy (`LOCAL3/tada/`)

- **Tada Fanfare G**, by plasterbrain
  - Page: <https://freesound.org/people/plasterbrain/sounds/397353/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/397/397353_4284968-hq.mp3> (200, `audio/mpeg`).
  - Source: FLAC 44.1 kHz 16-bit stereo, 152.1 KB.
    Preview: 41795 bytes, 1.69 s, 44.1 kHz stereo.
  - Loudness: mean -21.6 dB, max -6.2 dB.
    No leading silence.
  - Local: `LOCAL3/tada/plasterbrain-397353-tada-fanfare-g.mp3`
  - Note: Author's description: "Tada!" in G major, made with Bravura Scoring Brass and Kontakt Factory Library, plus BitterSweet 3 and Maximal 2 on the mix; tags brass, fanfare, success, tada, trumpet.
    Measured: about 1.45 s of sound, then a quiet tail to 1.69 s.
    This is the first of three renderings of the same fanfare in different keys (G, F, A major); pick the key that sits best with the other sounds.
    Sampled brass, so it should read as a cheerful, resolved ta-da; one-shot only.
- **Tada Fanfare F**, by plasterbrain
  - Page: <https://freesound.org/people/plasterbrain/sounds/397354/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/397/397354_4284968-hq.mp3> (200, `audio/mpeg`).
  - Source: FLAC 44.1 kHz 16-bit stereo, 157.4 KB.
    Preview: 42163 bytes, 1.74 s, 44.1 kHz stereo.
  - Loudness: mean -21.9 dB, max -5.4 dB.
    No leading silence.
  - Local: `LOCAL3/tada/plasterbrain-397354-tada-fanfare-f.mp3`
  - Note: Same fanfare as 397353, in F major (sound lasts about 1.43 s).
    Max level -5.4 dB.
- **Tada Fanfare A**, by plasterbrain
  - Page: <https://freesound.org/people/plasterbrain/sounds/397355/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/397/397355_4284968-hq.mp3> (200, `audio/mpeg`).
  - Source: FLAC 44.1 kHz 16-bit stereo, 153.6 KB.
    Preview: 42317 bytes, 1.72 s, 44.1 kHz stereo.
  - Loudness: mean -22.4 dB, max -4.2 dB.
    No leading silence.
  - Local: `LOCAL3/tada/plasterbrain-397355-tada-fanfare-a.mp3`
  - Note: Same fanfare as 397353, in A major (sound lasts about 1.41 s).
    Max level -4.2 dB.
- **Tada!**, by Yoshicakes77
  - Page: <https://freesound.org/people/Yoshicakes77/sounds/850021/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/850/850021_12983992-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 330.9 KB.
    Preview: 43837 bytes, 1.92 s, 44.1 kHz stereo.
  - Loudness: mean -20.7 dB, max -6.2 dB.
    No leading silence.
  - Local: `LOCAL3/tada/yoshicakes77-850021-tada.mp3`
  - Note: Author's description: "A success/tada sound-effect I made for my game", made in FL Studio 21 (a MIDI-style synth).
    The author writes "Credit is not required, but is appreciated!", so no condition.
    Measured: no silence gap before the end, so the 1.92 s includes its tail.
    The synth ta-da will be less warm than the brass one; probably the lighter, game-like option.
- **tadaa.wav**, by Maikkihapsis
  - Page: <https://freesound.org/people/Maikkihapsis/sounds/626950/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/626/626950_13426842-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 365.1 KB.
    Preview: 51188 bytes, 2.12 s, 44.1 kHz stereo.
  - Loudness: mean -19.5 dB, max -0.4 dB.
    Leading silence 0.07 s.
  - Local: `LOCAL3/tada/maikkihapsis-626950-tadaa.mp3`
  - Note: Author's description: "Simple fanfare. Made with GarageBand." Tags fanfare, tadaa, trumpet.
    At 2.12 s it is 0.12 s over the 2 s target, so trim the tail.
    Loud (max -0.4 dB), so lower its gain.

#### Invincibility / power-up for a safety card (`LOCAL3/invincible/`)

- **Magic Shield**, by Qvantor
  - Page: <https://freesound.org/people/Qvantor/sounds/880762/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/880/880762_19512113-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 48 kHz 24-bit stereo, 821.1 KB.
    Preview: 66624 bytes, 2.92 s, 48 kHz stereo.
  - Loudness: mean -26.0 dB, max -6.9 dB.
    No leading silence.
  - Local: `LOCAL3/invincible/qvantor-880762-magic-shield.mp3`
  - Note: Author's description: "a resonant 'whum' of a metallic chord blooming open, with a shimmering hum. For shields, barriers, force fields, protection and defense buffs."
    Measured: about 2.0 s of sound, then a quiet tail to 2.92 s.
    The best fit for "shield-up", and the least chiptune and most calm.
    Quiet-ish (mean -26 dB, max -7 dB).
    Made with the author's browser synth Chisper; every Qvantor page below shows CC0.
- **8bit Powerup**, by plasterbrain
  - Page: <https://freesound.org/people/plasterbrain/sounds/464908/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/464/464908_4284968-hq.mp3> (200, `audio/mpeg`).
  - Source: FLAC 44.1 kHz 16-bit stereo, 79.9 KB.
    Preview: 17636 bytes, 0.87 s, 44.1 kHz stereo.
  - Loudness: mean -9.1 dB, max -3.2 dB.
    No leading silence.
  - Local: `LOCAL3/invincible/plasterbrain-464908-8bit-powerup.mp3`
  - Note: Author's description: "A sound for getting a power-up in an arcade game. Made in Bfxr." Tags powerup, ramp, level-up.
    Measured: 0.87 s of rising chiptune, loud (mean -9 dB).
    A classic rising 8-bit power-up; short enough to repeat, though the rising ramp is a little sharp.
- **Power Up**, by thehorriblejoke
  - Page: <https://freesound.org/people/thehorriblejoke/sounds/351499/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/351/351499_2463454-hq.mp3> (200, `audio/mpeg`).
  - Source: MP3 44.1 kHz 160 kbps stereo, 34.8 KB.
    Preview: 43498 bytes, 1.76 s, 44.1 kHz stereo.
  - Loudness: mean -24.7 dB, max -10.9 dB.
    No leading silence.
  - Local: `LOCAL3/invincible/thehorriblejoke-351499-power-up.mp3`
  - Note: Author's description: "Something you might hear in a videogame when you power up. Made with BFXR." Tags 8-bit, glitch, lo-fi.
    Measured: about 1.4 s of sound, then a tail to 1.76 s.
    Moderate level (mean -25 dB); lo-fi and slightly glitchy.
- **8-Bit Coin Or Power Up FX For Retro Video Games**, by Cloud-10
  - Page: <https://freesound.org/people/Cloud-10/sounds/647977/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/647/647977_10403690-hq.mp3> (200, `audio/mpeg`).
  - Source: MP3 44.1 kHz 192 kbps stereo, 45.4 KB.
    Preview: 30256 bytes, 1.92 s, 44.1 kHz stereo.
  - Loudness: mean -26.8 dB, max -12.3 dB.
    No leading silence.
  - Local: `LOCAL3/invincible/cloud-10-647977-coin-or-powerup.mp3`
  - Note: Author's description: "One of those coin or power up FX from games like Super Mario Bros. and such", made with Harmor in FL Studio 20; the author jokes "you can make your characters invincible".
    The Mario reference is only a genre comparison, not a copy of a game sound, and the author asks listeners to star and comment, which is not a condition.
    Measured: about 0.97 s of sparkling sound, then silence to 1.92 s (trim it).
    Quiet (mean -27 dB), so it needs gain.
- **Level Up Bells**, by Qvantor
  - Page: <https://freesound.org/people/Qvantor/sounds/878595/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/878/878595_19512113-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 48 kHz 24-bit stereo, 563.2 KB.
    Preview: 48000 bytes, 2.00 s, 48 kHz stereo.
  - Loudness: mean -29.8 dB, max -6.7 dB.
    No leading silence.
  - Local: `LOCAL3/invincible/qvantor-878595-level-up-bells.mp3`
  - Note: Author's description: "a fast rising arpeggio of bright bells landing on a shimmering chord, with echo. For level ups, achievements and rewards."
    Measured: about 1.07 s of notes, then an echo tail to 2.0 s.
    A bigger, magical ta-da; quiet (mean -30 dB, max -7 dB), so it needs gain.
- **8-Bit Level Complete**, by Qvantor
  - Page: <https://freesound.org/people/Qvantor/sounds/878321/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/878/878321_19512113-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 48 kHz 24-bit stereo, 644.8 KB.
    Preview: 57936 bytes, 2.29 s, 48 kHz stereo.
  - Loudness: mean -23.4 dB, max -13.4 dB.
    No leading silence.
  - Local: `LOCAL3/invincible/qvantor-878321-8bit-level-complete.mp3`
  - Note: Author's description: "Victory jingle of two seconds: a square-wave melody over a triangle bass, ending on a held note. For level complete, stage clear and win screens."
    Measured: about 1.97 s of sound, then a short tail to 2.29 s.
    The chiptune and bigger ta-da; steady level (mean -23 dB).

#### Coup Fourre (a): surprise counter or parry (`LOCAL3/coupfourre/`)

- **Sword Clash**, by loudernoises
  - Page: <https://freesound.org/people/loudernoises/sounds/334169/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/334/334169_5859881-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 89.1 KB.
    Preview: 14455 bytes, 0.52 s, 44.1 kHz stereo.
  - Loudness: mean -24.5 dB, max -2.0 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/loudernoises-334169-sword-clash.mp3`
  - Note: Author's description: "A composite sound made to resemble two blades hitting each other" (cheap condenser microphone).
    Measured: about 0.32 s of clash, then a very quiet tail to 0.52 s.
    The shortest and snappiest parry; the blades are quiet-ish (mean -24.5 dB, max -2 dB).
- **Sword_Clash (7).wav**, by JohnBuhr
  - Page: <https://freesound.org/people/JohnBuhr/sounds/326868/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/326/326868_4077311-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit mono, 100.8 KB.
    Preview: 29220 bytes, 1.17 s, 44.1 kHz mono.
  - Loudness: mean -24.5 dB, max -0.2 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/johnbuhr-326868-sword-clash-7.mp3`
  - Note: Author's description: recorded with an iPod touch; "actually just a couple of large kitchen spatulas clashing together".
    Measured: about 0.27 s of clash, then a quiet ring to 1.17 s.
    A dry clack that reads as a sword clash; mono.
- **shield guard**, by nekoninja
  - Page: <https://freesound.org/people/nekoninja/sounds/370203/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/370/370203_4682356-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 24-bit stereo, 213.1 KB.
    Preview: 20977 bytes, 0.82 s, 44.1 kHz stereo.
  - Loudness: mean -19.0 dB, max -0.1 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/nekoninja-370203-shield-guard.mp3`
  - Note: Author's description: "single guard effect made by Reaper"; tags guard, hit, impact, metal, shield, steel.
    Measured: about 0.74 s of sound, 24-bit stereo, mean -19 dB.
    A metallic shield hit; the most "block" like of the group.
- **magicShield_block.wav**, by rafaelzimrp
  - Page: <https://freesound.org/people/rafaelzimrp/sounds/570853/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/570/570853_12068810-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 48 kHz 32-bit stereo, 848.1 KB.
    Preview: 52560 bytes, 2.23 s, 48 kHz stereo.
  - Loudness: mean -26.8 dB, max -4.4 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/rafaelzimrp-570853-magicshield-block.mp3`
  - Note: Author's description: "Magic shield blocking an attack. Dubbed and edited by me. No need for credits, have fun!"
    Measured: sound to about 1.3 s with a quiet gap and a tail to 2.23 s.
    A magical block with a sparkle, the closest to "your hazard bounces off"; mean -27 dB, max -4 dB.
    The preview is 2.23 s, so trim the tail.
- **Metallic Ting**, by GammaGool
  - Page: <https://freesound.org/people/GammaGool/sounds/728088/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/728/728088_8908475-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 48 kHz 24-bit stereo, 330.6 KB.
    Preview: 22080 bytes, 1.17 s, 48 kHz stereo.
  - Loudness: mean -29.5 dB, max -10.4 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/gammagool-728088-metallic-ting.mp3`
  - Note: Author's description: "Short metallic ting. Edited in audacity, and given a subtle shallow reverb and fast delay to enhance the ringing effect."
    Measured: about 0.37 s of ting, then a quiet ring to 1.17 s.
    Very quiet (mean -29.5 dB, max -10 dB), so it needs gain; a bright "bling" rather than a clash.
    The author asks for a comment, which is not a condition.

#### Coup Fourre (b): triumphant stinger (`LOCAL3/coupfourre/`)

- **Eb Orch Hit Sym 5 Op.67 - I [Beethoven] stab 03**, by astro_denticle
  - Page: <https://freesound.org/people/astro_denticle/sounds/822414/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/822/822414_5338633-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 189.4 KB.
    Preview: 28282 bytes, 1.08 s, 44.1 kHz stereo.
  - Loudness: mean -18.2 dB, max -0.3 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/astro_denticle-822414-orchestra-stab.mp3`
  - Note: Author's description: an orchestra hit in E-flat major, chopped from a CC0 recording of Beethoven's Fifth Symphony by the Davis High School Symphony Orchestra, with normalization and a short fade-out.
    Measured: 1.08 s with no silent gap, max -0.3 dB, mean -18 dB.
    A real orchestral stab, the most "gotcha!" brass-like option; the page says the source recording is CC0.
- **Orchestra Hit DIY**, by modusmogulus
  - Page: <https://freesound.org/people/modusmogulus/sounds/794524/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/794/794524_15956618-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 32-bit stereo, 350.7 KB.
    Preview: 20192 bytes, 1.02 s, 44.1 kHz stereo.
  - Loudness: mean -13.8 dB, max 0.0 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/modusmogulus-794524-orchestra-hit-diy.mp3`
  - Note: Author's description: layers recorded from a 3D-printed Hovalin, a tin whistle, a toy xylophone and a dog whistle.
    Measured: about 0.40 s of sound, then a tail to 1.02 s; loud (mean -14 dB, max 0 dB).
    A quirky, comic orchestra hit; the dog-whistle layer may be sharp.
- **Airhorn**, by jacksonacademyashmore
  - Page: <https://freesound.org/people/jacksonacademyashmore/sounds/414208/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/414/414208_6938106-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 22.05 kHz 16-bit mono, 69.4 KB.
    Preview: 31952 bytes, 1.61 s, 22.05 kHz mono.
  - Loudness: mean -16.8 dB, max -5.0 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/jacksonacademyashmore-414208-airhorn.mp3`
  - Note: Author's description: "A airhorn sound effect. Made in audacity."
    Measured: 1.61 s with no silence at the start or inside; 22.05 kHz mono source, mean -17 dB.
    A plain air horn blast; the loudest and most abrasive of the stingers, and the low sample rate will sound dull; it could grate when repeated.
    A Coup Fourre should be rare, so this may still be acceptable.
- **Rimshot (sweet)**, by Sajmund
  - Page: <https://freesound.org/people/Sajmund/sounds/132418/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/132/132418_2412414-hq.mp3> (200, `audio/mpeg`).
  - Source: AIFF 48 kHz 16-bit stereo, 202.1 KB.
    Preview: 26784 bytes, 1.07 s, 48 kHz stereo.
  - Loudness: mean -29.3 dB, max -0.4 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/sajmund-132418-rimshot-sweet.mp3`
  - Note: Author's description: "Rimshot played on 14\" wood snare with 7a stick"; recorded in Denmark.
    Measured: about 0.26 s of sound, then a ring to 1.07 s; mean -29 dB, max -0.4 dB.
    Play it just after a ta-da for a "ba-dum-tss" joke feel.
- **record_scratch.wav**, by ludvique
  - Page: <https://freesound.org/people/ludvique/sounds/71853/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/71/71853_1062668-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 24-bit stereo, 119.9 KB.
    Preview: 9286 bytes, 0.45 s, 44.1 kHz stereo.
  - Loudness: mean -14.2 dB, max -1.3 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/ludvique-71853-record-scratch.mp3`
  - Note: Author's description: "The sound of a cartridge that is scratched/pressed over the surface of a vinyl record."
    Measured: 0.45 s, no leading silence, mean -14 dB.
    A record scratch to layer just before a fanfare ("wait, what?" then ta-da); on its own it would just sound like a fault.
- **Gotcha.wav**, by TheRobotRob
  - Page: <https://freesound.org/people/TheRobotRob/sounds/515187/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/515/515187_10319188-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 158.4 KB.
    Preview: 25886 bytes, 0.92 s, 44.1 kHz stereo.
  - Loudness: mean -20.4 dB, max -0.2 dB.
    Leading silence 0.09 s.
  - Local: `LOCAL3/coupfourre/therobotrob-515187-gotcha.mp3`
  - Note: Author's description: "Me in as a sarcastic manner as possible saying gotcha." Recorded with a Blue Snowball microphone.
    Measured: 0.92 s, mean -20 dB, max -0.2 dB; an English spoken word.
    A literal "gotcha", with a sarcastic tone; it is a novelty and may not suit a serious game.

#### Coup Fourre (c): cash or score reward (`LOCAL3/coupfourre/`)

- **Purchase Ka-Ching**, by Qvantor
  - Page: <https://freesound.org/people/Qvantor/sounds/878619/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/878/878619_19512113-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 48 kHz 24-bit stereo, 344.5 KB.
    Preview: 31104 bytes, 1.22 s, 48 kHz stereo.
  - Loudness: mean -30.3 dB, max -11.4 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/qvantor-878619-purchase-ka-ching.mp3`
  - Note: Author's description: "a metallic ka and a bright ching of bells, a stylized cash register. For shop purchases, payments and sales."
    Measured: about 0.66 s of sound, then a tail to 1.22 s; quiet (mean -30 dB, max -11 dB), so it needs gain.
    The cleanest "ka-ching" of the three.
- **Cash Register (imitation with toaster and bells)**, by modusmogulus
  - Page: <https://freesound.org/people/modusmogulus/sounds/794903/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/794/794903_15956618-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 24-bit stereo, 364.2 KB.
    Preview: 36214 bytes, 1.41 s, 44.1 kHz stereo.
  - Loudness: mean -20.0 dB, max -0.4 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/modusmogulus-794903-cash-register-imitation.mp3`
  - Note: Author's description: a cash register imitated with a toaster and bells, passed through Maximus in FL Studio, with a quiet layer of paper printer sounds.
    Measured: 1.41 s, sound until 1.34 s; loud (mean -20 dB, max -0.4 dB).
    A convincing cha-ching with some rattle.
- **Cash Register Fake.wav**, by CapsLok
  - Page: <https://freesound.org/people/CapsLok/sounds/184438/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/184/184438_850742-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 24-bit stereo, 569.1 KB.
    Preview: 31686 bytes, 2.20 s, 44.1 kHz stereo.
  - Loudness: mean -31.0 dB, max -4.8 dB.
    Leading silence 0.08 s.
  - Local: `LOCAL3/coupfourre/capslok-184438-cash-register-fake.mp3`
  - Note: Author's description: "not the sound of an actual cash register but the combination of 5 different single sounds": two printer sounds, a box full of rubbish being shaken, a ratchet and a small bell.
    Measured: 2.20 s with 0.08 s of leading silence; quiet (mean -31 dB, max -5 dB).
    Noisier and longer than the others; the ratchet will rattle.

#### Coup Fourre (d): crowd reaction (`LOCAL3/coupfourre/`)

- **Group_Yay_Cheer.wav**, by Stevedrums
  - Page: <https://freesound.org/people/Stevedrums/sounds/393402/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/393/393402_36872-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 32-bit stereo, 667.8 KB.
    Preview: 37413 bytes, 1.91 s, 44.1 kHz stereo.
  - Loudness: mean -9.2 dB, max 0.0 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/stevedrums-393402-group-yay-cheer.mp3`
  - Note: Author's description: "A small group of males yelling Yay!"
    Measured: about 1.54 s of cheer, then a short tail to 1.91 s; very loud (mean -9 dB, max 0 dB), so lower its gain.
    A clear, short group cheer; the cleanest crowd reaction found.
- **Crowd Cheer 4**, by Krizin
  - Page: <https://freesound.org/people/Krizin/sounds/651640/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/651/651640_5315864-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 96 kHz 24-bit stereo, 1019.7 KB.
    Preview: 49440 bytes, 1.80 s, 48 kHz stereo.
  - Loudness: mean -26.8 dB, max -8.5 dB.
    No leading silence.
  - Local: `LOCAL3/coupfourre/krizin-651640-crowd-cheer-4.mp3`
  - Note: Author's description: "Sound of crowd cheering. Friday night football."
    Measured: 1.80 s, no leading silence; 96 kHz source; mean -27 dB, max -8.5 dB.
    A real stadium crowd, so it is noisy and ambient, and the clip starts and ends abruptly; probably needs a fade.

#### Clock ticking: clips of 3 to 6 seconds with one tick per second (`LOCAL3/clock/`)

- **Ticking Clock 05 Sec.wav**, by LilMati
  - Page: <https://freesound.org/people/LilMati/sounds/485407/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/485/485407_6142149-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 861.7 KB.
    Preview: 114051 bytes, 5.00 s, 44.1 kHz stereo.
  - Loudness: mean -39.5 dB, max -9.3 dB.
    Leading silence 0.10 s.
  - Local: `LOCAL3/clock/lilmati-485407-ticking-clock-05-sec.mp3`
  - Note: Author's description: "Ticking Clock", 5.0 s exactly.
    Measured: five ticks at 0 s, 1 s, 2 s, 3 s and 4 s, with alternating strengths (tick, tock).
    It matches the 5-second window one for one.
    The ticks are sparse clicks, so mean loudness is low (mean -39.5 dB) but the peaks reach -9 dB.
    The author asks listeners to star and comment, which is not a condition.
- **Clock Ticking**, by BenjaminNelan
  - Page: <https://freesound.org/people/BenjaminNelan/sounds/321084/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/321/321084_1196020-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 694.4 KB.
    Preview: 96217 bytes, 4.00 s, 44.1 kHz stereo.
  - Loudness: mean -35.3 dB, max -4.2 dB.
    No leading silence.
  - Local: `LOCAL3/clock/benjaminnelan-321084-clock-ticking.mp3`
  - Note: Author's description: "Ticking clock sound effect with slight reverb", pocket watch.
    Measured: four ticks at 0 s, 1 s, 2 s and 3 s in 4.0 s; peaks at -4 dB.
    A clean one-per-second tick with a little room sound; loop it once to cover 5 s.
- **Clock_Tick_Tock_Loop.wav**, by michael_grinnell
  - Page: <https://freesound.org/people/michael_grinnell/sounds/464402/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/464/464402_7372230-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 24-bit stereo, 1.0 MB.
    Preview: 82704 bytes, 4.00 s, 44.1 kHz stereo.
  - Loudness: mean -32.1 dB, max -5.4 dB.
    No leading silence.
  - Local: `LOCAL3/clock/michael_grinnell-464402-clock-tick-tock-loop.mp3`
  - Note: Tags: Clock, Tick, Tock; the title says loop.
    Measured: four ticks at 0 s, 1 s, 2 s and 3 s in 4.0 s; peaks at -5 dB, 24-bit stereo.
    A steady one-per-second clock; loop it once to cover 5 s.
- **Ticking Clock**, by AntumDeluge
  - Page: <https://freesound.org/people/AntumDeluge/sounds/188033/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/188/188033_3403708-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit mono, 315.1 KB.
    Preview: 86613 bytes, 3.66 s, 44.1 kHz mono.
  - Loudness: mean -38.1 dB, max -10.3 dB.
    Leading silence 0.16 s.
  - Local: `LOCAL3/clock/antumdeluge-188033-ticking-clock.mp3`
  - Note: Author's description: "A ticking clock." Tags clicking, tick, tock.
    Measured: four ticks at 0.18 s, 1.18 s, 2.18 s and 3.19 s in 3.66 s, with 0.16 s of leading silence; mono.
    A steady one-per-second tick; peaks at -10 dB.
- **countdown-click.wav**, by Troube
  - Page: <https://freesound.org/people/Troube/sounds/631547/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/631/631547_12843138-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit stereo, 369.6 KB.
    Preview: 47984 bytes, 2.14 s, 44.1 kHz stereo.
  - Loudness: mean -43.7 dB, max -14.4 dB.
    No leading silence.
  - Local: `LOCAL3/clock/troube-631547-countdown-click.mp3`
  - Note: Author's description: "3 second click countdown".
    Measured: three clicks at 0 s, 1 s and 2 s in 2.14 s.
    Quiet (mean -44 dB, max -14 dB), so it needs gain; it is a click, not a clock tick.

#### Clock ticking: short clips and single ticks (`LOCAL3/clock/`)

- **Clock Tick-Tock.wav**, by Lynx_5969
  - Page: <https://freesound.org/people/Lynx_5969/sounds/418896/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/418/418896_7844747-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 44.1 kHz 16-bit mono, 172.5 KB.
    Preview: 14953 bytes, 2.00 s, 44.1 kHz mono.
  - Loudness: mean -31.5 dB, max -0.9 dB.
    No leading silence.
  - Local: `LOCAL3/clock/lynx_5969-418896-clock-tick-tock.mp3`
  - Note: Author's description: "Real battery-powered wall clock ticking sound loop."
    Measured: two ticks, at 0 s and 1.0 s, in 2.0 s; mono, peaks at -1 dB.
    An exact one-second loop of tick and tock, so it can loop for 5 s.
- **clock tick**, by MasterSuite
  - Page: <https://freesound.org/people/MasterSuite/sounds/667397/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/667/667397_14357477-hq.mp3> (200, `audio/mpeg`).
  - Source: MP3 44.1 kHz 165 kbps mono, 40.3 KB.
    Preview: 48422 bytes, 2.00 s, 44.1 kHz mono.
  - Loudness: mean -31.8 dB, max -15.0 dB.
    No leading silence.
  - Local: `LOCAL3/clock/mastersuite-667397-clock-tick.mp3`
  - Note: Author's description: "The tick and the tock of a small modern clock. Used in my game."
    Measured: ticks at 0 s and 0.91 s, then the next tick at 2.0 s, so the pair is not evenly spaced by a second.
    The source is a 165 kbps mp3 (so the preview is a lossy re-encode); peaks are low at -15 dB.
- **Tick Tock**, by StarNinjas37
  - Page: <https://freesound.org/people/StarNinjas37/sounds/547305/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/547/547305_10936067-hq.mp3> (200, `audio/mpeg`).
  - Source: WAV 48 kHz 16-bit stereo, 159.2 KB.
    Preview: 15744 bytes, 0.85 s, 48 kHz stereo.
  - Loudness: mean -17.9 dB, max -0.3 dB.
    No leading silence.
  - Local: `LOCAL3/clock/starninjas37-547305-tick-tock.mp3`
  - Note: Author's description: "A single tick tock sound", made with Chrome Music Lab's Song Maker.
    Measured: a tick at 0.02 s and a tock at 0.69 s in 0.85 s.
    A synthetic tick-tock pair; play it once per second.
- **clock-tick-01.flac**, by pbimal
  - Page: <https://freesound.org/people/pbimal/sounds/534094/>
  - License: Creative Commons 0 (<http://creativecommons.org/publicdomain/zero/1.0/>);
    the page links `publicdomain/zero/1.0` and no `licenses/by` link.
  - Audio: <https://cdn.freesound.org/previews/534/534094_11830391-hq.mp3> (200, `audio/mpeg`).
  - Source: FLAC 44.1 kHz 24-bit stereo, 21.3 KB.
    Preview: 5160 bytes, 0.48 s, 44.1 kHz stereo.
  - Loudness: mean -40.0 dB, max -18.2 dB.
    No leading silence.
  - Local: `LOCAL3/clock/pbimal-534094-clock-tick-01.mp3`
  - Note: Author's description: "A tick of a wall clock"; the author also invites (does not require) a link to published work.
    Measured: 0.48 s, a single tick with 0.10 s of silence before it is over; quiet (max -18 dB).
    A single tick to play once per second (a real wall clock).
### Rejected

Rejected because of the license or the description (the page showed CC0 unless stated):

- "Power Up" by NearTheAtmoshphere, <https://freesound.org/people/NearTheAtmoshphere/sounds/683185/> (1.97 s):
  the description says "(c) 2022 NearTheAtmosphere", which conflicts with the CC0 box.
- "Shooting Star 2" by plasterbrain, <https://freesound.org/people/plasterbrain/sounds/266168/> (1.30 s):
  the description says it tries "to emulate the boilerplate Nintendo shooting star sound".
  I applied one rule to such cases:
  reject a sound that says it copies one named game sound,
  and keep sounds that only name a genre (the Cloud-10 entry above says "games like Super Mario Bros.", which is a comparison, not a copy).
- "orchestra hit 2.wav" by soundslikewillem, <https://freesound.org/people/soundslikewillem/sounds/570804/> (1.81 s):
  described as the "famous orchestra hit" and tagged fairlight and cmi, so it is probably a re-upload of a commercial sample and its origin is unclear.
- "Cash Register" by Plonkapple, <https://freesound.org/people/Plonkapple/sounds/550451/> (2.02 s):
  a recording of a supermarket's checkout jingle, which is someone else's composition.
- "Coins Shower" clips by boynet (for example <https://freesound.org/people/boynet/sounds/877908/>) and other clips tagged GenAI:
  not used, because I could not tell what the generator's terms allow; not downloaded.

Rejected as a poor fit (every page below was read and showed CC0, unless a note says the page was not opened):

- Race start:
  - "Countdown_Signal.wav" by Edise, <https://freesound.org/people/Edise/sounds/566343/> (3.59 s, "kart game"):
    three 861 Hz beeps unevenly spaced (0.92 s, 2.11 s, 3.03 s), no GO beep, and 0.92 s of leading silence.
  - "Beep (ADR countdown)" by Azrael1905, <https://freesound.org/people/Azrael1905/sounds/829273/> (2.99 s):
    three 1 kHz blips of only 80 ms, no GO.
  - "Synthetic Shot Timer" by AnthonyChan0, <https://freesound.org/people/AnthonyChan0/sounds/447761/> (0.40 s):
    a gun-training timer buzzer at 2.35 kHz, which is shrill and has the wrong theme.
  - "Digital Beep" by BismarckBall, <https://freesound.org/people/BismarckBall/sounds/822292/> (0.10 s):
    a 2 kHz sine blip, too short and thin.
  - "Racing Buzzer" by magnuswaker, <https://freesound.org/people/magnuswaker/sounds/641042/> (1.25 s, tagged "3-2-1 GO"):
    only one 0.7 s buzzer at 362 Hz, not a sequence; usable as a GO but pruned; its page also has a donation link.
  - "8-bit Countdown Go" by JapanYoshiTheGamer, <https://freesound.org/people/JapanYoshiTheGamer/sounds/361253/> (0.48 s):
    two equal 658 Hz halves, tagged "NES era"; pruned.
  - "Low beep" by krzysiunet, <https://freesound.org/people/krzysiunet/sounds/428320/> (0.30 s):
    a distorted voice saying "bee[p]", not a tone.
- Ta-da:
  - "levelComplete.mp3" by deleteCookies, <https://freesound.org/people/deleteCookies/sounds/376009/> (1.99 s): a deep voice saying "Level Complete".
  - "Mastodon trumpet" by vintprox, <https://freesound.org/people/vintprox/sounds/854137/> (1.00 s):
    a cartoon elephant call cut from another CC0 fanfare; not a ta-da.
  - "Short Success Sound Glockenspiel Treasure Video Game.mp3" by FunWithSound, <https://freesound.org/people/FunWithSound/sounds/456965/> (2.48 s):
    over the 2 s limit and very quiet (mean -33 dB).
- Power-up:
  - "Sparkling Star 01/02" and "Shooting Star" by LilMati (462095, 462094, 659592): soft ambient shimmers of 2.8 to 3.0 s,
    one over the 3 s limit, and the descriptions ask listeners to leave a comment; pruned.
  - "achievement-sparkle" by SkySpeira, <https://freesound.org/people/SkySpeira/sounds/715067/> (1.76 s): too quiet (mean -44 dB, max -28 dB).
  - "Bonus, power up - ukulele sound" by Tetoszka, <https://freesound.org/people/Tetoszka/sounds/541499/> (1.93 s):
    two versions in one file and very quiet (mean -37 dB).
  - "Troy's Power UP.wav" by T_roy_920 (399885, 0.74 s) and "Twinkle Star Sparkle" by Qvantor (880768, 1.85 s, mean -29 dB):
    CC0 and fine, but near-duplicates of the picks above; pruned.
- Coup Fourre:
  - "CRWDReac_Crowd Gasping In Surprise, Unvoiced, Short" by ShangusBurger, XY and BIN mic versions (763874, 763991; the pack has five mic versions):
    the only gasp clips, but nearly inaudible (mean -47 and -59 dB); I did not download the other three versions.
  - ""OOOH" group of males sound" by jbledger1984, <https://freesound.org/people/jbledger1984/sounds/613179/> (2.53 s):
    "men empathising with someone who has had accident", so the wrong feeling, and over 2.5 s.
  - "Industrial Air Horn" by mcpable, <https://freesound.org/people/mcpable/sounds/131930/> (2.57 s): over the length limit and 0.34 s of leading silence.
  - "Coins Falling" by letmemakeausername, <https://freesound.org/people/letmemakeausername/sounds/702232/> (1.63 s):
    0.57 s of leading silence, a 116 kbps source and very quiet (mean -37 dB).
  - "cashier_02.wav" by rnl, <https://freesound.org/people/rnl/sounds/335093/> (1.77 s): very quiet (mean -41 dB, max -20 dB).
  - "Sword block combo.wav" by ethanchase7744 (440069, 2.04 s), "Sword Clash.wav" by Bird_man (275159, 0.55 s) and "Cartoon Wink Ting" by Qvantor (882268, 1.54 s):
    CC0 and fine, but near-duplicates of the picks above; pruned.
- Clock:
  - "Clock Ticks (Loopable!)" by se2001 (511967) and "clock ticking" by VoxHumanaMusiCurators (627144): the ticks are irregular, not one per second.
  - "tick tock" by keerotic (575561, 1.0 s): four knocks on a tin can per second.
  - "Ticking Timer 05 Sec.wav" by LilMati (487725): about 4.5 ticks per second, a bomb timer rather than a clock.
  - "Clock 05 - Countdown.wav" by basedMedia (548094, 1.88 s): about four ticks per second and the description says only "Random Based sound".
  - "Ticking Clock 60 Sec Hit Mark" by LilMati (349453) and "single-tick.wav" by DeltaCode (668355, 0.08 s computer click): pruned in favor of the real-clock ticks below.
  - "Tick Tock Clock 01" by aglinder (265577): very quiet (max -36 dB), and the description asks for a donation.
  - "18-ClockTicking.wav" by cazadordoblekatana (429112, 6.04 s): quiet (mean -52 dB) and 0.85 s of leading silence.
  - "Ticking" by SxFx (864767, 0.38 s): quiet (max -24 dB).
  - "Ominous Grandfather Clock Pendulum Ticking" by brktkrgll (856170, 8.0 s): too long and tagged GenAI; not downloaded.

Not checked or not reachable:

- OpenGameArt (including the Kenney packs), BigSoundBank, Wikimedia Commons and archive.org were not searched.
- The Freesound search is a text search, so a good sound with poor tags could have been missed.
- No clock that speeds up or ends in a ding or alarm was found;
  the simplest substitute is to loop a one-per-second clock and play a ding from rounds 1 and 2 when the time runs out.

### Recommended picks

None of these has been listened to, so audition all of them.
Several of these are quiet or loud as recorded, so normalize them to a common level.

Race start:

- **Sadiquecat "Race start D4 D5" (845658, 3.36 s):**
  the exact shape of a kart start (three 294 Hz beeps at 0, 1 and 2 s, then a higher 588 Hz GO), clean and short;
  lower its gain, because it is the loudest of the group (mean -8 dB).
- **Pol "S001_Countdown_Signal" (385928, 4.0 s):**
  three 453 Hz beeps then a longer GO of 0.95 s, so the GO clearly lasts longer;
  check that its 2 kHz GO is not too shrill.
- **Home-made sequence:** PaulMorek "Beep_06_low" (330068, 265 Hz) three times, one second apart,
  then stomachache "Countdown Start" (680825, 740 Hz, 1.1 s) as the GO;
  trim the silent tail of the low beep first.
  This gives the one-second spacing without a long clip.
- Pastew (813525) is the gentlest option if the beeps feel harsh, but its 0.9 s tones run together.

Ta-da for a remedy:

- **plasterbrain "Tada Fanfare" (397353 G, 397354 F, 397355 A; about 1.45 s plus tail):**
  sampled brass that is built as a cheerful, resolved ta-da, with no leading silence, in three keys so one can match the other sounds.
- **Yoshicakes77 "Tada!" (850021, 1.92 s):**
  a lighter synth ta-da, the backup if the brass sounds too grand for a frequent event.

Invincibility / power-up:

- **Qvantor "Magic Shield" (880762, 2.92 s):**
  a chord that blooms open with a shimmering hum, the best fit for a permanent shield and clearly different from the ta-da.
- **plasterbrain "8bit Powerup" (464908, 0.87 s):** a short rising chiptune that suits the 8-bit style and will not tire when repeated.
- **Qvantor "8-Bit Level Complete" (878321, 2.29 s):**
  a bigger jingle for the rarer, grander moment; if the safety card needs to feel larger than a remedy, use this.

Coup Fourre:

- **Flavor (a), the parry, fits best.**
  A Coup Fourre is a block, so a short metallic clack says "blocked" at once,
  it differs in tone from the brass ta-da and the shimmering safety sound (so the three cues cannot be confused),
  and at 0.5 to 0.8 s it will not delay the extra draw.
- **Picks:** nekoninja "shield guard" (370203, 0.82 s) or loudernoises "Sword Clash" (334169, 0.52 s).
  For a bit more magic, rafaelzimrp "magicShield_block" (570853, 2.23 s; trim the tail).
- **Layering:** if the 300-point bonus needs its own cue, play modusmogulus "Cash Register" (794903, 1.41 s) or Qvantor "Purchase Ka-Ching" (878619, 1.22 s; needs gain) about 0.3 s after the parry.
- **Flavor (b), the stinger:** astro_denticle's orchestra hit (822414, 1.08 s) is the best "gotcha!", but it shares the brass character of the ta-da;
  the air horn (414208) is the most abrasive, and the record scratch (71853) only works as a layer.
- **Flavor (d), the crowd:** Stevedrums "Group_Yay_Cheer" (393402, 1.91 s) is the cleanest, but it is a cheer, not a surprise; lower its gain.

Clock ticking:

- **LilMati "Ticking Clock 05 Sec" (485407, 5.0 s):**
  five ticks exactly one second apart in exactly 5 seconds, so it matches the answer window without any editing.
- **BenjaminNelan "Clock Ticking" (321084, 4.0 s) or michael_grinnell "Clock_Tick_Tock_Loop" (464402, 4.0 s):**
  clean, steady one-per-second clocks with the strongest peaks (-4 and -5 dB); loop one and cut it at 5 s.
- **Lynx_5969 "Clock Tick-Tock" (418896, 2.0 s):**
  an exact two-tick, one-second-apart loop of a real wall clock, the simplest to repeat once per second.
- For a single tick to schedule yourself, use pbimal "clock-tick-01" (534094, 0.48 s), which is quiet and needs gain,
  or StarNinjas37 "Tick Tock" (547305), a synthetic tick and tock pair.
