# NIRMAAN: AI co-anchor for the inauguration

A holographic AI co-anchor for the projector, hosting alongside Ashwini. One press of a presentation clicker
(or Space) makes NIRMAAN deliver its next speech, in a neural voice, with a hologram
that pulses with the voice and karaoke-style captions. Press **P** at any point to play the film full screen;
NIRMAAN fades back in when it ends.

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
| **Space**, **→**, **PageDown**, **Enter**, left click, or the **clicker** | NIRMAAN starts its next speech (ignored while it is talking, so a double-click can't cut it off) |
| **Shift + Space** | Skip to the next paragraph immediately |
| **←** / **PageUp** | Step back one line (doesn't speak) |
| **R** | Repeat the last line |
| **S** | Pause the speech (next click resumes from the next paragraph) |
| **1–9** | Quick replies: 1 Thank you! · 2 Thank you, Ashwini! · 3 A big round of applause, please! · 4 Over to you, Ashwini! · 5 Absolutely! · 6 I could not agree more. · 7 Welcome, welcome! · 8 That is correct! Well done! · 9 Time is up! |
| **P** | Play the film now · **Esc** stops it and returns to NIRMAAN |
| **O** | Choose the film file |
| **B** | Fade to black and back |
| **H** | Operator panel: the whole script with the next line highlighted (hide it before the audience sees it) |
| **F** | Fullscreen |

## Cue sheet (print this for the host)

One click starts each of NIRMAAN's two speeches; its paragraphs then play on their own with short pauses.
Press **S** to pause a speech (the next click resumes it). The blue dot next to the name glows while NIRMAAN talks.

| Who | What happens |
| --- | --- |
| **ASHWINI** | opens the ceremony and introduces NIRMAAN, the AI co-anchor. |
| *click* | **NIRMAAN: Welcome speech** (about 1 min 40 s) |
| NIRMAAN | Hello, Ashwini! Thank you for that wonderful introduction. It's a pleasure to be your co-anchor today, and I'm excited to be a part of this incredible MSBTE Civil Engineering Quiz Competition, where knowledge, technology, innovation, and the spirit of healthy competition come together. |
| NIRMAAN | And now, coming back to the occasion that has brought us all together… |
| NIRMAAN | Today, we have gathered here for the Inauguration Ceremony of the MSBTE Civil Engineering Quiz Competition, sponsored by the Maharashtra State Board of Technical Education and organized by the Department of Civil Engineering, Guru Gobind Singh Polytechnic, Nashik. |
| NIRMAAN | This event provides an opportunity to enhance knowledge, exchange ideas, develop skills, and experience the joy of healthy competition. |
| NIRMAAN | With great enthusiasm, and with immense pleasure, I extend my heartfelt welcome to all our Honourable Dignitaries, Esteemed Guests, Eminent Resource Persons, Respected Faculty Members, and Dear Participants. |
| NIRMAAN | Your presence adds great value and energy to this occasion. |
| NIRMAAN | Once again, a very warm and hearty welcome to each and every one of you to the MSBTE Civil Engineering Quiz Competition. |
| NIRMAAN | So, let's put our knowledge to the test, challenge our minds, embrace technology, and celebrate the ever-evolving spirit of Civil Engineering. |
| NIRMAAN | Let the journey of knowledge, innovation, and engineering excellence begin! |
| NIRMAAN | And now, I hand over the proceedings to my co-anchor, Ashwini, to take us forward. |
| **ASHWINI** | continues the programme, then invites NIRMAAN to present the institution. |
| *click* | **NIRMAAN: Our institution speech** (about 2 min 50 s) |
| NIRMAAN | Thank you, Ashwini. |
| NIRMAAN | It is my privilege to take you through the inspiring journey and rich legacy of Guru Gobind Singh Polytechnic. |
| NIRMAAN | Guru Gobind Singh Polytechnic is run by the Guru Gobind Singh Foundation, established in 1978 by prominent Punjabi residents of Nashik, inspired by the values of the great Saint-Soldier and the tenth Guru of Sikhism, Guru Gobind Singh Ji. |
| NIRMAAN | Our institution has always believed that education is not only about knowledge, but also about nurturing character, values, discipline, and responsibility. |
| NIRMAAN | The growth and success of our institution have been guided by our visionary leadership and distinguished Management Committee, whose continuous support and commitment have helped us achieve new milestones in education. |
| NIRMAAN | Under the valuable guidance of our respected Principal, we continue to move forward with a strong focus on academic excellence, technical education, innovation, and the overall development of our students. |
| NIRMAAN | We are equally proud of our team of highly qualified and dedicated faculty members, who work tirelessly to shape young minds and prepare our students for successful professional careers. |
| NIRMAAN | Our commitment to quality and innovation has also been recognized through AICTE initiatives and achievements, along with a 4-Star rating under the Institution's Innovation Council, I I C, reflecting our efforts towards fostering innovation, creativity, and an entrepreneurial mindset among our students. |
| NIRMAAN | With state-of-the-art laboratories, a well-equipped library, modern learning resources, and a vibrant academic environment, our institution provides students with the platform to learn, explore, experiment, and innovate. |
| NIRMAAN | This year is particularly special as we proudly celebrate 25 glorious years of excellence — our Silver Jubilee. |
| NIRMAAN | And today, the organization of the MSBTE Civil Engineering Quiz Competition adds yet another feather to our cap, further reflecting our commitment to technical learning, innovation, and healthy competition. |
| NIRMAAN | From strong foundations to greater heights — Guru Gobind Singh Polytechnic continues to build excellence. |
| NIRMAAN | Thank you, everyone. |
| NIRMAAN | And now, I hand over the proceedings to my co-anchor, Ashwini, to take us forward. Over to you, Ashwini! |
| **ASHWINI** | takes the proceedings forward. |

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
