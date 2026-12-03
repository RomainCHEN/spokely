"""Tidy the raw MiMo narration clips.

- trims leading/trailing silence
- drops a stray final sound that follows a long gap (the voice sometimes adds a
  chuckle or breath after the last word)
- caps internal pauses at 0.30 s (keeps both edges of the gap, crossfaded)
- evens the voiced level across lines
- resamples 24 kHz -> 48 kHz

Writes .tmp/xhs/voice-clean/<id>.wav and .tmp/xhs/voice-clean/clips.json with, per
clip, the duration and the output times of the pauses (used to time subtitles).

Usage: python -I voice_prep.py <raw dir> <out dir>
"""
import json
import sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

THRESH_DB = -45.0
HOP = 0.01
GAP_KEEP = 0.30          # internal pauses longer than this are shortened to it
MERGE_GAP = 0.12         # gaps shorter than this are inside a phrase
STRAY_GAP = 0.60         # a final voiced bit after a gap this long, if short, is a stray sound
STRAY_MAX = 0.60
TARGET_DB = -20.0        # voiced RMS
PEAK = 0.89
LEAD = 0.06
TAIL = 0.18
XFADE = 0.012


def voiced_segments(x, sr):
    hop = int(sr * HOP)
    n = len(x) // hop
    rms = np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)
    voiced = 20 * np.log10(rms) > THRESH_DB
    segs = []
    start = None
    for i, v in enumerate(voiced):
        if v and start is None:
            start = i
        if not v and start is not None:
            segs.append([start, i])
            start = None
    if start is not None:
        segs.append([start, n])
    merged = []
    for s in segs:
        if merged and (s[0] - merged[-1][1]) * HOP < MERGE_GAP:
            merged[-1][1] = s[1]
        else:
            merged.append(s)
    return [(a * HOP, b * HOP) for a, b in merged]


def tidy(x, sr):
    segs = voiced_segments(x, sr)
    if len(segs) > 1:
        gap = segs[-1][0] - segs[-2][1]
        if gap >= STRAY_GAP and segs[-1][1] - segs[-1][0] <= STRAY_MAX:
            segs = segs[:-1]
    pieces = []
    breaks = []
    out_t = 0.0
    xf = int(XFADE * sr)

    def push(a, b, lead_fade=False):
        nonlocal out_t
        chunk = x[int(a * sr): int(b * sr)].copy()
        if len(chunk) < 2 * xf:
            return
        chunk[:xf] *= np.linspace(0, 1, xf)
        chunk[-xf:] *= np.linspace(1, 0, xf)
        pieces.append(chunk)
        out_t += len(chunk) / sr

    first = max(0.0, segs[0][0] - LEAD)
    cur = first
    for i, (a, b) in enumerate(segs):
        if i == 0:
            seg_start = first
        else:
            gap = a - segs[i - 1][1]
            if gap > GAP_KEEP:
                keep = GAP_KEEP / 2
                push(cur, segs[i - 1][1] + keep)
                breaks.append(round(out_t, 3))
                seg_start = a - keep
            else:
                if gap > 0.15:
                    breaks.append(round(out_t + (segs[i - 1][1] - cur) + gap / 2, 3))
                seg_start = cur
        cur = seg_start
        # voiced segment end; the next iteration decides where this chunk really ends
        if i == len(segs) - 1:
            push(cur, min(len(x) / sr, b + TAIL))
    y = np.concatenate(pieces)
    voiced = np.concatenate([x[int(a * sr): int(b * sr)] for a, b in segs])
    rms_db = 20 * np.log10(np.sqrt((voiced ** 2).mean()) + 1e-12)
    gain = 10 ** ((TARGET_DB - rms_db) / 20)
    peak = np.abs(y).max() * gain
    if peak > PEAK:
        gain *= PEAK / peak
    return y * gain, breaks


def main(src, dst):
    src, dst = Path(src), Path(dst)
    dst.mkdir(parents=True, exist_ok=True)
    info = {}
    for p in sorted(src.glob("*.wav")):
        x, sr = sf.read(p, dtype="float32")
        if x.ndim > 1:
            x = x.mean(1)
        y, breaks = tidy(x, sr)
        y48 = resample_poly(y, 2, 1).astype("float32") if sr == 24000 else y
        sf.write(dst / p.name, y48, 48000, subtype="PCM_16")
        info[p.stem] = {"duration": round(len(y48) / 48000, 3), "breaks": breaks, "rawDuration": round(len(x) / sr, 3)}
        print(f"{p.stem:9s} raw={len(x)/sr:5.2f} -> {len(y48)/48000:5.2f}  breaks={breaks}")
    (dst / "clips.json").write_text(json.dumps(info, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
