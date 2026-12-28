# Music source

`toy-soldiers.mp3` is **Toy Soldiers** by Zane Little Music.

- Source: https://opengameart.org/content/toy-soldiers
- License: CC0.
- Downloaded 2026-12-27 as `toy_soldiers.ogg`.
- Changes:
  - Trimmed the silence: 0.001 s from the start and 1.218 s from the end.
  - Crossfaded the last 1 s into the first 1 s so the end flows into the start. This smooths over the track's own ending when it loops.
  - Encoded as 112 kbps MP3. Apart from these changes the music is unchanged.
- Loop: The page loops the whole 152.017279 s file.
- Playback: The page has a "♪ Music" button (from ../lib/bgm.js). Music stays off until it is turned on, and that choice is shared across the prototypes. The playback volume is 0.403.
