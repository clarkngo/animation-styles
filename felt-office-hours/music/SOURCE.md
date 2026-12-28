# Music source

`vibes-of-innocence.mp3` is **Vibes of Innocence** by Tsorthan Grove.

- Source: https://opengameart.org/content/vibes-of-innocence
- License: CC0. The page says "CC0 / Public Domain. No Rights Reserved. Free to use, no attribution required."
- Downloaded 2026-12-27 as `vibes_of_innocence.flac`.
- Changes:
  - Trimmed the silence: 0.003 s from the start and 5.536 s from the end.
  - Crossfaded the last 2 s into the first 2 s so the end flows into the start. This smooths over the track's own ending when it loops.
  - Encoded as 112 kbps MP3. Apart from these changes the music is unchanged.
- Loop: The page loops the whole 137.039274 s file.
- Playback: The page has a "♪ Music" button (from ../lib/bgm.js). Music stays off until it is turned on, and that choice is shared across the prototypes. The playback volume is 0.592. It is kept low so the narration stays clear.
