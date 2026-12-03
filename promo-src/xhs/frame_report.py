"""Frame timing report for the screen capture: first-frame offset against the event
clock, inter-frame gap distribution, and the longest gaps."""
import json
import sys
from pathlib import Path
import numpy as np

cap = Path(sys.argv[1])
index = json.loads((cap / "frames-index.json").read_text())
marks = json.loads((cap / "marks.json").read_text())
ts = np.array([f["ts"] for f in index])
print("first frame ts", ts[0], "first mark", marks[0]["t"], "diff", round(ts[0] - marks[0]["t"], 3))
gaps = np.diff(ts)
print("frames", len(ts), "span", round(ts[-1] - ts[0], 2))
print("gap percentiles (ms) 50/90/99/max", [round(float(np.percentile(gaps, q)) * 1000) for q in (50, 90, 99, 100)])
for m in marks:
    if "rects" in m:
        continue
    near = np.argmin(np.abs(ts - m["t"]))
    window = gaps[max(0, near - 5): near + 25]
    print(f"{m['name']:22s} t={m['t'] - ts[0]:6.2f}  frames/s near={1 / max(window.mean(), 1e-3):5.1f}")
big = np.argsort(gaps)[-6:][::-1]
print("longest gaps", [(round(float(ts[i] - ts[0]), 2), round(float(gaps[i]), 2)) for i in big])
