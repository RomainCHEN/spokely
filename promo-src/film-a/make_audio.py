"""Synthesize and master audio for Film A (Website, 16:9, English, no narration).

Reads .tmp/film-a/events.json and promo-src/film-a/data/tone.json so every
typing tick, mark whisper, tap thock, and F0-derived motif stays frame-accurate.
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

TMP = ROOT / ".tmp/film-a"
OUT = TMP / "audio"
OUT.mkdir(parents=True, exist_ok=True)

EVENTS = json.loads((TMP / "events.json").read_text())
TONE_DATA = json.loads((ROOT / "promo-src/film-a/data/tone.json").read_text())
DUR = float(EVENTS["dur"])
T = EVENTS["T"]

BPM = 76
BEAT = 60.0 / BPM
BAR = 4 * BEAT

D_MAJOR_SCALE = [50, 52, 54, 57, 59, 61, 62, 64, 66, 69, 71, 74]


def hz_to_midi(hz):
    return 69.0 + 12.0 * np.log2(hz / 440.0)


def extract_f0_motif():
    """Quantize the real YIN F0 curve of 'The hard part is the delivery.' to D major."""
    vals = [hz for _, hz in TONE_DATA.get("f0", []) if hz > 50]
    if not vals:
        return [62, 66, 69, 64, 62, 59, 57, 62]
    idx = np.linspace(0, len(vals) - 1, 8).astype(int)
    out = []
    for i in idx:
        m = hz_to_midi(vals[i]) + 5.0  # lift into warm felt register
        out.append(min(D_MAJOR_SCALE, key=lambda x: abs(x - m)))
    return out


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


def paper(dur=0.22, seed=0):
    n = int(dur * SR)
    env = np.sin(np.linspace(0, np.pi, n)) ** 2
    return norm(bandpass(noise(dur, seed), 900, 5200) * env, 1.0)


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


def decode_mp3(src_mp3, dst_wav):
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(src_mp3), "-ar", str(SR), "-ac", "1", str(dst_wav)],
        check=True,
    )
    x, sr = sf.read(dst_wav, dtype="float32")
    assert sr == SR
    return x


def build_voice():
    voice = Mix(DUR)
    # Beat 3 TONE: slice "The hard part is the delivery." [2.824, 4.642] from para-1.mp3
    p1 = decode_mp3(TMP / "audio/para-1.mp3", OUT / "para-1-48k.wav")
    w0, w1 = TONE_DATA["window"]
    s0, s1 = int(w0 * SR), min(len(p1), int(w1 * SR))
    hard_clip = fade_edges(normalize_voiced(p1[s0:s1], -17.5), 0.015, 0.020)
    voice.add(hard_clip, at=float(T["tone"]), gain=1.0)

    # Beat 6 LISTEN: crisp Maya reading from demo-0.t2.mp3 [0.00, 4.10 s] ("NYU." = 0.59 s)
    p0, sr = sf.read(TMP / "audio/maya-crisp.wav", dtype="float32")
    if p0.ndim > 1:
        p0 = p0.mean(axis=1)
    assert sr == SR
    p0 = fade_edges(normalize_voiced(p0, -17.5), 0.015, 0.030)
    voice.add(p0, at=float(T["listen"]), gain=1.0)
    return voice


def build_bgm():
    bgm = Mix(DUR)
    motif = extract_f0_motif()
    chords = [
        ([50, 54, 57, 61, 64], 38),  # Dmaj9
        ([47, 50, 54, 57, 61], 35),  # Bm9
        ([43, 47, 50, 54, 59], 43),  # Gmaj9
        ([45, 50, 52, 55, 59], 45),  # A7sus4
    ]
    bars = int(DUR / BAR) + 1
    end_t = float(T["end"])
    for bar in range(bars):
        t = bar * BAR
        if t >= end_t - 0.5:
            break
        tones, root = chords[bar % len(chords)]
        bgm.add(pad([mtof(m) for m in tones[1:]], min(BAR * 1.12, 3.6), detune=0.003, cutoff=960), at=t, gain=0.032)
        bgm.add(cello(mtof(root), min(BAR * 0.95, 3.2), 0.085), at=t + 0.04, gain=0.90, pan=-0.08)
        bgm.add(air(3.8, 0.004, seed=bar * 5 + 3), at=t, gain=0.8)
        # Keep the middle listen section more open, and play the F0 motif in opening & reveal
        if t < float(T["listen"]) - 1.0 or t > float(T["rehearse"]):
            for k in range(4):
                midi = motif[(bar * 4 + k) % len(motif)] + (12 if k == 2 else 0)
                vel = 0.060 if k == 0 else 0.044
                bgm.add(felt(mtof(midi), 2.0, vel, seed=bar * 19 + k), at=t + k * BEAT, gain=0.95, pan=0.16 if k % 2 else -0.14)

    # Final D major bloom on Beat 9
    bgm.add(pad([mtof(m) for m in [50, 54, 57, 61, 64, 69]], max(2.2, DUR - end_t), detune=0.003, cutoff=1100), at=end_t, gain=0.042)
    bgm.add(cello(mtof(38), max(2.2, DUR - end_t), 0.085), at=end_t, gain=0.85)
    bgm.add(felt(mtof(74), 3.4, 0.072, seed=902), at=end_t + 0.10, gain=0.78, pan=0.10)
    bgm.add(felt(mtof(81), 3.0, 0.048, seed=903), at=end_t + 1.10, gain=0.62, pan=-0.12)
    bgm.fade(0.8, 1.8)
    return bgm


def build_sfx():
    sfx = Mix(DUR)
    # Soft varied key ticks during Beats 1-2 typing
    for i, ts in enumerate(EVENTS.get("charTimesA", []) + EVENTS.get("charTimesB", [])):
        freq = 1650 + ((i * 293) % 700)
        sfx.add(click(freq, 0.011, seed=500 + i), at=float(ts), gain=0.085, pan=-0.12 + 0.04 * (i % 7))
        sfx.add(tap(420 + (i % 5) * 40), at=float(ts) + 0.002, gain=0.032)

    # Pen-on-paper whispers on mark arrivals
    for i, key in enumerate(["breath", "weak", "focus", "tone", "link"]):
        ts = float(T[key])
        sfx.add(paper(0.22, seed=100 + i), at=ts, gain=0.09, pan=-0.08 + 0.04 * i)
        sfx.add(pop(460 + 40 * i, 780, 0.06), at=ts + 0.015, gain=0.042)

    # Reveal settle + hard cut accent into Hands On
    sfx.add(whoosh(0.55, 280, 2100, seed=11), at=float(T["reveal"]), gain=0.085)
    sfx.add(chime(880.0, 1.8), at=float(T["cutHands"]), gain=0.08)
    sfx.add(paper(0.24, seed=12), at=float(T["paste0"]), gain=0.07)

    # Felt thocks on Score button, toggles, play, rehearse
    sfx.add(tap(540), at=float(T["tapScore"]), gain=0.22)
    sfx.add(click(1950, 0.013, seed=21), at=float(T["tapScore"]) + 0.005, gain=0.10)
    for i, tg in enumerate(T["toggles"]):
        sfx.add(pop(520 + 40 * i, 760, 0.05), at=float(tg["off"]), gain=0.055)
        sfx.add(pop(680 + 40 * i, 920, 0.05), at=float(tg["on"]), gain=0.050)

    sfx.add(tap(540), at=float(T["tapPlay"]), gain=0.22)
    sfx.add(click(2000, 0.012, seed=22), at=float(T["tapPlay"]) + 0.005, gain=0.10)

    sfx.add(whoosh(0.55, 240, 2000, seed=23), at=float(T["rehearse"]), gain=0.11)
    sfx.add(thud(0.38, seed=24), at=float(T["rehearse"]) + 0.05, gain=0.13)
    sfx.add(paper(0.28, seed=25), at=float(T["print"]), gain=0.095)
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
    sfx.duck(duck * 0.5, depth_db=4.0)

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
