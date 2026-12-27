# Music sources

Both tracks are CC0 (public domain dedication) from OpenGameArt and were downloaded on 2026-12-27. Neither author asks for credit, but credit is given anyway.

## battle.mp3 (both waves)

**Chiptune Battle Music** by pmiller. The file used is `battle_music_01-loop.ogg`.

- Source: https://opengameart.org/content/chiptune-battle-music
- License: CC0. The page says "Free to use without attribution."
- Change: converted from OGG to 128 kbps MP3. The music itself is unchanged.
- Loop: the file plays once from 0:00 and then repeats from 0:08.000 to the end (152.000 s). The page says "around 7.5 seconds", and the exact point was found by matching the waveform.

## boss.mp3 (both boss phases)

**JRPG Epic Rock Battle Theme #1** by HydroGene. The files used are `jrpg_battle_intro.mp3` and `jrpg_battle_loop.mp3`.

- Source: https://opengameart.org/content/jrpg-epic-rock-battle-theme-1
- License: CC0. The page says "It's CC0, so no need to credits!"
- Change: the intro and the loop are joined into one file and re-encoded at 128 kbps. The music itself is unchanged.
- Loop: the file plays the 1.62395 s intro once, then repeats from 1.62395 s to the end (115.29288 s). The boss's second form keeps the same track playing.

The title, victory and defeat music and every sound effect are still synthesized in `../audio.js`. If a recording can't load, the synthesized battle or boss theme plays in its place.
