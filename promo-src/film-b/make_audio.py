"""Synthesize and master audio for Film B (Xiaohongshu, 9:16, male narration).

Reads .tmp/film-b/events.json and promo-src/film-b/data/ref.json so every
foley event, ducking envelope, and F0-derived motif stays frame-accurate.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "promo-src/xhs"))

from synth import (  # noqa: E402
    SR,
    Mix,
    adsr,
    bandpass,
    chime,
    click,
    envelope_follow,
    expdecay,
    lowpass,
    mtof,
    noise,
    norm,
    osc,
    pad,
    pop,
    t_axis,
    tap,
    thud,
    whoosh,
)

TMP = ROOT / ".tmp/film-b"
OUT = TMP / "audio"
OUT.mkdir(parents=True, exist_ok=True)

EVENTS = json.loads((TMP / "events.json").read_text())
REF_DATA = json.loads((ROOT / "promo-src/film-b/data/ref.json").read_text())
DUR = float(EVENTS["dur"])
START = EVENTS["start"]
T = EVENTS["T"]

BPM = 88
BEAT = 60.0 / BPM
BAR = 4 * BEAT

D_MAJOR_SCALE = [50, 52, 54, 57, 59, 61, 62, 64, 66, 69, 71, 74]


def quantize_midi(midi_val):
    return min(D_MAJOR_SCALE, key=lambda m: abs(m - midi_val))


def extract_f0_motif():
    """Sample voiced semitones from ref.json and quantize to D major."""
    st = [v for v in REF_DATA.get("st", []) if v is not None]
    if not st:
        return [62, 66, 69, 64, 62, 59, 62, 64]
    idx = np.linspace(0, len(st) - 1, 8).astype(int)
    return [quantize_midi(62 + st[i]) for i in idx]


def felt(freq, dur, amp=0.06, seed=0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = (1 - np.exp(-t / 0.012)) * np.exp(-t / 1.45)
    body = (
        0.72 * osc(freq, dur)
        + 0.19 * osc(freq * 2.002, dur)
        + 0.08 * osc(freq * 3.006, dur)
        + 0.035 * osc(freq * 4.01, dur)
    ) * env
    body += 0.10 * osc(freq * 1.0015, dur, "triangle") * env
    body = lowpass(body, 2400)
    hammer = bandpass(noise(0.028, seed), 1800, 6200) * expdecay(int(0.028 * SR), 0.006)
    out = norm(body, 0.9)
    out[: len(hammer)] += 0.10 * hammer
    return norm(out, 1.0) * amp


def cello(freq, dur, amp=0.085):
    n = int(dur * SR)
    t = np.arange(n) / SR
    vib = 1 + 0.0032 * np.sin(2 * np.pi * 4.7 * t)
    env = adsr(n, a=0.28, d=0.4, s=0.72, r=1.2)
    x = 0.72 * osc(freq * vib, dur, "saw") + 0.28 * osc(freq * vib * 0.5, dur)
    return norm(lowpass(x, 520) * env, 1.0) * amp


def air(dur, amp=0.004, seed=0):
    t = t_axis(dur)
    cutoff = 700 + 180 * np.sin(2 * np.pi * 0.08 * t + 1)
    return norm(lowpass(noise(dur, seed, "pink"), cutoff)) * amp


def paper(dur=0.20, seed=0):
    n = int(dur * SR)
    env = np.sin(np.linspace(0, np.pi, n)) ** 2
    return norm(bandpass(noise(dur, seed), 900, 5200) * env, 1.0)


def flat_tone(freq=880.0, dur=0.58):
    n = int(dur * SR)
    t = np.arange(n) / SR
    env = np.minimum(1.0, t / 0.025) * np.minimum(1.0, (dur - t) / 0.06)
    return (0.85 * osc(freq, dur) + 0.15 * osc(freq * 2, dur)) * np.maximum(0.0, env)


def voiced_rms_db(x):
    frame = int(0.02 * SR)
    m = len(x) // frame
    if m == 0:
        return -30.0
    blocks = x[: m * frame].reshape(m, frame)
    rms = np.sqrt((blocks ** 2).mean(axis=1) + 1e-12)
    thresh = rms.max() * 0.12
    active = blocks[rms >= thresh]
    if active.size == 0:
        active = blocks
    return float(20 * np.log10(np.sqrt((active ** 2).mean()) + 1e-12))


def normalize_voiced(x, target_db):
    db = voiced_rms_db(x)
    return (x * (10 ** ((target_db - db) / 20))).astype("float32")


def fade_edges(x, a_s=0.015, r_s=0.020):
    y = x.copy()
    a = min(len(y) // 4, int(a_s * SR))
    r = min(len(y) // 4, int(r_s * SR))
    if a > 0:
        y[:a] *= np.linspace(0, 1, a)
    if r > 0:
        y[-r:] *= np.linspace(1, 0, r)
    return y


def decode_ref_clip():
    wav_path = OUT / "tts-1-48k.wav"
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", str(ROOT / ".tmp/xhs/capture/tts-1.mp3"),
            "-ar", str(SR), "-ac", "1",
            str(wav_path),
        ],
        check=True,
    )
    x, sr = sf.read(wav_path, dtype="float32")
    assert sr == SR
    s0 = int(0.05 * SR)
    s1 = min(len(x), int(5.80 * SR))
    return fade_edges(x[s0:s1], 0.015, 0.080)


def build_voice():
    narr_mix = Mix(DUR)
    for k, st_t in START.items():
        x, sr = sf.read(TMP / "voice/final" / f"{k}.wav", dtype="float32")
        if x.ndim > 1:
            x = x.mean(axis=1)
        assert sr == SR
        x = fade_edges(normalize_voiced(x, -18.0), 0.010, 0.025)
        narr_mix.add(x, at=float(st_t), gain=1.0)

    # Reference clip plays during T.ref..T.refEnd, ducked by -10 dB while l06 speaks,
    # leaving ~33.1..34.65 clean English reading before l07 starts.
    ref_mix = Mix(DUR)
    ref = normalize_voiced(decode_ref_clip(), -19.0)
    ref_start = float(T["ref"])
    max_len = int(max(0.2, float(START["l07"]) - ref_start - 0.02) * SR)
    if len(ref) > max_len:
        ref = fade_edges(ref[:max_len], 0.015, 0.18)
    ref_mix.add(ref, at=ref_start, gain=1.0)

    narr_env = envelope_follow(narr_mix.buf.mean(1), attack=0.12, release=0.30)
    ref_mix.duck(narr_env, depth_db=10.0)

    voice = Mix(DUR)
    voice.buf = narr_mix.buf + ref_mix.buf
    return voice


def build_bgm():
    bgm = Mix(DUR)
    motif = extract_f0_motif()
    chords = {
        "Bm9": ([47, 50, 54, 57, 61], 35),
        "Gmaj9": ([43, 47, 50, 54, 59], 43),
        "Dmaj9": ([50, 54, 57, 61, 64], 38),
        "A7sus4": ([45, 50, 52, 55, 59], 45),
    }
    progression = ["Bm9", "Gmaj9"] + ["Dmaj9", "Bm9", "Gmaj9", "A7sus4"] * 8
    bars = int(DUR / BAR) + 1
    end_t = float(T["end"])
    for bar in range(bars):
        t = bar * BAR
        if t >= end_t - 0.6:
            break
        name = progression[bar]
        tones, root = chords[name]
        bgm.add(pad([mtof(m) for m in tones[1:]], min(BAR * 1.12, 3.4), detune=0.003, cutoff=980), at=t, gain=0.028)
        bgm.add(cello(mtof(root), min(BAR * 0.95, 3.0), 0.080), at=t + 0.04, gain=0.9, pan=-0.08)
        bgm.add(air(3.6, 0.004, seed=bar * 5 + 3), at=t, gain=0.75)
        calm = 0.55 if t < 4.0 else 1.0
        for k in range(8):
            midi = motif[(bar * 2 + k) % len(motif)] + (12 if k % 4 == 2 else 0)
            vel = (0.055 if k % 4 == 0 else 0.038) * calm
            bgm.add(felt(mtof(midi), 1.5, vel, seed=bar * 17 + k), at=t + k * BEAT / 2, gain=0.95, pan=0.16 if k % 2 else -0.14)

    # Warm D major resolution bloom on end card
    bgm.add(pad([mtof(m) for m in [50, 54, 57, 61, 64, 69]], max(2.0, DUR - end_t), detune=0.003, cutoff=1100), at=end_t, gain=0.038)
    bgm.add(cello(mtof(38), max(2.0, DUR - end_t), 0.080), at=end_t, gain=0.8)
    bgm.add(felt(mtof(74), 3.6, 0.065, seed=902), at=end_t + 0.10, gain=0.75, pan=0.1)
    bgm.add(felt(mtof(81), 3.2, 0.042, seed=903), at=end_t + 1.20, gain=0.6, pan=-0.15)
    bgm.fade(0.8, 1.8)
    return bgm


def build_sfx():
    sfx = Mix(DUR)
    # Opening cover intro: soft paper brush + warm felt chord
    sfx.add(paper(0.24, seed=90), at=0.04, gain=0.07)
    sfx.add(chime(587.33, 1.2), at=0.06, gain=0.075)
    sfx.add(chime(880.00, 1.2), at=0.14, gain=0.055)
    # Hook: comic flatline beep + warm upward jolt
    sfx.add(flat_tone(880.0, 0.58), at=float(T["ping"]), gain=0.045)
    sfx.add(chime(587.33, 1.3), at=float(T["jolt"]), gain=0.09)
    sfx.add(chime(880.00, 1.4), at=float(T["jolt"]) + 0.08, gain=0.07)

    # Score marks (pen-on-paper whisper + soft pop)
    for i, key in enumerate(["breath", "stress", "weak", "tone", "arc"]):
        ts = float(T[key])
        sfx.add(paper(0.20, seed=100 + i), at=ts, gain=0.085, pan=-0.08 + 0.04 * i)
        sfx.add(pop(460 + 40 * i, 780, 0.06), at=ts + 0.02, gain=0.04)

    # Phone taps (felt thock)
    for key in ["tapTA", "tapScore", "tapPlay"]:
        ts = float(T[key])
        sfx.add(tap(520), at=ts, gain=0.22)
        sfx.add(click(1900, 0.012, seed=int(ts * 10)), at=ts + 0.006, gain=0.10)

    # Scene transitions
    sfx.add(whoosh(0.50, 260, 2000, seed=14), at=float(T["ring"]), gain=0.10)
    sfx.add(thud(0.35, seed=15), at=float(T["ring"]) + 0.05, gain=0.12)
    sfx.add(paper(0.28, seed=16), at=float(T["print"]), gain=0.09)
    for i, ts in enumerate(T["cards"]):
        sfx.add(pop(420 + 60 * i, 660 + 60 * i, 0.07), at=float(ts), gain=0.07, pan=-0.1 + 0.1 * i)
    sfx.add(chime(1174.66, 2.2), at=float(T["end"]) + 0.05, gain=0.10)
    sfx.fade(0.02, 0.6)
    return sfx


def loudnorm_master(raw_wav, master_wav):
    p1 = subprocess.run(
        [
            "ffmpeg", "-v", "info", "-y", "-i", str(raw_wav),
            "-af", "loudnorm=I=-14:TP=-1.8:LRA=11:print_format=json",
            "-f", "null", "-",
        ],
        capture_output=True, text=True, check=True,
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p1.stderr, re.S)
    stats = json.loads(m.group(0))
    af = (
        f"loudnorm=I=-14:TP=-1.8:LRA=11:linear=true:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}"
    )
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y", "-i", str(raw_wav),
            "-af", af, "-t", f"{DUR:.6f}",
            "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le",
            str(master_wav),
        ],
        check=True,
    )


def main():
    voice = build_voice()
    bgm = build_bgm()
    sfx = build_sfx()

    env = envelope_follow(voice.buf.mean(1), attack=0.12, release=0.40)
    duck = np.zeros(len(bgm.buf))
    duck[: len(env)] = env[: len(duck)]
    bgm.duck(duck, depth_db=9.0)
    sfx.duck(duck * 0.6, depth_db=5.0)

    mix = bgm.buf + sfx.buf + voice.buf
    target_n = int(round(DUR * SR))
    mix = mix[:target_n]
    peak = float(np.abs(mix).max())
    if peak > 0.92:
        mix = mix * (0.92 / peak)

    raw_wav = OUT / "mix-raw.wav"
    master_wav = OUT / "master.wav"
    sf.write(raw_wav, mix, SR, subtype="PCM_16")
    sf.write(OUT / "voice.wav", voice.buf[:target_n], SR, subtype="PCM_16")
    sf.write(OUT / "bgm.wav", bgm.buf[:target_n], SR, subtype="PCM_16")
    sf.write(OUT / "sfx.wav", sfx.buf[:target_n], SR, subtype="PCM_16")
    loudnorm_master(raw_wav, master_wav)
    print(f"wrote {master_wav} ({target_n / SR:.3f} s)")


if __name__ == "__main__":
    main()
