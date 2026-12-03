"""Prepare Film B narration at native speed (no tempo change).

Each raw MiMo clip is cut into voiced segments with the xhs voice_prep detector.
Every internal pause longer than its cap is shortened to the cap; shorter pauses
are left as they are. The default cap is <gap_keep> (never below 0.22 s). A line
in narration.json may set "pauseCaps" (a list, one cap per pause longer than
MERGE_GAP, in order; null = default) and "lead" (pre-roll before the first
voiced frame). Loudness is matched with voice_prep's target RMS and peak.

Writes <out>/<id>.wav (48 kHz mono PCM16) and <out>/clips.json.

Usage: python -I voice.py <raw dir> <out dir> <gap_keep>
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "xhs"))
import voice_prep  # noqa: E402

MIN_CAP = 0.22
NARRATION = json.loads((Path(__file__).resolve().parent / "narration.json").read_text())
LINES = {line["id"]: line for line in NARRATION["lines"]}


def tidy(x, sr, default_cap, caps, lead):
    segs = voice_prep.voiced_segments(x, sr)
    if len(segs) > 1:
        gap = segs[-1][0] - segs[-2][1]
        if gap >= voice_prep.STRAY_GAP and segs[-1][1] - segs[-1][0] <= voice_prep.STRAY_MAX:
            segs = segs[:-1]
    xf = int(voice_prep.XFADE * sr)
    pieces, pauses = [], []
    start = max(0.0, segs[0][0] - lead)
    onset = segs[0][0] - start
    out_t = 0.0
    for i in range(len(segs)):
        end = segs[i][1]
        if i + 1 < len(segs):
            gap = segs[i + 1][0] - end
            cap = caps[i] if i < len(caps) and caps[i] is not None else default_cap
            cap = max(cap, MIN_CAP)
            if gap <= cap:
                continue
            keep = cap / 2
            cut_end, next_start = end + keep, segs[i + 1][0] - keep
        else:
            cut_end, next_start = min(len(x) / sr, end + voice_prep.TAIL), None
        chunk = x[int(start * sr): int(cut_end * sr)].copy()
        chunk[:xf] *= np.linspace(0, 1, xf)
        chunk[-xf:] *= np.linspace(1, 0, xf)
        pieces.append(chunk)
        out_t += len(chunk) / sr
        if next_start is not None:
            pauses.append({"at": round(out_t - keep, 3), "raw": round(gap, 3), "kept": round(cap, 3)})
            start = next_start
    y = np.concatenate(pieces)
    voiced = np.concatenate([x[int(a * sr): int(b * sr)] for a, b in segs])
    rms_db = 20 * np.log10(np.sqrt((voiced ** 2).mean()) + 1e-12)
    gain = 10 ** ((voice_prep.TARGET_DB - rms_db) / 20)
    peak = np.abs(y).max() * gain
    if peak > voice_prep.PEAK:
        gain *= voice_prep.PEAK / peak
    return y * gain, pauses, round(onset, 3)


def main(src, dst, gap_keep):
    gap_keep = max(gap_keep, MIN_CAP)
    src, dst = Path(src), Path(dst)
    dst.mkdir(parents=True, exist_ok=True)
    info = {}
    for p in sorted(src.glob("l*.wav")):
        x, sr = sf.read(p, dtype="float32")
        if x.ndim > 1:
            x = x.mean(1)
        line = LINES.get(p.stem, {})
        y, pauses, onset = tidy(x, sr, gap_keep, line.get("pauseCaps", []), line.get("lead", voice_prep.LEAD))
        if sr == 24000:
            y = resample_poly(y, 2, 1)
        elif sr != 48000:
            raise SystemExit(f"{p.name}: unexpected sample rate {sr}")
        sf.write(dst / p.name, y.astype("float32"), 48000, subtype="PCM_16")
        info[p.stem] = {
            "duration": round(len(y) / 48000, 3),
            "onset": onset,
            "pauses": pauses,
            "rawDuration": round(len(x) / sr, 3),
            "peak": round(float(np.abs(y).max()), 3),
        }
        print(f"{p.stem} raw={len(x)/sr:5.2f} -> {len(y)/48000:5.2f}  pauses={[(q['at'], q['raw'], q['kept']) for q in pauses]}")
    (dst / "clips.json").write_text(json.dumps({"gapKeep": gap_keep, "tempo": 1.0, "clips": info}, indent=2))
    print("total", round(sum(c["duration"] for c in info.values()), 2))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], float(sys.argv[3]))
