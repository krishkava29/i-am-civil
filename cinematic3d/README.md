# Civil Engineering — From Krishna's Dwarka to AI (3D cinematic film)

A 1920×1080, 60 fps cinematic film (~5:17) for the MSBTE Civil Engineering Quiz. Everything is made in
code: real-time 3D scenes (Three.js) rendered frame by frame in headless Chromium, a neural voice-over
(Kokoro-82M, offline), and an original synthesised trailer score cut to the voice.

The finished film (1080p, 60 fps, 5:17, 420 MB) is in `film/`, split into 5 parts to fit GitHub's 100 MB limit. Double-click `film/JOIN_WINDOWS.bat` to rebuild `CIVIL_ENGINEERING_3D.mp4`.

## Rebuild

Needs Node 22+, Python 3.11+ and `ffmpeg`. Chromium comes from Playwright (`CHROME=/path/to/chrome` to override).

```bash
./build.sh                                  # voice → score → frames → CIVIL_ENGINEERING_3D.mp4
node render.mjs --scene=konark --at=0.2,0.8 # stills of one shot (fractions or seconds) → out/preview/
node render.mjs --preview=12,40.5           # stills at film timestamps
node render.mjs --from=60 --to=90           # re-render a range (10 s chunks are cached in out/chunks)
```

A full render runs at about 1–2.5 s per frame on CPU (SwiftShader WebGL), so 2–4 hours. It can be resumed:
finished chunks are kept, so delete `out/chunks/c_XXXX.mp4` for any chunk whose scene you change.

## How it fits together

| File | Role |
| --- | --- |
| `script.json` | The narration, shot by shot: scene, lines, pauses, transitions, per-line speed, and pronunciations for Indian names (IPA). Edit and rebuild to change words or pacing. |
| `vo.py` | Speaks every line with Kokoro (model + voices are fetched from npm into `.models/`) and lays them end to end → `out/vo.wav` + `out/timeline.json`. Everything else is cut to these timings. |
| `score.py` | Synthesised score (drones, choir/string pads, braams, taiko, risers, whooshes, ostinato, piano, glitches) arranged per shot, then mixed under the voice with ducking → `out/mix.wav`. |
| `render.mjs` | Static server + headless Chromium; grabs each frame, encodes 10 s chunks with ffmpeg, concatenates and muxes the soundtrack (loudness-normalised to −14 LUFS). |
| `web/film.js` | Engine: builds each shot's scene on demand, bloom + cinematic grade, 2.39:1 letterbox, film grain, flash/whip/dip/glitch transitions, subtitles. |
| `web/kit.js` | Toolkit shared by all scenes: physical sky, reflective ocean, terrain, particles, 3D text, temple spires, procedural night-city windows, traffic light trails, cranes, people, drones… |
| `web/ui.js` | Cinematic typography: subtitles, documentary location cards, gold titles, HUD captions. |
| `web/scenes/*.js` | One module per shot (cosmos, dwarka, harappa, konark, jagannath, somnath, kedarnath, fort, evolution, mega, atalsetu, metro, chenab, ataltunnel, unity, green, digital, dreams, mother, rooftop, title, quiz, endcard). |

To use a recorded human voice-over instead, replace `out/vo.wav` (keeping the timing) and run `python3 score.py`
and the final mux again, or change the timings in `script.json` and rebuild.
