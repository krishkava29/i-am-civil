"""Original cinematic score for I AM CIVIL, synthesised from timeline.json.

Everything is generated here (no samples): pads, sub bass, an arpeggiated ostinato,
taiko-style percussion, impacts on chapter cards and bells for the quiet chapters.
The score shares the film's beat grid, so every text change lands on a beat.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, oaconvolve

HERE = Path(__file__).parent
SR = 44100
rng = np.random.default_rng(7)

tl = json.loads((HERE / "timeline.json").read_text())
BEAT = 60 / tl["bpm"]
BAR = BEAT * 4
DUR = tl["duration"] + 4
N = int(DUR * SR)

mix_dry = np.zeros((N, 2))
mix_wet = np.zeros((N, 2))  # sent to reverb


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def lp(x, hz, order=2):
    return sosfilt(butter(order, hz, "low", fs=SR, output="sos"), x, axis=0)


def hp(x, hz, order=2):
    return sosfilt(butter(order, hz, "high", fs=SR, output="sos"), x, axis=0)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x, axis=0)


def add(buf, start_s, sig, pan=0.0, gain=1.0):
    i = int(start_s * SR)
    if i >= N or len(sig) == 0:
        return
    if sig.ndim == 1:
        l = np.cos((pan + 1) * np.pi / 4)
        r = np.sin((pan + 1) * np.pi / 4)
        sig = np.stack([sig * l, sig * r], axis=1)
    j = min(N, i + len(sig))
    if i < 0:
        sig = sig[-i:]
        i = 0
    buf[i:j] += sig[: j - i] * gain


def saw(f, n, phase=0.0):
    t = np.arange(n) / SR
    return 2 * ((f * t + phase) % 1.0) - 1


# ------------------------------------------------------------------ structure
SEC = {s["id"]: s for s in tl["sections"]}
INTENSITY = {
    "prologue": 0.22, "cave": 0.3, "brick": 0.42, "harappa": 0.48, "water": 0.45, "fort": 0.62,
    "monuments": 0.56, "bridge": 0.62, "steel": 0.76, "height": 0.86, "india": 0.96, "human": 0.28,
    "green": 0.5, "digital": 0.66, "future": 0.72, "silence": 0.0, "voice": 0.55, "montage": 1.0, "finale": 0.75,
}
CH = {
    "Dm": [50, 53, 57, 62], "Bb": [46, 50, 53, 58], "F": [48, 53, 57, 60], "C": [48, 52, 55, 60],
    "Gm": [50, 55, 58, 62], "A": [49, 52, 57, 61], "D": [50, 54, 57, 62], "Am": [48, 52, 57, 60],
}
PROG = {
    "default": ["Dm", "Bb", "F", "C"],
    "warm": ["F", "C", "Dm", "Bb"],
    "lift": ["Bb", "F", "C", "Dm"],
    "end": ["Bb", "C", "D", "D"],
}
SEC_PROG = {"human": "warm", "green": "warm", "voice": "lift", "finale": "end", "future": "lift"}

times = np.arange(N) / SR


def section_at(t):
    cur = tl["sections"][0]
    for s in tl["sections"]:
        if s["start"] <= t:
            cur = s
    return cur


def intensity_at(t):
    s = section_at(t)
    v = INTENSITY[s["id"]]
    if s["id"] == "voice":  # builds from reflective to full
        v = 0.4 + 0.55 * min(1, (t - s["start"]) / (s["end"] - s["start"]))
    if t < tl["sections"][0]["start"] + 2:
        v *= max(0, (t - 0.5) / 4)
    return v


# Smoothed intensity envelope (per 10 ms)
step = 0.01
env_t = np.arange(0, DUR, step)
env = np.array([intensity_at(t) for t in env_t])
k = int(2.0 / step)
env = np.convolve(np.pad(env, (k, k), mode="edge"), np.ones(k) / k, mode="same")[k:-k]


def inten(t):
    return float(np.interp(t, env_t, env))


# Silence: everything but the drone and heartbeats drops out.
sil = SEC["silence"]
voice_s = SEC["voice"]["start"]


def silence_gain(t):
    if t < sil["start"] - 1.2 or t > voice_s + 0.2:
        return 1.0
    if t < sil["start"]:
        return max(0.0, (sil["start"] - t) / 1.2)
    if t > voice_s - 0.6:
        return 0.0
    return 0.0


yes_t = next(l["at"] for c in tl["cues"] if c.get("lines") for l in c["lines"] if l["text"] == "YES.")
finale_end = SEC["finale"]["end"]

# ------------------------------------------------------------------ pads, bass, ostinato per bar
n_bars = int(DUR / BAR) + 1
for b in range(n_bars):
    t0 = b * BAR
    if t0 > finale_end + 2:
        break
    s = section_at(t0 + 0.01)
    prog = PROG[SEC_PROG.get(s["id"], "default")]
    chord_name = prog[b % 4]
    if s["id"] == "finale":
        bars_in = int((t0 - s["start"]) / BAR)
        chord_name = ["Bb", "C", "D", "D", "D", "D", "D", "D"][min(bars_in, 7)]
    if t0 >= yes_t - 0.01 and s["id"] == "voice":
        chord_name = "D"
    chord = CH[chord_name]
    I = inten(t0 + BAR / 2)
    sg = silence_gain(t0 + BAR / 2)
    tail = BAR * (2.5 if s["id"] == "finale" and t0 > finale_end - BAR * 2 else 1.0)
    L = int((tail + 0.9) * SR)
    tt = np.arange(L) / SR
    envp = np.minimum(1, tt / 0.45) * np.clip((tail + 0.9 - tt) / 0.9, 0, 1)

    # Pad: detuned saws, dark/bright crossfade by intensity
    pad = np.zeros(L)
    for m in chord:
        for det in (-0.07, 0.0, 0.07):
            pad += saw(midi(m + det), L, rng.random())
    pad /= len(chord) * 3
    dark = lp(pad, 700)
    bright = lp(pad, 900 + 3500 * I)
    sig = (dark * (1 - I) + bright * I) * envp
    vib = 1 + 0.004 * np.sin(2 * np.pi * 0.25 * tt)
    stereo = np.stack([sig * vib, np.roll(sig, 220)], axis=1)
    g = (0.16 + 0.12 * I) * (sg if s["id"] != "silence" else 0.0)
    if s["id"] == "prologue" and t0 < SEC["prologue"]["start"] + 1:
        g *= 0.5
    add(mix_dry, t0, stereo, gain=g * 0.6)
    add(mix_wet, t0, stereo, gain=g * 0.7)

    # High strings at high intensity
    if I > 0.55 and sg > 0:
        st = np.zeros(L)
        for m in chord[1:]:
            st += saw(midi(m + 12) * (1 + 0.003 * np.sin(2 * np.pi * 5.2 * tt)), L, rng.random())
        st = lp(st / 3, 2600) * envp
        add(mix_wet, t0, st, pan=0.3, gain=0.07 * (I - 0.55) / 0.45 * sg)
        add(mix_dry, t0, st, pan=-0.3, gain=0.04 * (I - 0.55) / 0.45 * sg)

    # Sub bass
    root = chord[0] - 24
    bass = np.sin(2 * np.pi * midi(root) * tt) + 0.3 * np.sin(4 * np.pi * midi(root) * tt)
    add(mix_dry, t0, bass * envp, gain=0.22 * min(1, I * 1.4) * sg)

    # Ostinato: 8ths (16ths in the digital/future chapters)
    if I > 0.33 and sg > 0:
        sub = 4 if s["id"] in ("digital", "future", "montage") else 2
        pattern = [chord[0] + 12, chord[2] + 12, chord[3] + 12, chord[2] + 12, chord[1] + 12, chord[2] + 12, chord[3] + 12, chord[2] + 24]
        nsteps = 4 * sub
        step_s = BEAT / sub
        ln = int(step_s * 1.8 * SR)
        tn = np.arange(ln) / SR
        for i in range(nsteps):
            m = pattern[i % len(pattern)]
            if s["id"] in ("digital", "future"):
                osc = np.sign(np.sin(2 * np.pi * midi(m) * tn)) * 0.6
                note = lp(osc * np.exp(-tn / 0.09), 3200)
            else:
                note = lp(saw(midi(m), ln) * np.exp(-tn / 0.14), 2400)
            acc = 1.0 if i % sub == 0 else 0.7
            og = 0.075 * min(1, (I - 0.33) / 0.3) * acc * sg
            add(mix_dry, t0 + i * step_s, note, pan=0.35 * np.sin(i), gain=og)
            add(mix_wet, t0 + i * step_s, note, pan=-0.2, gain=og * 0.6)


# ------------------------------------------------------------------ percussion
def taiko(strength=1.0, dec=0.45):
    L = int(1.2 * SR)
    t = np.arange(L) / SR
    f = 46 + 70 * np.exp(-t / 0.05)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / dec)
    click = lp(rng.standard_normal(L), 1800) * np.exp(-t / 0.012) * 0.5
    return (body + click) * strength


def boom(strength=1.0):
    L = int(3.5 * SR)
    t = np.arange(L) / SR
    f = 30 + 50 * np.exp(-t / 0.18)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 1.1)
    noise = lp(rng.standard_normal(L), 400) * np.exp(-t / 0.35) * 0.6
    crash = hp(rng.standard_normal(L), 5000) * np.exp(-t / 0.9) * 0.08
    return (body + noise + crash) * strength


def riser(length):
    L = int(length * SR)
    t = np.arange(L) / SR
    k = t / length
    n = rng.standard_normal(L)
    sig = bp(n, 300, 1500) * (1 - k) + bp(n, 2500, 9000) * k
    return sig * (k ** 2.2) * 0.9


def shaker():
    L = int(0.12 * SR)
    t = np.arange(L) / SR
    return hp(rng.standard_normal(L), 6000) * np.exp(-t / 0.03)


tick = shaker()
total_beats = int(finale_end / BEAT)
for b in range(total_beats):
    t = b * BEAT
    I = inten(t)
    s = section_at(t)
    sg = silence_gain(t)
    if sg <= 0 or s["id"] in ("human", "prologue"):
        continue
    pos = b % 4
    if I > 0.55 and pos in (0, 2):
        add(mix_dry, t, taiko(0.5 + 0.5 * I), gain=0.32 * sg)
        add(mix_wet, t, taiko(0.6), gain=0.1 * sg)
    if I > 0.82 and pos in (1, 3):
        add(mix_dry, t + BEAT * 0.5, taiko(0.5, 0.25), gain=0.2 * sg)
    if I > 0.68:
        for h in range(2):
            add(mix_dry, t + h * BEAT / 2, tick, pan=0.5 if h else -0.5, gain=0.035 * sg * (1.2 if h else 0.7))

# Hits: impacts on chapter cards, caps lines and the montage
for h in tl["hits"]:
    t = h["t"]
    s = section_at(t + 0.01)
    st = h["strength"]
    if s["id"] == "silence":
        # heartbeat thuds in the silence
        add(mix_dry, t, taiko(0.9, 0.3), gain=0.35)
        add(mix_dry, t + 0.28, taiko(0.6, 0.25), gain=0.25)
        add(mix_wet, t, taiko(0.6, 0.3), gain=0.12)
        continue
    if h.get("riser"):
        rl = BEAT * 4
        add(mix_wet, t - rl, riser(rl), gain=0.10)
        add(mix_dry, t - rl, riser(rl), gain=0.05)
    if s["id"] == "montage":
        add(mix_dry, t, taiko(1.0, 0.4), gain=0.45 * st)
        add(mix_wet, t, boom(0.5), gain=0.15 * st)
        continue
    if st >= 0.8:
        add(mix_dry, t, boom(st), gain=0.4)
        add(mix_wet, t, boom(st), gain=0.18)
    elif st >= 0.4 and inten(t) > 0.4:
        add(mix_dry, t, taiko(st), gain=0.25)

# The final YES: big impact and a riser into it
add(mix_wet, yes_t - BEAT * 4, riser(BEAT * 4), gain=0.16)
add(mix_dry, yes_t, boom(1.3), gain=0.55)
add(mix_wet, yes_t, boom(1.0), gain=0.25)
add(mix_dry, SEC["finale"]["start"], boom(1.1), gain=0.45)

# Drone under the silence
sl = int((voice_s - sil["start"]) * SR)
st_ = np.arange(sl) / SR
drone = (np.sin(2 * np.pi * midi(26) * st_) + 0.4 * np.sin(2 * np.pi * midi(38) * st_)) * np.minimum(1, st_ / 2) * np.clip((sl / SR - st_) / 1.5, 0, 1)
add(mix_dry, sil["start"], drone, gain=0.05)
add(mix_wet, sil["start"], lp(rng.standard_normal(sl), 300) * 0.25 * np.minimum(1, st_ / 3) * np.clip((sl / SR - st_) / 1.5, 0, 1), gain=0.05)


# ------------------------------------------------------------------ bells for prologue, chapter 11 and the voice
def bell(f, length=2.5):
    L = int(length * SR)
    t = np.arange(L) / SR
    return (np.sin(2 * np.pi * f * t) * np.exp(-t / 1.2) + 0.35 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t / 0.6)
            + 0.15 * np.sin(2 * np.pi * f * 3.0 * t) * np.exp(-t / 0.3)) * np.minimum(1, t / 0.004)


MELODY = [0, 2, 3, 2, 1, 2, 3, 1]  # chord-tone indices, one note per half bar
for sid in ("prologue", "human", "voice", "finale"):
    s = SEC[sid]
    b0 = int(np.ceil(s["start"] / (BAR / 2)))
    b1 = int(s["end"] / (BAR / 2))
    for i in range(b0, b1):
        t = i * BAR / 2
        if t < 6:
            continue
        sec = section_at(t)
        prog = PROG[SEC_PROG.get(sec["id"], "default")]
        chord = CH[prog[(i // 2) % 4]]
        if sec["id"] == "finale" or t >= yes_t:
            chord = CH["D"]
        m = chord[MELODY[i % len(MELODY)]] + 24
        g = 0.07 if sid != "voice" else 0.05
        add(mix_wet, t, bell(midi(m)), pan=0.25 * np.sin(i * 1.7), gain=g)
        add(mix_dry, t, bell(midi(m)), pan=0.25 * np.sin(i * 1.7), gain=g * 0.5)

# ------------------------------------------------------------------ reverb + master
ir_len = int(3.2 * SR)
ti = np.arange(ir_len) / SR
ir = rng.standard_normal((ir_len, 2)) * np.exp(-ti / 0.9)[:, None]
ir = lp(ir, 6000)
ir[: int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))[:, None]
ir /= np.sqrt((ir ** 2).sum(axis=0))
wet = np.stack([oaconvolve(mix_wet[:, c], ir[:, c])[:N] for c in range(2)], axis=1)
out = mix_dry + wet * 0.9

out = hp(out, 28)
# Fade out with the picture
fade0 = tl["duration"] - 5
fo = np.clip((tl["duration"] - times) / 5, 0, 1) ** 1.5
out *= fo[:, None]
fi = np.clip(times / 1.5, 0, 1)
out *= fi[:, None]

peak = np.max(np.abs(out))
out = out / peak * 1.4
out = np.tanh(out) / np.tanh(1.4)
out *= 10 ** (-1.0 / 20)
out = out[: int(tl["duration"] * SR)]
dest = HERE / "out" / "music.wav"
dest.parent.mkdir(exist_ok=True)
wavfile.write(dest, SR, (out * 32767).astype(np.int16))
print(f"wrote {dest} ({len(out) / SR:.1f}s)")
