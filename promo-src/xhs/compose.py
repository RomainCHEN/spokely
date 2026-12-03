"""Composes the film's picture: paper background, hook layers, the recorded phone
screen seen through a moving camera window, tap ripples, callouts, legend, step
labels, subtitles and the end card. Every pixel is a function of the video time.

Usage:
  python compose.py --stills 3.0,8.5,... [--out dir]      # PNG stills for review
  python compose.py --video out.mp4 [--from a --to b]     # encode (run under bin/locked.sh)
"""
import argparse
import bisect
import functools
import json
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
TMP = ROOT / ".tmp/xhs"
W, H, FPS = 1080, 1920, 30
PAPER = (244, 237, 224)
INK = (25, 21, 16)
ACCENT = (216, 70, 42)
CARD_X, CARD_Y, CARD_W, CARD_H = 48, 290, 984, 1020
CARD_R = 40
VIEW_W = 390

plan = json.loads((TMP / "plan.json").read_text())
cues = json.loads((TMP / "cues.json").read_text())
marks = json.loads((TMP / "capture/marks.json").read_text())
findex = json.loads((TMP / "capture/frames-index.json").read_text())
ov_index = json.loads((TMP / "overlays/index.json").read_text())
FRAMES = TMP / "frames"
TS = [f["ts"] for f in findex]
T0 = next(m["t"] for m in marks if m["name"] == "ready")
CUT_AT, SKIP = plan["cut"]["at"], plan["cut"]["skip"]
END = plan["end"]
L = plan["lines"]


# ---------------------------------------------------------------- easing
def clamp01(u):
    return max(0.0, min(1.0, u))


def ease_io(u):
    u = clamp01(u)
    return 4 * u ** 3 if u < 0.5 else 1 - (-2 * u + 2) ** 3 / 2


def ease_out(u):
    return 1 - (1 - clamp01(u)) ** 3


def back_out(u):
    u = clamp01(u)
    c1 = 1.70158
    return 1 + (c1 + 1) * (u - 1) ** 3 + c1 * (u - 1) ** 2


def ramp(v, a, b):
    return clamp01((v - a) / (b - a)) if b > a else float(v >= a)


def window(v, a, b, fin=0.2, fout=0.2):
    """1 inside [a, b] with linear fades of fin / fout at the ends."""
    return min(ramp(v, a, a + fin), 1 - ramp(v, b - fout, b))


# ---------------------------------------------------------------- overlays
@functools.lru_cache(maxsize=None)
def overlay(name):
    im = Image.open(TMP / "overlays" / f"{name}.png").convert("RGBA")
    return im.convert("RGB"), im.getchannel("A")


def paste(frame, im, x, y, op=1.0):
    """Alpha-paste an RGB image with a mask, clipped to the frame."""
    if op <= 0.003:
        return
    rgb, alpha = im
    if op < 0.999:
        alpha = alpha.point([int(i * op) for i in range(256)])
    frame.paste(rgb, (int(round(x)), int(round(y))), alpha)


def paste_transformed(frame, name, cx, cy, scale, angle, op):
    rgb, alpha = overlay(name)
    im = Image.merge("RGBA", (*rgb.split(), alpha))
    w, h = im.size
    im = im.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.BICUBIC)
    if angle:
        im = im.rotate(angle, resample=Image.BICUBIC, expand=True)
    paste(frame, (im.convert("RGB"), im.getchannel("A")), cx - im.width / 2, cy - im.height / 2, op)


# ---------------------------------------------------------------- background and card plate
def build_background():
    bg = np.empty((H, W, 3), np.float32)
    bg[:] = PAPER
    grain = np.asarray(Image.open(ROOT / "promo-src/xhs/assets/grain.png").convert("L"), np.float32) / 255.0
    reps = (H // grain.shape[0] + 1, W // grain.shape[1] + 1)
    g = np.tile(grain, reps)[:H, :W]
    bg *= (1 - 0.11 + 0.11 * g)[..., None]
    return Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8))


def rounded_mask(w, h, r, ss=4):
    m = Image.new("L", (w * ss, h * ss), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * ss - 1, h * ss - 1), r * ss, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def build_shadow(pad=90):
    size = (CARD_W + 2 * pad, CARD_H + 2 * pad)
    layer = Image.new("L", size, 0)
    ImageDraw.Draw(layer).rounded_rectangle((pad, pad + 26, pad + CARD_W, pad + 26 + CARD_H), CARD_R, fill=255)
    layer = layer.filter(ImageFilter.GaussianBlur(34)).point([int(i * 0.30) for i in range(256)])
    rgb = Image.new("RGB", size, INK)
    return (rgb, layer), pad


def build_ring(ss=4):
    m = Image.new("L", (CARD_W * ss, CARD_H * ss), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle((0, 0, CARD_W * ss - 1, CARD_H * ss - 1), CARD_R * ss, outline=255, width=3 * ss)
    m = m.resize((CARD_W, CARD_H), Image.LANCZOS).point([int(i * 0.20) for i in range(256)])
    return Image.new("RGB", (CARD_W, CARD_H), INK), m


BG = build_background()
SHADOW, SHADOW_PAD = build_shadow()
RING = build_ring()
CARD_MASK = rounded_mask(CARD_W, CARD_H, CARD_R)


# ---------------------------------------------------------------- screen frames
def wall(v):
    return T0 + (v - plan["screenStart"]) + (SKIP if v >= CUT_AT else 0.0)


def wall_pre(v):
    return T0 + (v - plan["screenStart"])


@functools.lru_cache(maxsize=6)
def load_frame(i):
    return Image.open(FRAMES / f"{i:05d}.jpg").convert("RGB")


def frame_index(t):
    return max(0, bisect.bisect_right(TS, t) - 1)


# camera keyframes: (video time, window centre x, centre y, window width) in viewport css px
CAM = [
    (5.5, 195, 270, 390),
    (8.3, 195, 270, 390),
    (9.0, 195, 632, 390),
    (10.9, 195, 632, 390),
    (11.5, 195, 472, 390),
    (14.0, 195, 472, 390),
    (14.9, 195, 282, 390),
    (15.2, 195, 282, 390),
    (19.3, 195, 300, 352),
    (19.55, 195, 282, 390),
    (20.9, 195, 282, 390),
    (21.4, 195, 620, 390),
    (24.0, 195, 620, 390),
    (24.6, 195, 282, 390),
    (26.4, 195, 282, 390),
    (31.9, 195, 295, 366),
    (33.0, 195, 432, 390),
    (34.0, 195, 432, 390),
    (34.4, 195, 545, 390),
    (37.7, 195, 545, 390),
    (38.05, 195, 432, 390),
    (40.4, 195, 432, 390),
    (41.2, 195, 430, 390),
    (50.0, 195, 430, 390),
]


def camera(v):
    if v <= CAM[0][0]:
        return CAM[0][1:]
    for a, b in zip(CAM, CAM[1:]):
        if a[0] <= v < b[0]:
            u = ease_io((v - a[0]) / (b[0] - a[0]))
            return tuple(a[k] + (b[k] - a[k]) * u for k in (1, 2, 3))
    return CAM[-1][1:]


class View:
    def __init__(self, v):
        self.cx, self.cy, self.w = camera(v)
        self.h = self.w * CARD_H / CARD_W
        self.left = self.cx - self.w / 2
        self.top = self.cy - self.h / 2
        self.s = CARD_W / self.w

    def pt(self, x, y):
        return CARD_X + (x - self.left) * self.s, CARD_Y + (y - self.top) * self.s

    def inside(self, x, y, pad=0):
        return self.left - pad <= x <= self.left + self.w + pad and self.top - pad <= y <= self.top + self.h + pad


def screen_card(v, view):
    def crop(t):
        im = load_frame(frame_index(t))
        k = im.width / VIEW_W
        left = max(0.0, min(VIEW_W - view.w, view.left))
        top = max(0.0, min(im.height / k - view.h, view.top))
        return im.resize((CARD_W, CARD_H), Image.LANCZOS, box=(left * k, top * k, (left + view.w) * k, (top + view.h) * k))

    a = crop(wall(v))
    if CUT_AT <= v < CUT_AT + 0.15:
        b = crop(wall_pre(v))
        a = Image.blend(b, a, ease_io((v - CUT_AT) / 0.15))
    return a


# ---------------------------------------------------------------- drawing helpers (anti-aliased)
def patch(frame, x0, y0, w, h, draw, op=1.0, ss=3):
    x0, y0, w, h = int(x0), int(y0), int(math.ceil(w)), int(math.ceil(h))
    if w <= 0 or h <= 0 or op <= 0.003:
        return
    big = Image.new("RGBA", (w * ss, h * ss), (0, 0, 0, 0))
    draw(ImageDraw.Draw(big), ss)
    small = big.resize((w, h), Image.LANCZOS)
    paste(frame, (small.convert("RGB"), small.getchannel("A")), x0, y0, op)


def card_clip_ok(frame_xy, w, h):
    x, y = frame_xy
    return CARD_X - 20 <= x and x + w <= CARD_X + CARD_W + 20 and CARD_Y - 20 <= y and y + h <= CARD_Y + CARD_H + 20


def ring_rect(frame, view, r, pad, op, fill=0.0, width=3.4, color=ACCENT):
    x, y = view.pt(r["x"] - pad, r["y"] - pad)
    w, h = (r["w"] + 2 * pad) * view.s, (r["h"] + 2 * pad) * view.s
    if y + h < CARD_Y or y > CARD_Y + CARD_H:
        return None
    m = 6

    def draw(d, ss):
        box = (m * ss, m * ss, (m + w) * ss, (m + h) * ss)
        if fill:
            d.rounded_rectangle(box, 14 * ss, fill=(*color, int(255 * fill)))
        if width:
            d.rounded_rectangle(box, 14 * ss, outline=(*color, 255), width=int(width * ss))

    patch(frame, x - m, y - m, w + 2 * m, h + 2 * m, draw, op)
    return x, y, w, h


def bar_rect(frame, view, r, op, thick=9, color=ACCENT):
    x, y = view.pt(r["x"], r["y"])
    w, h = r["w"] * view.s, thick
    m = 4

    def draw(d, ss):
        d.rounded_rectangle((m * ss, m * ss, (m + w) * ss, (m + h) * ss), h / 2 * ss, fill=(*color, 255))

    patch(frame, x - m, y + 2 - m, w + 2 * m, h + 2 * m, draw, op)
    return x, y, w, h


def ripple(frame, x, y, u):
    r = 26 + 54 * ease_out(u)
    op = (1 - u) ** 1.5
    size = int(2 * r + 12)

    def draw(d, ss):
        c = size / 2 * ss
        d.ellipse((c - r * ss, c - r * ss, c + r * ss, c + r * ss), fill=(*ACCENT, 46), outline=(*ACCENT, 255), width=int(4 * ss))
        d.ellipse((c - 10 * ss, c - 10 * ss, c + 10 * ss, c + 10 * ss), fill=(*ACCENT, 255))

    patch(frame, x - size / 2, y - size / 2, size, size, draw, op * 0.95)


def tag(frame, name, x, y, op):
    paste(frame, overlay(f"tag-{name}"), x, y, op)


# ---------------------------------------------------------------- data from the capture
def rects_of(name):
    return next(m for m in marks if m["name"] == name)["rects"]


R_STREAM, R_CHIP, R_WEAK, R_NOTE = rects_of("score-after-stream"), rects_of("targets-chips"), rects_of("after-weak"), rects_of("note")


def split_para(r):
    lines = r["lines"]
    p1 = lines[:3]
    p2 = lines[3:6]
    y1 = p1[-1]["y"] + p1[-1]["h"]
    y2 = p2[0]["y"] - 4
    inp1 = lambda b: p1[0]["y"] - 4 <= b["y"] <= y1
    inp2 = lambda b: y2 <= b["y"] <= p2[-1]["y"] + p2[-1]["h"]
    return p1, p2, inp1, inp2


TAPS = [m for m in marks if m["name"].startswith("tap-") and "x" in m and m["name"] != "tap-prompter-start"]
# the reference clip starts when the page's audio element starts, not when the plan expected it
REF_START = next(m for m in marks if m["name"] == "audio-start")["epochMs"] / 1000 - T0 + plan["screenStart"]


# ---------------------------------------------------------------- the film
STEPS = [(6.4, 11.0, 1), (11.0, 24.4, 2), (24.4, 32.5, 3), (32.5, 37.95, 4), (37.95, 41.0, 5), (41.0, 44.7, 6)]
CARD_IN, CARD_OUT = 6.15, 44.7


def render(v):
    frame = BG.copy()

    # ---- hook
    if v < 6.6:
        out = ease_io(ramp(v, 6.0, 6.35))
        dy = -40 * out
        fade = 1 - out
        paste(frame, overlay("hook-1"), 48, 250 + dy + 24 * (1 - ease_out(v / 0.3)), fade)
        paste(frame, overlay("hook-2"), 48, 392 + dy + 24 * (1 - ease_out((v - 2.25) / 0.3)), ramp(v, 2.25, 2.55) * fade)
        for name, cx, t, ang in (("stamp-ping", 143, 3.75, -4), ("stamp-ka", 365, 4.55, 3), ("stamp-zhong", 702, 5.25, -2)):
            if v >= t:
                u = (v - t) / 0.28
                paste_transformed(frame, name, cx, 720 + dy, 0.55 + 0.45 * back_out(u), ang, ramp(v, t, t + 0.08) * fade)
        paste(frame, overlay("hook-card"), 48, 880 + dy + 40 * (1 - ease_out((v - 0.3) / 0.5)), ramp(v, 0.3, 0.8) * fade)

    # ---- step label
    for a, b, n in STEPS:
        op = window(v, a, b + 0.25, 0.25, 0.25)
        if op > 0:
            paste(frame, overlay(f"step-{n}"), 48, 214 + 10 * (1 - op), op)

    # ---- phone card
    if CARD_IN <= v < CARD_OUT + 0.6:
        enter = ease_out((v - CARD_IN) / 0.6)
        leave = 1 - ramp(v, CARD_OUT, CARD_OUT + 0.5)
        op = enter * leave
        dy = 90 * (1 - enter)
        view = View(v)
        paste(frame, SHADOW, CARD_X - SHADOW_PAD, CARD_Y - SHADOW_PAD + dy, op)
        shot = screen_card(v, view)
        frame.paste(shot, (CARD_X, int(CARD_Y + dy)), CARD_MASK.point([int(i * op) for i in range(256)]) if op < 0.999 else CARD_MASK)
        paste(frame, RING, CARD_X, CARD_Y + dy, op)
        if op > 0.999:
            callouts(frame, v, view)

    # ---- legend / reference pill
    legend_at = [(11.1, 12.8, 0), (12.8, 15.0, 0), (15.0, 19.7, 1), (19.7, 21.0, 2), (21.0, 22.1, 3), (22.1, 24.4, 4)]
    for a, b, i in legend_at:
        op = window(v, a, b, 0.0 if a == 15.0 or a > 12 else 0.3, 0.0 if b < 24 else 0.25)
        if a == 11.1:
            op = ramp(v, 11.1, 11.4) * (1 if v < 12.8 else 0)
        if op > 0:
            paste(frame, overlay(f"legend-{i}"), 48, 1330, op)
    refop = window(v, REF_START - 0.4, REF_START + plan["ref"]["dur"] + 0.2, 0.3, 0.3)
    if refop > 0:
        paste(frame, overlay("ref-pill"), 48, 1330, refop)

    # ---- subtitles
    for i, c in enumerate(cues):
        op = window(v, c["start"], c["end"], 0.08, 0.08)
        if op > 0:
            paste(frame, overlay(f"sub-{i}"), 0, 1440 + 8 * (1 - op), op)

    # ---- end card
    e0 = 44.9
    if v >= e0:
        paste(frame, overlay("end-top"), 48, 400 + 30 * (1 - ease_out((v - e0) / 0.5)), ramp(v, e0, e0 + 0.4))
        u = (v - 45.35) / 0.45
        if v >= 45.35:
            paste_transformed(frame, "end-url", 540, 1060, 0.85 + 0.15 * back_out(u), 0, ramp(v, 45.35, 45.6))
        paste(frame, overlay("end-tags"), 369, 1190 + 20 * (1 - ease_out((v - 45.75) / 0.4)), ramp(v, 45.75, 46.1))

    return frame


def callouts(frame, v, view):
    # 意群: outline each line of paragraph 1 while the narration says one line = one breath
    p1, p2, in1, in2 = split_para(R_STREAM)
    for i, ln in enumerate(p1):
        op = window(v, 12.95 + 0.4 * i, 14.0, 0.2, 0.15)
        if op > 0:
            box = ring_rect(frame, view, ln, 6, op, fill=0.06, width=3)
            if i == 0 and box:
                tag(frame, "意群", box[0] + box[2] - 98, box[1] - 24, op)

    # 调核: ring the nucleus words of paragraph 1
    p1, p2, in1, in2 = split_para(R_CHIP)
    nuc = [b for b in R_CHIP["nucleus"] if in1(b)]
    for j, b in enumerate(nuc):
        op = window(v, 15.5 + 0.5 * j, 19.55, 0.2, 0.2)
        if op > 0:
            box = ring_rect(frame, view, b, 5, op, fill=0.10, width=3.4)
            if j == 0 and box:
                tag(frame, "调核", box[0] + box[2] - 20, box[1] - 56, op)

    # 弱读: highlight the weak words of paragraph 1
    p1, p2, in1, in2 = split_para(R_WEAK)
    weak = [b for b in R_WEAK["weak"] if in1(b)]
    for j, b in enumerate(weak):
        op = window(v, 19.85 + 0.12 * j, 21.1, 0.2, 0.2)
        if op > 0:
            box = ring_rect(frame, view, b, 4, op, fill=0.20, width=2.6, color=(143, 90, 18))
            if j == 0 and box:
                tag(frame, "弱读", box[0] - 30, box[1] - 56, op)

    # 连读: ring the linked runs in paragraph 2
    runs = [b for b in R_WEAK["runs"] if in2(b)]
    for j, b in enumerate(runs):
        op = window(v, 21.2 + 0.25 * j, 22.3, 0.2, 0.2)
        if op > 0:
            box = ring_rect(frame, view, b, 6, op, fill=0.10, width=3.4)
            if j == 0 and box:
                tag(frame, "连读", box[0] + box[2] - 40, box[1] - 54, op)

    # 语调: draw each line's tone contour heavier in paragraph 2
    tones = [b for b in R_WEAK["tones"] if in2(b)]
    for j, b in enumerate(tones):
        op = window(v, 22.3 + 0.3 * j, 24.2, 0.2, 0.2)
        if op > 0:
            box = bar_rect(frame, view, {**b, "w": b["w"] + 8, "x": b["x"] - 4}, op, thick=10)
            if j == 0 and box:
                tag(frame, "语调", box[0] + box[2] + 12, box[1] - 18, op)

    # the AI-draft note
    op = window(v, 41.35, 44.7, 0.25, 0.25)
    if op > 0:
        ring_rect(frame, view, R_NOTE["note"], 9, op, fill=0.08, width=3.6)

    # tap ripples
    for m in TAPS:
        span = 0.32 if m["name"] == "tap-rehearse" else 0.6
        u = (v - (m["v"] + 0.14)) / span
        if 0 <= u <= 1:
            x, y = view.pt(m["x"], m["y"])
            if CARD_X + 20 < x < CARD_X + CARD_W - 20 and CARD_Y + 20 < y < CARD_Y + CARD_H - 20:
                ripple(frame, x, y, u)


# ---------------------------------------------------------------- entry points
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills")
    ap.add_argument("--out", default=str(TMP / "stills"))
    ap.add_argument("--video")
    ap.add_argument("--from", dest="t_from", type=float, default=0.0)
    ap.add_argument("--to", dest="t_to", type=float, default=END)
    args = ap.parse_args()
    if args.stills:
        out = Path(args.out)
        out.mkdir(parents=True, exist_ok=True)
        for s in args.stills.split(","):
            render(float(s)).save(out / f"v{float(s):06.2f}.png")
            print("still", s)
    if args.video:
        n0, n1 = int(round(args.t_from * FPS)), int(round(args.t_to * FPS))
        cmd = [
            "ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-threads", "3",
            "-vf", "scale=in_range=full:out_range=tv", "-color_range", "tv", "-movflags", "+faststart", args.video,
        ]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        for n in range(n0, n1):
            proc.stdin.write(render(n / FPS).tobytes())
            if n % 150 == 0:
                print("frame", n, "of", n1, flush=True)
        proc.stdin.close()
        if proc.wait() != 0:
            raise SystemExit("ffmpeg failed")


if __name__ == "__main__":
    main()
