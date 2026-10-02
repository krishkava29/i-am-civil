"""Voice-over: speaks every line of script.json with Kokoro-82M (offline neural TTS) and
lays the takes end to end. The resulting timings drive everything else, so the picture
and the score are always cut to the voice.

Writes out/vo.wav and out/timeline.json.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
MODELS = os.path.join(HERE, '.models')
SR = 24000


def fetch_models():
    """Model weights and voice tensors come from npm (the only registry this build assumes)."""
    onnx = os.path.join(MODELS, 'kokoro-q8.onnx')
    voices = os.path.join(MODELS, 'voices.bin')
    if os.path.exists(onnx) and os.path.exists(voices):
        return onnx, voices
    os.makedirs(MODELS, exist_ok=True)
    for pkg in ('kokoro-q8-shards@1.0.0', 'kokoro-local-runtime@0.1.0'):
        tgz = subprocess.check_output(['npm', 'pack', pkg, '--silent'], cwd=MODELS, text=True).strip().splitlines()[-1]
        d = os.path.join(MODELS, pkg.split('@')[0])
        os.makedirs(d, exist_ok=True)
        subprocess.check_call(['tar', 'xzf', tgz, '-C', d], cwd=MODELS)
        os.remove(os.path.join(MODELS, tgz))
    shards = os.path.join(MODELS, 'kokoro-q8-shards', 'package')
    with open(onnx, 'wb') as f:
        for i in range(6):
            with open(os.path.join(shards, f'kokoro-q8.part{i}.bin'), 'rb') as p:
                f.write(p.read())
    vdir = os.path.join(MODELS, 'kokoro-local-runtime', 'package', 'voices')
    tensors = {n[:-4]: np.fromfile(os.path.join(vdir, n), dtype=np.float32).reshape(510, 1, 256)
               for n in sorted(os.listdir(vdir))}
    with open(voices, 'wb') as f:
        np.savez(f, **tensors)
    return onnx, voices


def phonemes(kokoro, text, lexicon, lang):
    """Phonemise text, but take Indian proper nouns from the script's own lexicon."""
    if not lexicon:
        return kokoro.tokenizer.phonemize(text, lang)
    keys = sorted(lexicon, key=len, reverse=True)
    pat = re.compile(r'(?<![\w])(' + '|'.join(re.escape(k) for k in keys) + r')(?![\w])')
    out = []
    pos = 0
    for m in pat.finditer(text):
        chunk = text[pos:m.start()].strip()
        if chunk:
            out.append(kokoro.tokenizer.phonemize(chunk, lang))
        out.append(lexicon[m.group(1)])
        pos = m.end()
    tail = text[pos:].strip()
    if tail:
        out.append(kokoro.tokenizer.phonemize(tail, lang))
    return ' '.join(out)


def main():
    from kokoro_onnx import Kokoro

    script = json.load(open(os.path.join(HERE, 'script.json')))
    onnx, voices = fetch_models()
    kokoro = Kokoro(onnx, voices)
    voice = script['voice']
    lang = 'en-gb' if voice.startswith('b') else 'en-us'
    os.makedirs(os.path.join(OUT, 'vo'), exist_ok=True)

    t = 0.0
    shots = []
    takes = []
    for si, shot in enumerate(script['shots']):
        start = t
        t += shot.get('pre', 0.5)
        lines = []
        for li, line in enumerate(shot['lines']):
            say = line.get('say', line['text']).replace('—', ',').replace('…', '...')
            speed = line.get('speed', script['speed'])
            cache = os.path.join(OUT, 'vo', f'{si:02d}_{li:02d}.wav')
            key = json.dumps([say, speed, voice, script['pronounce']], ensure_ascii=False)
            if os.path.exists(cache) and open(cache + '.key', encoding='utf8').read() == key:
                audio, _ = sf.read(cache, dtype='float32')
            else:
                ph = phonemes(kokoro, say, script['pronounce'], lang)
                audio, sr = kokoro.create(ph, voice=voice, speed=speed, is_phonemes=True)
                assert sr == SR
                sf.write(cache, audio, SR)
                open(cache + '.key', 'w', encoding='utf8').write(key)
            dur = len(audio) / SR
            lines.append({'text': line['text'], 'start': round(t, 3), 'end': round(t + dur, 3),
                          'sub': not line.get('nosub', False)})
            takes.append((t, audio))
            t += dur + line.get('gap', 0.3)
            print(f'  {shot["scene"]:10s} {dur:5.2f}s  {line["text"][:70]}')
        t += shot.get('post', 0.5)
        shots.append({'scene': shot['scene'], 'start': round(start, 3), 'end': round(t, 3),
                      'transition': shot.get('transition', 'cut'), 'lines': lines})

    duration = round(t + 0.5, 3)
    mix = np.zeros(int(duration * SR) + SR, dtype=np.float32)
    for at, audio in takes:
        i = int(at * SR)
        mix[i:i + len(audio)] += audio
    peak = np.abs(mix).max()
    mix *= 0.89 / peak
    sf.write(os.path.join(OUT, 'vo.wav'), mix, SR)
    json.dump({'fps': script['fps'], 'duration': duration, 'shots': shots},
              open(os.path.join(OUT, 'timeline.json'), 'w'), indent=1, ensure_ascii=False)
    print(f'{len(shots)} shots, {len(takes)} lines, {duration:.1f}s')


if __name__ == '__main__':
    sys.exit(main())
