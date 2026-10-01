# I AM CIVIL — From Cave to AI

A 1080p, 30 fps film (~13 min) of the *I AM CIVIL* script, built entirely in code: kinetic
typography over line-art "blueprint" illustrations that draw themselves in sync with the words,
plus an original synthesised score cut to the same beat grid.

The finished film is `I_AM_CIVIL.mp4`.

## Rebuild

Needs Node 18+, Python 3 with `numpy` + `scipy`, and `ffmpeg`.

```bash
cd video
./build.sh                 # whole film → out/I_AM_CIVIL.mp4
./build.sh --from=40 --to=110   # just a time range (seconds)
node render.mjs --preview 12,40.5,300   # PNG stills in out/preview/
```

## How it fits together

| File | Role |
| --- | --- |
| `script.txt` | The script, verbatim. Edit this and rebuild to change the words. |
| `timeline.mjs` | Splits the script into cards and chapter titles and gives each line a beat-quantised time (100 BPM). A paragraph that doesn't end in `.`, `?` or `!` runs on into the next one on the same card. |
| `scenes.mjs` | One illustration per chapter. Elements appear when the line naming them comes up, e.g. the dam draws on "DAMS.", the Statue of Unity on "STATUE OF UNITY 182 METRES.". |
| `render.mjs` | Background, scenes, typography, ffmpeg encoding, and parallel workers. |
| `music.py` | The score: pads, bass, ostinato, percussion, impacts on chapter cards, a near-silent "THE SILENCE", and a D-major lift on "YES." |
| `fonts/` | Cinzel, Playfair Display and Plus Jakarta Sans (SIL Open Font License), the same fonts as the inauguration app. |

To use your own music or a recorded voice-over instead of the synthesised score, replace
`out/music.wav` after `python3 music.py` runs (or mux it in afterwards with ffmpeg).
