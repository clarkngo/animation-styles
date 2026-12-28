# Music source

`machines.mp3` is **Machines** by Tsorthan Grove.

- Source: https://opengameart.org/content/machines
- License: CC0, the only license listed on the page.
- Downloaded 2026-12-27 as `machines_loop.flac`, the loop version the author provides (the page also has a 88.8 s full version, `machines.flac`).
- Changes:
  - Resampled from 48 kHz to 44.1 kHz.
  - Crossfaded the last 20 ms into the first 20 ms to smooth a small jump where the loop's end meets its start.
  - Encoded as 112 kbps MP3. Apart from these changes the music is unchanged.
- Loop: The page loops the whole 76.779524 s file.
- Playback: The page has a "♪ Music" button (from ../lib/bgm.js). Music stays off until it is turned on, and that choice is shared across the prototypes. The playback volume is 0.35, a little lower than the other prototypes so the 15 ppm alarm horn stays clear. The page's own Effects button controls the synthesized hum and alarm separately.
