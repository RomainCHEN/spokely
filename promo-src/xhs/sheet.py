"""Contact sheet of the screen capture at each named mark (plus an offset in seconds).
Usage: python -I sheet.py <capture dir> <frames dir> <out png> [offset=0.4]"""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw

cap, frames, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
offset = float(sys.argv[4]) if len(sys.argv) > 4 else 0.4
index = json.loads((cap / "frames-index.json").read_text())
marks = [m for m in json.loads((cap / "marks.json").read_text()) if "rects" not in m or m["name"] in ("playing",)]
seen, picks = set(), []
for m in marks:
    if m["name"] in seen or m["name"] == "scrollY":
        continue
    seen.add(m["name"])
    t = m["t"] + offset
    best = min(index, key=lambda f: abs(f["ts"] - t) if f["ts"] <= t else 9e9)
    picks.append((m["name"], best["i"]))
W, H = 234, 506
cols = 6
rows = (len(picks) + cols - 1) // cols
sheet = Image.new("RGB", (cols * W, rows * (H + 18)), "white")
d = ImageDraw.Draw(sheet)
for k, (name, i) in enumerate(picks):
    im = Image.open(frames / f"{i:05d}.jpg").resize((W, H), Image.LANCZOS)
    x, y = (k % cols) * W, (k // cols) * (H + 18)
    sheet.paste(im, (x, y + 18))
    d.text((x + 3, y + 3), f"{name} #{i}", fill="black")
sheet.save(out)
print(out, len(picks))
