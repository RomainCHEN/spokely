"""Audio for the Xiaohongshu film, all synthesized in code except the two voices
(MiMo narration and the app's own reference clip).

Stems: bgm.wav, sfx.wav, voice.wav (stereo 48 kHz, 16 bit) and mix.wav, written to
.tmp/xhs/audio. Loudness mastering to -14 LUFS happens in finish.sh (ffmpeg loudnorm).

Usage: python make_audio.py
"""
import json
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

import synth as S
from synth import SR, Mix, adsr, bandpass, click, chime, envelope_follow, expdecay, lowpass, mtof, noise, norm, osc, pad, pop, t_axis, tap, thud, whoosh

ROOT = Path(__file__).resolve().parents[2]
TMP = ROOT / ".tmp/xhs"
OUT = TMP / "audio"
OUT.mkdir(parents=True, exist_ok=True)

plan = json.loads((TMP / "plan.json").read_text())
marks = json.loads((TMP / "capture/marks.json").read_text())
DUR = plan["end"]
L = plan["lines"]
BPM = 88
BEAT = 60 / BPM
BAR = 4 * BEAT
TARGET_DB = -20.0  # voiced RMS of both voices
# the reference clip starts when the page's audio element starts, not when the plan expected it
_T0 = next(m["t"] for m in marks if m["name"] == "ready")
REF_START = next(m for m in marks if m["name"] == "audio-start")["epochMs"] / 1000 - _T0 + plan["screenStart"]


# ---------------------------------------------------------------- instruments
def felt(freq, dur, amp=0.06, seed=0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = (1 - np.exp(-t / 0.012)) * np.exp(-t / 1.45)
    body = (0.72 * osc(freq, dur) + 0.19 * osc(freq * 2.002, dur) + 0.08 * osc(freq * 3.006, dur) + 0.035 * osc(freq * 4.01, dur)) * env
    body += 0.10 * osc(freq * 1.0015, dur, "triangle") * env
    body = lowpass(body, 2400)
    hammer = bandpass(noise(0.028, seed), 1800, 6200) * expdecay(int(0.028 * SR), 0.006)
    out = norm(body, 0.9)
    out[: len(hammer)] += 0.10 * hammer
    return norm(out, 1.0) * amp


def cello(freq, dur, amp=0.09):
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


def shaker(seed):
    n = int(0.09 * SR)
    x = bandpass(noise(0.09, seed), 5200, 9500) * expdecay(n, 0.022)
    return norm(x, 1.0)


def paper(dur=0.22, seed=0):
    n = int(dur * SR)
    env = np.sin(np.linspace(0, np.pi, n)) ** 2
    return norm(bandpass(noise(dur, seed), 900, 5200) * env, 1.0)


# ---------------------------------------------------------------- bgm
CHORDS = {
    "Bm9": ([47, 50, 54, 57, 61], 35),
    "Gmaj9": ([43, 47, 50, 54, 59], 43),
    "Dmaj9": ([50, 54, 57, 61, 64], 38),
    "A7sus4": ([45, 50, 52, 55, 59], 45),
}
# 0-5.5 s the hook is a little pensive; from the product it is major
ARPS = [0, 2, 3, 4, 3, 2, 3, 1]  # chord-tone index per eighth note


def bgm_track():
    bgm = Mix(DUR)
    progression = ["Bm9", "Gmaj9"] + ["Dmaj9", "Bm9", "Gmaj9", "A7sus4"] * 8
    bars = int(DUR / BAR) + 1
    for bar in range(bars):
        t = bar * BAR
        name = progression[bar]
        tones, root = CHORDS[name]
        if t >= 45.0 and bar >= 16:
            break
        bgm.add(pad([mtof(m) for m in tones[1:]], min(BAR * 1.12, 3.4), detune=0.003, cutoff=980), at=t, gain=0.030)
        bgm.add(cello(mtof(root), min(BAR * 0.95, 3.0), 0.085), at=t + 0.04, gain=0.9, pan=-0.08)
        bgm.add(air(3.6, 0.004, seed=bar * 5 + 3), at=t, gain=0.8)
        calm = 0.55 if t < 5.4 else 1.0
        for k in range(8):
            midi = tones[ARPS[k]] + (12 if ARPS[k] >= 2 else 0)
            vel = (0.060 if k % 4 == 0 else 0.042) * calm
            bgm.add(felt(mtof(midi), 1.6, vel * 1.4, seed=bar * 17 + k), at=t + k * BEAT / 2, gain=0.95, pan=0.18 if k % 2 else -0.12)
        for k in (1, 3):
            bgm.add(shaker(bar * 4 + k), at=t + k * BEAT, gain=0.020 * calm, pan=0.2)
    final_t = 45.3
    bgm.add(pad([mtof(m) for m in [50, 54, 57, 61, 64, 69]], 4.8, detune=0.003, cutoff=1100), at=final_t, gain=0.040)
    bgm.add(cello(mtof(38), 4.4, 0.085), at=final_t, gain=0.8)
    bgm.add(felt(mtof(74), 4.4, 0.075, seed=902), at=final_t + 0.12, gain=0.75, pan=0.1)
    bgm.add(felt(mtof(81), 4.0, 0.045, seed=903), at=final_t + 1.6, gain=0.6, pan=-0.15)
    bgm.buf *= 1.05
    bgm.fade(1.0, 2.4)
    return bgm


# ---------------------------------------------------------------- voice
def voiced_rms_db(x):
    from voice_prep import voiced_segments
    segs = voiced_segments(x, SR)
    v = np.concatenate([x[int(a * SR): int(b * SR)] for a, b in segs])
    return 20 * np.log10(np.sqrt((v ** 2).mean()) + 1e-12)


def voice_track():
    voice = Mix(DUR)
    for k, info in L.items():
        x, sr = sf.read(TMP / "voice-clean" / f"{k}.wav", dtype="float32")
        assert sr == SR
        voice.add(x, at=info["start"], gain=0.95)
    ref, sr = sf.read(TMP / "capture/played-1.wav", dtype="float32")
    if ref.ndim > 1:
        ref = ref.mean(1)
    ref = resample_poly(ref, SR // sr, 1).astype("float32") if sr != SR else ref
    gain = 10 ** ((TARGET_DB - voiced_rms_db(ref)) / 20)
    ref = ref * gain
    n = int(0.01 * SR)
    ref[:n] *= np.linspace(0, 1, n)
    ref[-n:] *= np.linspace(1, 0, n)
    voice.add(ref, at=REF_START, gain=0.95)
    return voice


# ---------------------------------------------------------------- sfx
def sfx_track():
    sfx = Mix(DUR)
    sched = plan["sched"]
    # hook: paper settle and three stamps
    sfx.add(tap(520), at=0.45, gain=0.10)
    for t, f in ((3.75, 150), (4.55, 135), (5.25, 120)):
        sfx.add(thud(0.35, seed=int(t * 10)), at=t, gain=0.20)
        sfx.add(click(1700, 0.012, seed=int(t * 7)), at=t + 0.005, gain=0.12)
    sfx.add(whoosh(0.5, 300, 2600, seed=21), at=6.0, gain=0.10)

    # every tap in the screen capture
    for m in marks:
        if m["name"].startswith("tap-") and "v" in m:
            t = m["v"] + 0.16
            sfx.add(click(2200, 0.014, seed=int(t * 13)), at=t, gain=0.30)
            sfx.add(tap(300), at=t + 0.006, gain=0.10)

    sfx.add(paper(0.28, seed=5), at=sched["fill"], gain=0.07)
    # streamed paragraphs
    for t in (sched["tapScore"] + 1.55, sched["tapScore"] + 2.7):
        sfx.add(pop(330, 560, 0.08), at=t, gain=0.08)
    # callouts appearing
    callouts = [12.95, 13.35, 13.75, 15.5, 16.0, 16.5, 19.85, 20.0, 20.2, 21.2, 21.45, 22.3, 22.6, 22.9, 41.35]
    for i, t in enumerate(callouts):
        sfx.add(pop(520 + 40 * (i % 4), 880, 0.05), at=t, gain=0.045, pan=0.1)
    # scene moves
    sfx.add(whoosh(0.55, 260, 2200, seed=12), at=sched["scrollToolbar"], gain=0.09)
    sfx.add(whoosh(0.5, 300, 2400, seed=14), at=sched["tapRehearse"] + 0.1, gain=0.12)
    sfx.add(thud(0.4, seed=13), at=sched["tapRehearse"] + 0.16, gain=0.12)
    sfx.add(whoosh(0.45, 260, 2000, seed=16), at=sched["escape"], gain=0.09)
    sfx.add(whoosh(0.5, 300, 2600, seed=18), at=sched["scrollNote"], gain=0.08)
    sfx.add(whoosh(0.6, 260, 2800, seed=19), at=44.75, gain=0.12)
    # end
    sfx.add(chime(1174.66, 2.4), at=45.35, gain=0.13)
    sfx.add(chime(880.0, 2.6), at=45.95, gain=0.11)
    sfx.fade(0.02, 0.8)
    return sfx


def main():
    bgm, sfx, voice = bgm_track(), sfx_track(), voice_track()
    env = envelope_follow(voice.buf.mean(1), attack=0.04, release=0.35)
    duck = np.zeros(len(bgm.buf))
    duck[: len(env)] = env[: len(duck)]
    bgm.duck(duck, depth_db=8.0)
    sfx.buf *= 1.4
    sfx.duck(duck * 0.5, depth_db=5.0)
    mix = bgm.buf + sfx.buf + voice.buf
    peak = np.abs(mix).max()
    mix = mix * (0.9 / peak) if peak > 0.9 else mix
    n = len(mix)
    a, b = int(0.2 * SR), int(2.2 * SR)
    mix[:a] *= np.linspace(0, 1, a)[:, None]
    mix[n - b:] *= np.linspace(1, 0, b)[:, None]
    for name, buf in (("mix", mix), ("bgm", bgm.buf), ("sfx", sfx.buf), ("voice", voice.buf)):
        sf.write(OUT / f"{name}.wav", buf, SR, subtype="PCM_16")
    print("wrote", round(n / SR, 2), "s, pre-master peak", round(float(np.abs(mix).max()), 3))


if __name__ == "__main__":
    main()
