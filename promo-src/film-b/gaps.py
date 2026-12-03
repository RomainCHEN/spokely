"""Gap structure of narration clips: voiced segments and the pauses between them.

Usage: python -I gaps.py <dir with wav>
"""
import sys
from pathlib import Path
import numpy as np
import soundfile as sf

THRESH_DB = -45.0
HOP = 0.01

for p in sorted(Path(sys.argv[1]).glob("*.wav")):
    x, sr = sf.read(p, dtype="float32")
    if x.ndim > 1:
        x = x.mean(1)
    hop = int(sr * HOP)
    n = len(x) // hop
    rms = 20 * np.log10(np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1)) + 1e-12)
    voiced = rms > THRESH_DB
    edges = np.flatnonzero(np.diff(voiced.astype(int)))
    segs = []
    start = 0 if voiced[0] else None
    for e in edges:
        if voiced[e + 1]:
            start = e + 1
        elif start is not None:
            segs.append((start * HOP, (e + 1) * HOP))
            start = None
    if start is not None:
        segs.append((start * HOP, n * HOP))
    gaps = [(round(segs[i][1], 2), round(segs[i + 1][0] - segs[i][1], 2)) for i in range(len(segs) - 1)]
    big = [g for g in gaps if g[1] >= 0.08]
    voiced_s = sum(b - a for a, b in segs)
    print(f"{p.stem} dur={len(x)/sr:.2f} lead={segs[0][0]:.2f} tail={len(x)/sr-segs[-1][1]:.2f} voiced={voiced_s:.2f} gaps>=80ms={big}")
