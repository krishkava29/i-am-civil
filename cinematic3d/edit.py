"""Short cut of the film: removes whole sentences/scenes from the rendered 60 fps master without
re-rendering. Video is trimmed frame-accurately; the voice-over is cut in its pauses; the music is
cut with short fades at each joint and gets a final hit + fade at the new ending; then everything is
re-mixed with the same ducking as score.py.

Then appends the closing Lepakshi question (rendered separately with
`node render.mjs --timeline=timeline_lepakshi.json --clip=0,16.5`, video kept as out/lepakshi_video.mp4)
with its own narration (out/vo/lepakshi_*.wav) and music.

Needs CIVIL_ENGINEERING_3D.mp4, out/vo.wav and out/score.wav (from a full build).
Writes CIVIL_ENGINEERING_3D_SHORT.mp4.
"""
import os
import subprocess

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
SR = 48000
FPS = 60

# Kept ranges of the original film, in seconds. Each cut sits in a pause between sentences or on a
# shot boundary (see out/timeline.json).
KEEP = [
    (0.00, 35.15),     # opening → Dwarka → Harappa (ends after "…standardized construction.")
    (40.81, 51.58),    # Konark
    (63.91, 88.45),    # Kedarnath → forts (ends after "…for strength and survival.")
    (93.33, 102.78),   # materials evolution
    (117.60, 150.51),  # Atal Setu → metro → Chenab → Atal Tunnel → Statue of Unity
    (158.20, 165.60),  # green: "Green buildings." … "Sustainable materials."
    (170.22, 193.50),  # AI / digital twin
    (251.32, 263.20),  # rooftop: "…there is a Civil Engineer."
]
FADE_IN_AT = {5}       # segments whose first frames need a fade from black (cut from a dip)
JOIN_FADE = 0.12       # music fade at each joint (s)
LEPAKSHI = os.path.join(OUT, 'lepakshi_video.mp4')
LEP_TL = os.path.join(OUT, 'timeline_lepakshi.json')


def cut_audio(x, sr, fades=True):
    parts = []
    for a, b in KEEP:
        seg = x[int(round(a * sr)):int(round(b * sr))].copy()
        if fades:
            n = int(JOIN_FADE * sr)
            ramp = np.linspace(0, 1, n)
            if seg.ndim == 2:
                ramp = ramp[:, None]
            seg[:n] *= ramp
            seg[-n:] *= ramp[::-1]
        parts.append(seg)
    return np.concatenate(parts)


def tone(n, f, decay):
    t = np.arange(n) / SR
    return sum(np.sin(2 * np.pi * f * h * t) * np.exp(-t * (decay + h)) / h ** 1.4 for h in range(1, 7))


def hit(out, at, gain=1.0, chord=True):
    """Low boom (+ D-minor swell) placed at `at` seconds."""
    rng = np.random.default_rng(int(at * 100))
    i = int(at * SR)
    n = min(len(out) - i, int(5 * SR))
    t = np.arange(n) / SR
    sub = np.sin(2 * np.pi * np.cumsum(32 + 55 * np.exp(-t * 3)) / SR) * np.exp(-t * 0.9)
    body = np.sin(2 * np.pi * np.cumsum(50 + 80 * np.exp(-t * 22)) / SR) * np.exp(-t * 4)
    crash = sosfilt(butter(2, 3000, 'high', fs=SR, output='sos'), rng.standard_normal(n)) * np.exp(-t * 1.6) * 0.15
    sig = sub + 0.8 * body + crash
    if chord:
        sig += sum(np.sin(2 * np.pi * f * t) for f in (73.42, 146.83, 174.61, 220.0, 293.66)) / 5 * (1 - np.exp(-t * 3)) * np.exp(-t * 0.7) * 0.5
    sig = np.tanh(1.6 * sig) * gain
    out[i:i + n, 0] += sig
    out[i:i + n, 1] += sig


def lepakshi_music(dur, q_at):
    """Mystery bed: low drone, slow tension pad, sparse temple-bell piano, a swell into the final '?'."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    drone = (np.sin(2 * np.pi * 36.71 * t) + 0.4 * np.sin(2 * np.pi * 73.42 * t + 0.4)) * 0.22
    drone *= np.clip(t / 1.5, 0, 1)
    pad = sum(np.sin(2 * np.pi * f * t + k) for k, f in enumerate((146.83, 155.56, 220.0, 293.66))) / 4
    pad = sosfilt(butter(2, 900, 'low', fs=SR, output='sos'), pad) * 0.18 * np.clip((t - 0.5) / 4, 0, 1)
    swell = np.clip((t - (q_at - 4)) / 4, 0, 1) ** 2 * (t < q_at)
    rng = np.random.default_rng(7)
    hiss = sosfilt(butter(2, [2000, 7000], 'band', fs=SR, output='sos'), rng.standard_normal(n)) * 0.12 * swell
    bed = drone + pad * (1 + swell * 1.5) + hiss
    out[:, 0] += bed
    out[:, 1] += np.roll(bed, 300)
    for k, (at, f) in enumerate([(1.2, 587.33), (3.6, 440.0), (6.0, 523.25), (8.4, 466.16), (10.2, 440.0)]):
        i = int(at * SR)
        m = min(n - i, int(3 * SR))
        b = tone(m, f, 1.4) * 0.12
        out[i:i + m, 0] += b * (0.7 if k % 2 else 1.0)
        out[i:i + m, 1] += b * (1.0 if k % 2 else 0.7)
    hit(out, q_at, 0.9)
    out[-int(2.5 * SR):] *= np.linspace(1, 0, int(2.5 * SR))[:, None]
    return out


def main():
    import json
    music, sr = sf.read(os.path.join(OUT, 'score.wav'), dtype='float64')
    assert sr == SR
    vo, vsr = sf.read(os.path.join(OUT, 'vo.wav'), dtype='float64')
    vo = resample_poly(vo, SR, vsr)
    lep = json.load(open(LEP_TL))
    lep_dur = lep['duration']
    lep_lines = lep['shots'][0]['lines']

    music = cut_audio(music, SR)
    vo = cut_audio(vo, SR, fades=False)
    end = len(music) / SR
    # the rooftop riser now lands on the flash into the Lepakshi question
    hit(music_pad := np.zeros((int(5 * SR), 2)), 0.0, 0.9, chord=False)
    q_at = lep_lines[1]['end'] + 0.4
    lep_music = lepakshi_music(lep_dur, q_at)
    lep_music[:len(music_pad)] += music_pad
    music = np.concatenate([music, lep_music])
    total = len(music)
    vo = np.concatenate([vo, np.zeros(total - len(vo))])
    for k, line in enumerate(lep_lines):
        take, tsr = sf.read(os.path.join(OUT, 'vo', f'lepakshi_{k}.wav'), dtype='float64')
        take = resample_poly(take, SR, tsr) * 0.89 / max(1e-9, np.abs(take).max()) * 0.8
        i = int((end + line['start']) * SR)
        vo[i:i + len(take)] += take[:total - i]

    vo_st = np.stack([vo, vo], axis=1)
    # same sidechain ducking as score.py
    envl = np.convolve(np.abs(vo_st[:, 0]), np.ones(int(0.12 * SR)) / int(0.12 * SR), mode='same')
    speech = np.clip(envl / 0.02, 0, 1)
    h = np.hanning(int(0.5 * SR))
    speech = np.convolve(speech, h / h.sum(), mode='same')
    duck = 1 - 0.55 * np.clip(speech * 1.5, 0, 1)
    mix = music * duck[:, None] * 0.85 + vo_st * 0.95
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)
    mix *= 0.95 / np.max(np.abs(mix))
    wav = os.path.join(OUT, 'mix_short.wav')
    sf.write(wav, mix.astype(np.float32), SR)

    # video: each kept range is read as its own seeked input (one trim per input keeps memory flat),
    # fades where needed, then everything is joined and the Lepakshi scene appended
    master = os.path.join(HERE, 'CIVIL_ENGINEERING_3D.mp4')
    inputs = []
    chains = []
    for k, (a, b) in enumerate(KEEP):
        inputs += ['-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', master]
        f = f'[{k}:v]setpts=PTS-STARTPTS'
        if k in FADE_IN_AT:
            f += ',fade=t=in:st=0:d=0.4'
        chains.append(f + f'[v{k}]')
    n = len(KEEP)
    inputs += ['-i', LEPAKSHI, '-i', wav]
    chains.append(f'[{n}:v]setpts=PTS-STARTPTS[lep]')
    graph = ';'.join(chains) + ';' + ''.join(f'[v{k}]' for k in range(n)) + f'[lep]concat=n={n + 1}:v=1:a=0[v]'
    final = os.path.join(HERE, 'CIVIL_ENGINEERING_3D_SHORT.mp4')
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *inputs,
                    '-filter_complex', graph, '-map', '[v]', '-map', f'{n + 1}:a',
                    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p', '-r', str(FPS),
                    '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest',
                    '-movflags', '+faststart', final], check=True)
    print(f'wrote {final}: {total / SR:.1f}s')


if __name__ == '__main__':
    main()
