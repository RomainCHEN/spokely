"""Silence profile of each narration clip: leading, trailing and internal pauses,
plus loudness. Usage: python voice_profile.py <voice dir>"""
import sys
from pathlib import Path
import numpy as np
import soundfile as sf

THRESH_DB = -42.0
MIN_PAUSE = 0.18

def profile(path):
    x, sr = sf.read(path, dtype="float32")
    if x.ndim > 1:
        x = x.mean(1)
    hop = int(sr * 0.01)
    n = len(x) // hop
    rms = np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1) + 1e-12)
    db = 20 * np.log10(rms)
    voiced = db > THRESH_DB
    idx = np.where(voiced)[0]
    lead = idx[0] * 0.01
    trail = (n - 1 - idx[-1]) * 0.01
    pauses = []
    start = None
    for i in range(idx[0], idx[-1] + 1):
        if not voiced[i] and start is None:
            start = i
        if voiced[i] and start is not None:
            if (i - start) * 0.01 >= MIN_PAUSE:
                pauses.append((round(start * 0.01, 2), round((i - start) * 0.01, 2)))
            start = None
    return len(x) / sr, lead, trail, pauses, 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-12), np.abs(x).max()

if __name__ == "__main__":
    for p in sorted(Path(sys.argv[1]).glob("*.wav")):
        d, lead, trail, pauses, rms_db, peak = profile(p)
        print(f"{p.stem:9s} dur={d:5.2f} lead={lead:4.2f} trail={trail:4.2f} rms={rms_db:6.1f}dB peak={peak:4.2f} pauses={pauses}")
