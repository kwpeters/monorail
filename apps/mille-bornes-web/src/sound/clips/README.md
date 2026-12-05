# Sound clips

Twenty-seven CC0 sounds,
one mono MP3 each (44.1 kHz, `libmp3lame -q:a 5`).
`CREDITS.md` names the author and source page of each.
`../clips.mts` lists them and gives their URLs and gains.

The originals are in `plans/2026-12-04_cc0-sounds-mockup/audio/` (not committed).
Each clip was made once from its original, from the repository root, with these steps.

## Level

Each clip's peak is brought to about -3 dBFS.
First measure the peak after the mono and 44.1 kHz conversion:

```sh
ffmpeg -hide_banner -nostats -i SOURCE \
  -af "aformat=channel_layouts=mono,aresample=44100,volumedetect" -f null -
```

Then encode with `volume=<-3 - max_volume>dB`:

```sh
ffmpeg -y -i SOURCE \
  -af "aformat=channel_layouts=mono,aresample=44100,volume=<dB>dB" \
  -c:a libmp3lame -q:a 5 NAME.mp3
```

The MP3 encoder can overshoot the filter's peak by up to about 2 dB.
So the encoded file's `max_volume` was measured too,
and the encode repeated with `<dB>` corrected by the difference, up to three times.

## `sputter`

Cut to 1.5 s with a fade-out on the last 80 ms.
The peak was measured on the cut part.

```sh
ffmpeg -y -i SOURCE \
  -af "aformat=channel_layouts=mono,aresample=44100,volume=<dB>dB,afade=t=out:st=1.42:d=0.08" \
  -t 1.5 -c:a libmp3lame -q:a 5 sputter.mp3
```

## `clock`

Exactly 4.000 s, with a 5 ms fade at each end so that looping does not click.

```sh
ffmpeg -y -i SOURCE \
  -af "aformat=channel_layouts=mono,aresample=44100,volume=<dB>dB,afade=t=in:st=0:d=0.005,afade=t=out:st=3.995:d=0.005" \
  -t 4.000 -c:a libmp3lame -q:a 5 clock.mp3
```

The loop was checked by joining the clip to itself:

```sh
ffmpeg -y -i clock.mp3 -i clock.mp3 -filter_complex "concat=n=2:v=0:a=1" \
  -ac 1 -ar 44100 -f s16le join.raw
```

The tick onsets in the 8 s result were 0.021 s, 1.021 s and so on,
every 1.000 s,
including across the join at 4 s.
