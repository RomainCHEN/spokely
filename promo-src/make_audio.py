import json, sys
from pathlib import Path
import numpy as np
import soundfile as sf
sys.path.insert(0, str(Path('scripts').resolve()))
from synth import *

ROOT = Path('.')
T = json.loads((ROOT/'timeline.json').read_text())
DUR = T['duration']; SR = 48000
BPM = 72
BEAT = 60 / BPM
BAR = BEAT * 4
rng = np.random.default_rng(20261130)

def mf(m): return mtof(m)

def felt(freq, dur, amp=0.06, seed=0):
    """Soft felt-piano-ish note: slow hammer, warm body, long decay."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = (1 - np.exp(-t / 0.012)) * np.exp(-t / 1.45)
    body = (
        0.72 * osc(freq, dur) +
        0.19 * osc(freq * 2.002, dur) +
        0.08 * osc(freq * 3.006, dur) +
        0.035 * osc(freq * 4.01, dur)
    ) * env
    body += 0.10 * osc(freq * 1.0015, dur, "triangle") * env
    body = lowpass(body, 2400)
    hammer = bandpass(noise(0.028, seed), 1800, 6200) * expdecay(int(0.028 * SR), 0.006)
    out = norm(body, 0.9)
    out[:len(hammer)] += 0.10 * hammer
    return norm(out, 1.0) * amp

def cello(freq, dur, amp=0.09, seed=0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    vib = 1 + 0.0032 * np.sin(2 * np.pi * 4.7 * t)
    env = adsr(n, a=0.28, d=0.4, s=0.72, r=1.2)
    x = 0.72 * osc(freq * vib, dur, "saw") + 0.28 * osc(freq * vib * 0.5, dur)
    return norm(lowpass(x, 520) * env, 1.0) * amp

def air(dur, amp=0.006, seed=0):
    t = t_axis(dur)
    cutoff = 700 + 180 * np.sin(2 * np.pi * 0.08 * t + 1)
    return norm(lowpass(noise(dur, seed, "pink"), cutoff)) * amp

# ---------------------------------------------------------------- score
bgm = Mix(DUR)
chords = [
    [50, 54, 57, 61, 64],  # Dmaj9
    [47, 50, 54, 57, 61],  # Bm9
    [43, 47, 50, 54, 59],  # Gmaj9
    [45, 50, 52, 55, 59],  # A7sus4
]
roots = [38, 35, 43, 45]
melody = [
    # bar, beat, midi, duration, gain
    (0, 0.0, 74, 2.2, 0.075), (0, 2.0, 78, 1.8, 0.055),
    (1, 0.0, 76, 2.2, 0.060), (1, 2.2, 74, 1.8, 0.050),
    (2, 0.0, 71, 2.2, 0.055), (2, 2.0, 74, 1.8, 0.050),
    (3, 0.0, 69, 2.4, 0.050), (3, 2.0, 71, 1.8, 0.045),
    (4, 0.0, 74, 2.4, 0.055), (4, 2.0, 78, 2.0, 0.050),
    # leave the voice/rehearsal centre open
    (9, 0.0, 74, 2.4, 0.045), (9, 2.0, 76, 2.0, 0.040),
    (10, 0.0, 78, 2.4, 0.045), (10, 2.2, 76, 1.8, 0.038),
]

for bar in range(11):
    t = bar * BAR
    ch = chords[bar % 4]
    root = roots[bar % 4]
    # sustained pad, soft and low
    bgm.add(pad([mf(m) for m in ch[1:]], min(BAR * 1.12, 3.7), detune=0.003, cutoff=980),
            at=t, gain=0.030, pan=0.0)
    # cello-like root, one long note per bar
    bgm.add(cello(mf(root), min(BAR * 0.95, 3.2), 0.085, seed=bar * 13 + 1),
            at=t + 0.04, gain=0.90, pan=-0.08)
    # breathe
    bgm.add(air(4.0, 0.004, seed=bar * 5 + 3), at=t, gain=0.8, pan=0.0)

for bar, beat, midi, dur, gain in melody:
    bgm.add(felt(mf(midi), dur, gain * 1.4, seed=bar * 31 + int(beat * 10)),
            at=bar * BAR + beat * BEAT, gain=0.95, pan=0.18 if midi % 2 else -0.12)

# final D major bloom
final_t = 35.2
bgm.add(pad([mf(m) for m in [50, 54, 57, 61, 64, 69]], 4.8, detune=0.003, cutoff=1100),
        at=final_t, gain=0.040)
bgm.add(cello(mf(38), 4.4, 0.085, seed=901), at=final_t, gain=0.8)
bgm.add(felt(mf(74), 4.4, 0.075, seed=902), at=final_t + 0.12, gain=0.75, pan=0.1)
bgm.add(felt(mf(81), 4.0, 0.045, seed=903), at=final_t + 1.8, gain=0.6, pan=-0.15)
# pull the bed back; the voice and foley should own the foreground
bgm.buf *= 0.42
bgm.fade(1.6, 3.2)

# ---------------------------------------------------------------- foley
sfx = Mix(DUR)
def add_whoosh(t, lo=300, hi=2600, gain=0.12, seed=5):
    sfx.add(whoosh(0.55, lo, hi, seed=seed), at=t, gain=gain, pan=0.0)

for ev in T['events']:
    t = ev['t']; kind = ev['sound']
    if kind == 'chime':
        sfx.add(chime(880 if t < 10 else 1046, 2.2), at=t, gain=0.14, pan=0.0)
    elif kind == 'soft_pop':
        sfx.add(pop(330, 520, 0.08), at=t, gain=0.07, pan=0.0)
    elif kind == 'whoosh':
        add_whoosh(t)
    elif kind == 'tap':
        sfx.add(tap(680), at=t, gain=0.22, pan=0.0)
        sfx.add(click(2100, 0.012, seed=81), at=t + 0.01, gain=0.08, pan=0.0)
    elif kind == 'click':
        sfx.add(click(2200, 0.014, seed=77), at=t, gain=0.34, pan=0.0)
        sfx.add(tap(300), at=t + 0.006, gain=0.10, pan=0.0)
    elif kind == 'whoosh_thud':
        add_whoosh(t, 260, 2100, 0.14, seed=12)
        sfx.add(thud(0.45, seed=13), at=t + 0.06, gain=0.15, pan=0.0)
    elif kind == 'whoosh_pop':
        add_whoosh(t, 380, 3000, 0.12, seed=14)
        sfx.add(pop(240, 760, 0.10), at=t + 0.08, gain=0.09, pan=0.05)
    elif kind == 'silent':
        pass

sfx.fade(0.02, 0.8)

# ---------------------------------------------------------------- voice
v, vsr = sf.read('build/demo.wav', dtype='float32')
if vsr != SR:
    raise SystemExit('voice must be 48k')
voice = Mix(DUR)
at_file = T['voice']['at'] - T['voice']['sourceOnset']
voice.add(v, at=at_file, gain=0.92, pan=0.0)
env = envelope_follow(v, attack=0.05, release=0.3)
duck = np.zeros(len(bgm.buf))
start = int(round(at_file * SR)); end = min(start + len(env), len(duck))
duck[start:end] = env[:end - start]
bgm.duck(duck, depth_db=10.0)

# ---------------------------------------------------------------- master
mix = bgm.buf + sfx.buf + voice.buf
mix = norm(mix, 0.92)
n = len(mix); a = int(0.6 * SR); b = int(2.6 * SR)
mix[:a] *= np.linspace(0, 1, a)[:, None]
mix[n - b:] *= np.linspace(1, 0, b)[:, None]
mix[-48:] *= np.linspace(1, 0, 48)[:, None]
sf.write('build/mix.wav', mix, SR, subtype='PCM_16')
sf.write('build/bgm.wav', bgm.buf, SR, subtype='PCM_16')
sf.write('build/sfx.wav', sfx.buf, SR, subtype='PCM_16')
sf.write('build/voice.wav', voice.buf, SR, subtype='PCM_16')
print('wrote', len(mix) / SR, 'seconds')
