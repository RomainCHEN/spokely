"""Crops the cover's phone-score picture from the recorded screen frames (real UI,
no edits): paragraph 1 with the 调核 and 弱读 marks, at the moment the narration
names them. Writes .tmp/xhs/cover-card.png (936 x 640).
"""
import bisect
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
TMP = ROOT / ".tmp/xhs"
plan = json.loads((TMP / "plan.json").read_text())
marks = json.loads((TMP / "capture/marks.json").read_text())
index = json.loads((TMP / "capture/frames-index.json").read_text())
t0 = next(m["t"] for m in marks if m["name"] == "ready")
V = 21.0  # weak layer on, paragraph 1 settled, before the camera moves on
ts = [f["ts"] for f in index]
i = max(0, bisect.bisect_right(ts, t0 + (V - plan["screenStart"])) - 1)
im = Image.open(TMP / "frames" / f"{i:05d}.jpg").convert("RGB")
k = im.width / 390
W, H = 936, 640
w_css = 336
h_css = w_css * H / W
cy = 312  # 322 cut off the top of the "第 1 段" button
box = ((195 - w_css / 2) * k, (cy - h_css / 2) * k, (195 + w_css / 2) * k, (cy + h_css / 2) * k)
im.resize((W, H), Image.LANCZOS, box=box).save(TMP / "cover-card.png")
print("frame", i, "css window y", round(cy - h_css / 2), "-", round(cy + h_css / 2))
