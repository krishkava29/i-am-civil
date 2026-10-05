# NIRMAAN: AI co-host for the opening

A holographic AI anchor for the projector. You host live; each press of a presentation clicker
(or Space) makes NIRMAAN answer with the next line of the script, in a neural voice, with a hologram
that pulses with the voice and karaoke-style captions. After "Roll the film!" the film plays full screen,
and NIRMAAN fades back in when it ends.

Runs offline from a folder. No internet and no installation are needed, only Google Chrome or Microsoft Edge.

## Setting up on the projector laptop

1. Copy this `anchor` folder to the laptop. It must contain `NIRMAAN.html` and the `audio/` folder.
2. Put the film in the same folder, named `CIVIL_ENGINEERING_3D_SHORT.mp4` (or `film.mp4`).
   If it's somewhere else, press **O** on the page and choose it.
3. Double-click `NIRMAAN.html` (opens in Chrome or Edge). Press **F** for fullscreen.
4. Press any key once to arm it. The stage stays dark until NIRMAAN's first line, when the hologram assembles.

Test the speakers before the event. Windows volume and the hall mixer both matter.

## Controls

| Key | Action |
| --- | --- |
| **Space**, **→**, **PageDown**, **Enter**, left click, or the **clicker** | NIRMAAN speaks the next line (ignored while it is still talking, to protect against double-clicks) |
| **Shift + Space** | Skip ahead even while talking |
| **←** / **PageUp** | Step back one line (doesn't speak) |
| **R** | Repeat the last line |
| **S** | Stop talking |
| **1–9** | Quick replies: 1 Thank you! · 2 Absolutely! · 3 Big round of applause! · 4 I could not agree more. · 5 Ha ha! Good one. · 6 That is correct! · 7 So close! · 8 Time is up! · 9 Welcome, welcome! |
| **P** | Play the film now · **Esc** stops it and returns to NIRMAAN |
| **O** | Choose the film file |
| **B** | Fade to black and back |
| **H** | Operator panel: the whole script with the next line highlighted (hide it before the audience sees it) |
| **F** | Fullscreen |

## Cue sheet (print this for the host)

| # | Who | Line |
| --- | --- | --- |
| 1 | **YOU** | Good morning everyone, and welcome to the MSBTE Civil Engineering Quiz! Today I'm not alone on this stage… Nirmaan, are you there? |
| | *click* | |
| 2 | NIRMAAN | Namaste, everyone! Good morning! I am Nirmaan, your A.I. co-host for today. It is wonderful to see so many future engineers in one room. *(hologram assembles)* |
| 3 | **YOU** | Nirmaan, tell everyone what your name means. |
| | *click* | |
| 4 | NIRMAAN | Nirmaan means creation. And that is exactly what civil engineers do. The road you travelled on this morning, the hall you are sitting in right now: someone designed it, and someone built it. |
| 5 | **YOU** | So you must be an expert in civil engineering? |
| | *click* | |
| 6 | NIRMAAN | Well… I have read about every bridge, dam and tower humanity has ever built. But I have never lifted a single brick. A.I. can calculate. Engineers create. |
| 7 | **YOU** | *(audience laughs)* Fair enough! So what's happening today? |
| | *click* | |
| 8 | NIRMAAN | Today we have a quiz that travels all the way from ancient Indian engineering to modern technology. But before that, we have prepared a short film for you. A journey from Krishna's Dwarka… to A.I. |
| 9 | **YOU** | Before we begin, let's welcome our chief guest… *(introduce guests)* |
| | *click* | |
| 10 | NIRMAAN | A very warm welcome to our respected guests. Your presence inspires every future engineer in this hall. |
| 11 | **YOU** | Nirmaan, any advice for our participants? |
| | *click* | |
| 12 | NIRMAAN | Trust your basics, read every question twice, and remember: great engineers are not the ones who never make mistakes. They are the ones who learn from them. All the best to every team! |
| 13 | **YOU** | Thank you, Nirmaan. Lights down, please… let's begin. |
| | *click* | |
| 14 | NIRMAAN | Ladies and gentlemen… from Krishna's Dwarka… to A.I. Roll the film! → *the film plays automatically* |
| 15 | **YOU** | *(after the film)* What a journey! Nirmaan, what did you think? |
| | *click* | |
| 16 | NIRMAAN | Every time I watch it, I learn something new. Now it is your turn to show what you know. Let the quiz begin! |

Lines run 5–13 seconds. Wait for NIRMAAN to finish before you speak; the blue dot next to its name glows while it talks.

## Changing the script, name or voice

Edit `script.json` (lines, quick replies, the name, the `voice`, and the pronunciation of names), then:

```bash
pip install -r ../cinematic3d/requirements.txt   # once
npm install                                       # once
python3 build_voice.py   # re-speaks changed lines into audio/
node build.mjs           # rebuilds NIRMAAN.html
```

Voices: `af_heart` (default, female), `af_bella`, `bf_emma` (British female), `am_michael` (the film's male narrator),
`bm_george` (British male), and others from the Kokoro voice list.

| File | Role |
| --- | --- |
| `NIRMAAN.html` | The finished page (three.js, fonts and code bundled in). |
| `audio/*.mp3` | One clip per line. |
| `script.json` | Everything NIRMAAN says. |
| `build_voice.py` | Offline neural voice (Kokoro, shared with the film project) + loudness envelopes for the animation. |
| `src/app.js` | The hologram, captions, controls and film hand-off. |
| `build.mjs` | Bundles it all into `NIRMAAN.html`. |
