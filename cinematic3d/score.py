"""Original trailer-style score, synthesised from scratch and cut to out/timeline.json:
drones, string/choir pads, braams, taiko, risers, whooshes, ostinato, piano and glitches.
Then mixes the voice-over on top with sidechain ducking.

Writes out/score.wav (music only) and out/mix.wav (final soundtrack).
"""
import json
import os

import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
SR = 48000
rng = np.random.default_rng(7)

TL = json.load(open(os.path.join(OUT, 'timeline.json')))
DUR = TL['duration']
N = int(DUR * SR) + SR * 4
L = np.zeros(N)
R = np.zeros(N)


def hz(note):
    """'D2' / 'A#3' -> frequency."""
    names = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
    n, o = note[:-1], int(note[-1])
    return 440.0 * 2 ** ((names[n] + 12 * (o + 1) - 69) / 12)


def lp(x, f, order=2):
    return sosfilt(butter(order, min(f, SR * 0.45), 'low', fs=SR, output='sos'), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def env(n, a, r, sustain=1.0):
    """Attack / release envelope in samples-length n."""
    e = np.full(n, sustain)
    ai = max(1, int(a * SR))
    ri = max(1, int(r * SR))
    e[:ai] = np.linspace(0, sustain, ai)[:n]
    if ri < n:
        e[-ri:] *= np.linspace(1, 0, ri)
    return e


def add(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i < 0:
        sig = sig[-i:]
        i = 0
    sig = sig[:N - i]
    lg = np.cos((pan + 1) * np.pi / 4) * gain
    rg = np.sin((pan + 1) * np.pi / 4) * gain
    L[i:i + len(sig)] += sig * lg
    R[i:i + len(sig)] += sig * rg


def saw(f, n, phase=None):
    t = np.arange(n) / SR
    p = rng.random() if phase is None else phase
    return 2 * ((f * t + p) % 1.0) - 1


def supersaw(f, n, voices=7, detune=0.012):
    out = np.zeros(n)
    for k in range(voices):
        d = 1 + detune * (k - (voices - 1) / 2) / ((voices - 1) / 2)
        out += saw(f * d, n)
    return out / voices


def noise(n):
    return rng.standard_normal(n)


# ---------------------------------------------------------------- instruments
def pad(notes, t, dur, gain, bright=1800, attack=1.6, release=2.2, choir=False):
    n = int((dur + release) * SR)
    sig = np.zeros(n)
    for note in notes:
        sig += supersaw(hz(note), n, detune=0.008 if choir else 0.014)
    sig = lp(sig, bright)
    if choir:  # crude 'aah' formants
        sig = 0.6 * bp(sig, 650, 1100) + 0.5 * bp(sig, 250, 450) + 0.25 * bp(sig, 2400, 3000)
        sig *= 2.2
    vib = 1 + 0.15 * np.sin(2 * np.pi * 0.23 * np.arange(n) / SR + rng.random() * 6)
    sig *= env(n, attack, release) * vib / max(1, len(notes)) ** 0.5
    add(sig, t, gain, pan=-0.35)
    add(np.roll(sig, int(0.013 * SR)), t, gain, pan=0.35)


def drone(note, t, dur, gain):
    n = int(dur * SR)
    f = hz(note)
    tt = np.arange(n) / SR
    sig = np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * f * 2 * tt + 0.3) + 0.25 * np.tanh(3 * np.sin(2 * np.pi * f * tt))
    sig *= env(n, 2.0, 2.0) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.07 * tt))
    add(sig, t, gain)


def braam(t, root='D1', gain=0.5, dur=4.5):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    sig = np.zeros(n)
    for mult in (1, 1.5, 2, 3):
        sig += supersaw(hz(root) * mult, n, voices=5, detune=0.02) / mult ** 0.6
    cut = 180 + 2600 * np.exp(-tt * 1.2) * (1 - np.exp(-tt * 30))
    # time-varying lowpass approximated by blending three static filters
    a = lp(sig, 300)
    b = lp(sig, 1200)
    c = lp(sig, 3200)
    w = np.clip((cut - 300) / 2900, 0, 1)
    sig = np.where(w < 0.33, a + (b - a) * (w / 0.33), b + (c - b) * np.clip((w - 0.33) / 0.67, 0, 1))
    sig = np.tanh(2.5 * sig) * env(n, 0.02, 2.5)
    sub = np.sin(2 * np.pi * hz(root) * tt) * np.exp(-tt * 0.8)
    add(sig + 0.8 * sub, t, gain)


def taiko(t, gain=0.6, pitch=1.0, pan=0.0):
    n = int(1.4 * SR)
    tt = np.arange(n) / SR
    f = (55 + 90 * np.exp(-tt * 25)) * pitch
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 5)
    skin = lp(noise(n), 2200) * np.exp(-tt * 28) * 0.6
    add(np.tanh(1.8 * (body + skin)), t, gain, pan)


def hit(t, gain=0.9):
    """Trailer impact: taiko stack + sub drop + noise crash."""
    taiko(t, gain * 0.8, 0.8)
    taiko(t + 0.004, gain * 0.5, 1.3, -0.4)
    taiko(t + 0.008, gain * 0.5, 1.15, 0.4)
    n = int(4.0 * SR)
    tt = np.arange(n) / SR
    sub = np.sin(2 * np.pi * np.cumsum(30 + 50 * np.exp(-tt * 3)) / SR) * np.exp(-tt * 1.1)
    crash = hp(noise(n), 3000) * np.exp(-tt * 1.8) * 0.18
    add(sub * 1.1 + crash, t, gain)


def riser(t_end, dur, gain=0.35):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    k = tt / dur
    nz = noise(n)
    sig = 0.6 * bp(nz, 300, 900) * (1 - k) + 0.9 * bp(nz, 1500, 7000) * k
    f = 80 * 2 ** (k * 4)
    sig += 0.35 * np.sin(2 * np.pi * np.cumsum(f) / SR)
    sig *= k ** 2.2
    add(sig, t_end - dur, gain)


def whoosh(t, gain=0.4, dur=0.9):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    shape = np.sin(np.pi * tt / dur) ** 2
    sig = bp(noise(n), 400, 5000) * shape
    pan_curve = np.linspace(-0.8, 0.8, n)
    i = int((t - dur / 2) * SR)
    if i < 0:
        return
    m = min(n, N - i)
    L[i:i + m] += sig[:m] * gain * np.cos((pan_curve[:m] + 1) * np.pi / 4)
    R[i:i + m] += sig[:m] * gain * np.sin((pan_curve[:m] + 1) * np.pi / 4)


def glitch(t, gain=0.3):
    for k in range(9):
        n = int(rng.uniform(0.02, 0.07) * SR)
        f = rng.choice([220, 440, 880, 1760, 3520])
        sig = np.sign(np.sin(2 * np.pi * f * np.arange(n) / SR)) * 0.5 + noise(n) * 0.3
        add(sig * env(n, 0.002, 0.01), t + k * 0.035, gain, pan=rng.uniform(-0.7, 0.7))


def piano(note, t, gain=0.25, dur=3.5, pan=0.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    f = hz(note)
    sig = sum(np.sin(2 * np.pi * f * h * tt * (1 + 0.0004 * h * h)) * np.exp(-tt * (1.2 + h * 0.9)) / h ** 1.3
              for h in range(1, 8))
    sig *= 1 - np.exp(-tt * 400)
    add(sig, t, gain, pan)


def pluck(note, t, gain=0.15, pan=0.0):
    n = int(1.2 * SR)
    tt = np.arange(n) / SR
    sig = lp(saw(hz(note), n), 2500) * np.exp(-tt * 6)
    add(sig, t, gain, pan)


def ostinato(notes, t0, t1, bpm, gain=0.12, sub=4, bright=2400):
    step = 60 / bpm / sub
    k = 0
    t = t0
    while t < t1:
        note = notes[k % len(notes)]
        n = int(step * 0.9 * SR)
        sig = lp(supersaw(hz(note), n, voices=3, detune=0.01), bright) * env(n, 0.004, step * 0.6)
        acc = 1.0 if k % sub == 0 else 0.65
        add(sig, t, gain * acc, pan=0.3 if k % 2 else -0.3)
        t += step
        k += 1


def tick(t, gain=0.12):
    n = int(0.05 * SR)
    sig = hp(noise(n), 4000) * np.exp(-np.arange(n) / SR * 120)
    add(sig, t, gain)


def chime(t, gain=0.2):
    for k, note in enumerate(['D6', 'F#6', 'A6', 'D7', 'A6', 'F#6', 'D7']):
        piano(note, t + k * 0.07, gain * 0.6, 2.5, pan=np.sin(k))


def drum_pattern(t0, t1, bpm, pattern, gain=0.4):
    """pattern: list of (beat_offset, pitch, accent) in a bar of 4 beats."""
    beat = 60 / bpm
    t = t0
    while t < t1 - 0.2:
        for off, pitch, acc in pattern:
            if t + off * beat < t1:
                taiko(t + off * beat, gain * acc, pitch, pan=rng.uniform(-0.3, 0.3))
        t += 4 * beat


# ---------------------------------------------------------------- arrangement
SHOT = {s['scene']: s for s in TL['shots']}


def span(scene):
    s = SHOT[scene]
    return s['start'], s['end']


def chords(seq, t0, t1, gain, **kw):
    step = (t1 - t0) / len(seq)
    for k, c in enumerate(seq):
        pad(c, t0 + k * step, step + 0.4, gain, **kw)


Dm, Bb, F, C, Gm, A = (['D3', 'F3', 'A3', 'D4'], ['A#2', 'D3', 'F3', 'A#3'], ['F3', 'A3', 'C4', 'F4'],
                       ['C3', 'E3', 'G3', 'C4'], ['G2', 'A#2', 'D3', 'G3'], ['A2', 'C#3', 'E3', 'A3'])
D, G, Am, Bm, Em = (['D3', 'F#3', 'A3', 'D4'], ['G2', 'B2', 'D3', 'G3'], ['A2', 'C3', 'E3', 'A3'],
                    ['B2', 'D3', 'F#3', 'B3'], ['E3', 'G3', 'B3', 'E4'])
AM = ['A2', 'C#3', 'E3', 'A3']

# Opening: cosmos → Dwarka
a, b = span('cosmos')
drone('D1', a, b - a + 3, 0.16)
chords([Dm, Bb], a, b, 0.11, choir=True, bright=1400, attack=3.0)
riser(b, 4.0, 0.22)
a, b = span('dwarka')
braam(a, 'D1', 0.42)
hit(a, 0.6)
chords([Dm, F], a, b, 0.12, choir=True, bright=2200)
drone('D1', a, b - a + 2, 0.12)

# Harappa: earthy, hand drums
a, b = span('harappa')
drone('A0', a, b - a + 2, 0.12)
chords([Dm, C, Bb, A], a, b, 0.08, bright=1300)
drum_pattern(a + 1.0, b - 0.5, 92, [(0, 1.6, 0.5), (1.5, 2.0, 0.3), (2, 1.6, 0.4), (3, 2.2, 0.25), (3.5, 2.0, 0.3)], 0.35)

# Monuments: rising tension through four whips
a, b = span('konark')
braam(a, 'D1', 0.38)
hit(a, 0.5)
_, e = span('kedarnath')
chords([Dm, Bb, F, C, Gm, A], a, e, 0.1, bright=2000)
ostinato(['D4', 'A3', 'F4', 'A3'], span('jagannath')[0], e, 92, 0.05, sub=2)
for sc in ('jagannath', 'somnath', 'kedarnath'):
    whoosh(span(sc)[0], 0.32)
    taiko(span(sc)[0], 0.4, 0.9)
drone('D1', a, e - a + 2, 0.12)

# Forts: war drums
a, b = span('fort')
braam(a, 'G0', 0.4)
hit(a, 0.6)
chords([Gm, Dm, Bb, A], a, b, 0.1, bright=1800)
drum_pattern(a + 0.5, b, 92, [(0, 1.0, 1.0), (0.75, 1.3, 0.4), (1, 1.0, 0.7), (2, 1.0, 1.0), (2.5, 1.4, 0.5), (3, 1.2, 0.8), (3.5, 1.4, 0.5)], 0.42)
drone('G0', a, b - a + 1, 0.14)

# Evolution: clockwork pulse
a, b = span('evolution')
hit(a, 0.5)
t = a
while t < b:
    tick(t, 0.14)
    t += 60 / 92 / 2
chords([Dm, Bb, C], a, b, 0.09, bright=1600)
for line in SHOT['evolution']['lines'][1:]:
    taiko(line['start'], 0.45, 1.1)

# Mega structures: full ostinato build into India
a, b = span('mega')
braam(a, 'D1', 0.36)
hit(a, 0.6)
_, e = span('unity')
ostinato(['D3', 'D4', 'A3', 'D4', 'F3', 'D4', 'A3', 'D4'], a, e - 1.0, 92, 0.08, sub=4)
chords([Dm, Bb, F, C], a, b, 0.11, bright=2600)
drum_pattern(a, b, 92, [(0, 1.0, 1.0), (1, 1.4, 0.5), (2, 1.0, 0.9), (2.5, 1.2, 0.5), (3, 1.4, 0.6), (3.5, 1.2, 0.6)], 0.4)
for line in SHOT['mega']['lines']:
    taiko(line['start'], 0.35, 0.95)

a, _ = span('atalsetu')
hit(a, 0.65)
braam(a, 'A#0', 0.4)
chords([Bb, F, C, Dm, Bb, F, C, A], a, e, 0.12, bright=3000)
drum_pattern(a + 0.4, e - 1.2, 92, [(0, 1.0, 1.0), (0.5, 1.3, 0.4), (1, 1.1, 0.7), (2, 1.0, 1.0), (2.5, 1.3, 0.4), (3, 1.1, 0.8), (3.5, 1.5, 0.5), (3.75, 1.5, 0.5)], 0.42)
for sc in ('metro', 'chenab', 'ataltunnel'):
    whoosh(span(sc)[0], 0.35)
    taiko(span(sc)[0], 0.5, 0.85)
ua, ub = span('unity')
riser(ua, 2.5, 0.3)
hit(ua, 1.0)
braam(ua, 'D1', 0.5, 6)
drone('D1', ua, ub - ua + 3, 0.14)

# Green: the key lifts to major, lighter textures
a, b = span('green')
chords([F, C, Dm, Bb, F, C, Bb, C], a, b, 0.1, bright=2400)
t = a + 0.5
notes = ['F4', 'A4', 'C5', 'A4', 'G4', 'C5', 'E5', 'C5']
k = 0
while t < b - 0.5:
    pluck(notes[k % 8], t, 0.11, pan=0.4 * np.sin(k))
    t += 60 / 92 / 2
    k += 1

# Digital: electronic arpeggio and glitches
a, b = span('digital')
glitch(a, 0.3)
chords([Dm, Bb, F, C], a, b, 0.08, bright=1500)
ostinato(['D5', 'A4', 'F4', 'A4', 'D5', 'C5', 'A4', 'F4'], a + 0.3, b - 0.3, 92, 0.05, sub=4, bright=5000)
t = a
while t < b:
    taiko(t, 0.2, 2.6)
    t += 60 / 92
drone('D1', a, b - a, 0.1)

# Dreams: solo piano, strings enter as the world grows
a, b = span('dreams')
seq = ['D4', 'A4', 'F5', 'A4', 'E5', 'A4', 'D5', 'A4']
t = a + 0.3
k = 0
while t < b:
    piano(seq[k % 8], t, 0.13, pan=0.2 * np.sin(k))
    if k % 8 == 0:
        piano('D2' if (k // 8) % 2 == 0 else 'A#1', t, 0.12)
    t += 60 / 76 / 2
    k += 1
mid = SHOT['dreams']['lines'][2]['start']
chords([D, Bm, G, AM, D, Bm, G, AM], mid, b, 0.07, bright=1700, attack=2.5)

# Mother: full string swell in D major
a, b = span('mother')
chords([G, D, Bm, AM, G, D, Em, AM], a, b, 0.12, bright=2400, attack=2.0)
drone('D1', a, b - a, 0.1)
for line in SHOT['mother']['lines'][2:]:
    taiko(line['start'], 0.25, 0.9)
t = a
k = 0
while t < b:
    piano(['D5', 'F#5', 'A5', 'F#5'][k % 4], t, 0.07, 2.5)
    t += 60 / 76
    k += 1

# Rooftop: almost nothing, then the rise
a, b = span('rooftop')
piano('D4', a + 0.4, 0.15, 5)
piano('A4', a + 0.4, 0.1, 5)
chords([Bm, G, D, AM], a, b, 0.07, bright=1200, attack=3)
riser(b, 5.0, 0.32)

# Title: three hammer blows
a, b = span('title')
for k, line in enumerate(SHOT['title']['lines']):
    hit(line['start'] - 0.05, 1.0 if k == 2 else 0.8)
    braam(line['start'] - 0.05, ['D1', 'A#0', 'D1'][k], 0.5 if k == 2 else 0.4, 5)
chords([D, D], SHOT['title']['lines'][2]['start'], b + 1.5, 0.15, choir=True, bright=2600, release=3.5)

# Quiz: pulse and clock
a, b = span('quiz')
glitch(a, 0.35)
hit(a, 0.7)
t = a + 1.0
while t < b - 1.0:
    tick(t, 0.11)
    t += 0.5
ostinato(['D3', 'D3', 'F3', 'D3', 'G3', 'D3', 'A3', 'C4'], a + 1.2, b - 2.0, 96, 0.06, sub=2, bright=1800)
for line in SHOT['quiz']['lines'][2:6]:
    taiko(line['start'], 0.35, 1.6)
gift = SHOT['quiz']['lines'][-1]['start']
riser(gift, 2.0, 0.25)
hit(gift, 0.7)
chime(gift + 0.15, 0.3)

# End card: final theme
a, b = span('endcard')
hit(a, 0.8)
braam(a, 'D1', 0.4, 6)
chords([D, G, AM, D], a, b + 2, 0.13, bright=2600, choir=True)
for k, line in enumerate(SHOT['endcard']['lines']):
    taiko(line['start'], 0.35 + 0.1 * k, 1.0)
hit(SHOT['endcard']['lines'][-1]['start'] + 2.4, 0.7)

# Flash transitions get a little extra punch
for s in TL['shots']:
    if s['transition'] == 'glitch' and s['scene'] not in ('digital', 'quiz'):
        glitch(s['start'], 0.25)


# ---------------------------------------------------------------- reverb, ducking, mix
def reverb(x, seconds=2.8, wet=0.28):
    n = int(seconds * SR)
    tt = np.arange(n) / SR
    ir = noise(n) * np.exp(-tt * 6.9 / seconds)
    ir = lp(ir, 6000)
    ir /= np.sqrt(np.sum(ir ** 2))
    return x * (1 - wet) + fftconvolve(x, ir)[:len(x)] * wet * 1.6


L2 = reverb(L)
R2 = reverb(np.roll(R, 37))
music = np.stack([L2, R2], axis=1)

vo, vsr = sf.read(os.path.join(OUT, 'vo.wav'), dtype='float64')
vo = resample_poly(vo, SR, vsr)
vo = hp(vo, 70)
# warm, slightly roomy narration
vo_room = fftconvolve(vo, lp(noise(int(0.6 * SR)) * np.exp(-np.arange(int(0.6 * SR)) / SR * 14), 5000))[:len(vo)]
vo = vo + 0.03 * vo_room / np.max(np.abs(vo_room))
vo_st = np.zeros_like(music)
vo_st[:len(vo), 0] = vo[:len(music)]
vo_st[:len(vo), 1] = vo[:len(music)]

# sidechain: duck the music ~7 dB under speech, with smooth attack/release
envl = np.abs(vo_st[:, 0])
win = int(0.12 * SR)
envl = np.convolve(envl, np.ones(win) / win, mode='same')
speech = np.clip(envl / 0.02, 0, 1)
speech = np.convolve(speech, np.hanning(int(0.5 * SR)) / np.sum(np.hanning(int(0.5 * SR))), mode='same')
duck = 1 - 0.55 * np.clip(speech * 1.5, 0, 1)

music /= np.max(np.abs(music)) + 1e-9
music *= 0.75
sf.write(os.path.join(OUT, 'score.wav'), music.astype(np.float32), SR)

mix = music * duck[:, None] * 0.85 + vo_st * 0.95
end = int((DUR + 3.0) * SR)
mix = mix[:end]
fade = int(2.5 * SR)
mix[-fade:] *= np.linspace(1, 0, fade)[:, None]
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix *= 0.95 / np.max(np.abs(mix))
sf.write(os.path.join(OUT, 'mix.wav'), mix.astype(np.float32), SR)
print(f'score + mix: {len(mix) / SR:.1f}s')
