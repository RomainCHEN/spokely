"""Montage of PNG/JPG stills in one directory, labelled by file name.
Usage: python montage.py <dir> <out.png> [cols=4] [width=270]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

src, out = Path(sys.argv[1]), Path(sys.argv[2])
cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4
tw = int(sys.argv[4]) if len(sys.argv) > 4 else 270
files = sorted(p for p in src.iterdir() if p.suffix.lower() in (".png", ".jpg"))
first = Image.open(files[0])
th = int(tw * first.height / first.width)
rows = (len(files) + cols - 1) // cols
sheet = Image.new("RGB", (cols * tw, rows * (th + 18)), "white")
d = ImageDraw.Draw(sheet)
for k, p in enumerate(files):
    im = Image.open(p).convert("RGB").resize((tw, th), Image.LANCZOS)
    x, y = (k % cols) * tw, (k // cols) * (th + 18)
    sheet.paste(im, (x, y + 18))
    d.text((x + 4, y + 3), p.stem, fill="black")
sheet.save(out)
print(out, len(files))
