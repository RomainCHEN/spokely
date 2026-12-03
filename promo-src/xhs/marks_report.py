"""Print the rectangles recorded at each hold (viewport css px) in compact form."""
import json
import sys
from pathlib import Path

marks = json.loads((Path(sys.argv[1]) / "marks.json").read_text())
t0 = next(m["t"] for m in marks if m["name"] == "ready")
for m in marks:
    r = m.get("rects")
    if not r:
        if "x" in m:
            print(f"{m['t'] - t0:6.2f} {m['name']:18s} tap at ({m['x']:.0f},{m['y']:.0f}) box=({m['box']['x']:.0f},{m['box']['y']:.0f},{m['box']['width']:.0f},{m['box']['height']:.0f})")
        continue
    print(f"{m['t'] - t0:6.2f} {m['name']:18s} scrollY={r['scrollY']:.0f}")
    for key in ("chips", "note"):
        if r.get(key):
            b = r[key]
            print(f"        {key}: ({b['x']:.0f},{b['y']:.0f},{b['w']:.0f},{b['h']:.0f})")
    for key in ("lines", "nucleus", "weak", "links", "joined", "tones"):
        for b in r[key][:8]:
            print(f"        {key:8s} ({b['x']:.0f},{b['y']:.0f},{b['w']:.0f},{b['h']:.0f}) {b['text']!r}")
