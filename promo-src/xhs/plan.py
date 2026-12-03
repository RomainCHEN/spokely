"""Builds plan.json: where each narration line sits on the video timeline and when
each on-screen action should happen during the live screen capture.

All times are seconds on the video timeline unless a key says "screen". The capture
runs in real time, so screen time = video time + offset, plus the skipped seconds of
the prompter countdown for everything after it.

Usage: python -I plan.py <clips.json> <played-audio.wav> <out plan.json>
"""
import json
import sys
from pathlib import Path
import soundfile as sf

GAP = 0.30
ORDER = ["hook", "intro", "score", "marks1", "marks2", "play", "prompter", "export", "honest", "end"]
EXTRA_GAP = {"prompter": 1.5}          # breath after the rehearsal scene, before export
REF_GAP_BEFORE = 0.5                   # silence between reference voice and next line
REF_START_LAG = 1.12                   # tap on play -> audio starts (measured in the capture)
COUNTDOWN = 2.25                       # 3 x 750 ms in the prompter
COUNTDOWN_SHOWN = 0.30                 # how much of the countdown stays in the film
SCREEN_START = 5.55                    # video time at which the phone screen begins


def build(clips_path, ref_path):
    clips = json.loads(Path(clips_path).read_text())
    ref_dur = sf.info(ref_path).duration
    t = 0.30
    lines = {}
    ref = None
    for k in ORDER:
        d = clips[k]["duration"]
        lines[k] = {"start": round(t, 3), "dur": d, "end": round(t + d, 3), "breaks": clips[k]["breaks"]}
        t += d + GAP + EXTRA_GAP.get(k, 0)
        if k == "play":
            audio_start = lines["play"]["start"] + 0.9 + REF_START_LAG
            ref = {"start": round(audio_start, 3), "dur": round(ref_dur, 3), "end": round(audio_start + ref_dur, 3)}
            t = ref["end"] + REF_GAP_BEFORE
    L = lambda k: lines[k]["start"]
    sched = {
        "tapScript": L("intro") + 1.9,
        "fill": L("intro") + 2.45,
        "tapScore": L("intro") + 3.55,
        "scrollChips": L("score") + 3.0,
        "tapWeak": L("marks2") + 0.18,
        "tapPlay": L("play") + 0.9,
        "scrollToolbar": ref["end"] - 0.15,
        "tapRehearse": L("prompter") + 1.2,
        "tapStart": L("prompter") + 2.55,
    }
    cut_at = sched["tapStart"] + COUNTDOWN_SHOWN
    skip = COUNTDOWN - COUNTDOWN_SHOWN
    later = {
        "escape": cut_at + 2.35,
        "tapExport": L("export") + 0.15,
        "closeExport": L("export") + 2.2,
        "scrollNote": L("honest") - 0.4,
        "screenEnd": lines["honest"]["end"] + 0.5,
    }
    sched.update(later)
    plan = {
        "screenStart": SCREEN_START,
        "lines": lines,
        "ref": ref,
        "cut": {"at": round(cut_at, 3), "skip": round(skip, 3)},
        "sched": {k: round(v, 3) for k, v in sched.items()},
        "end": round(lines["end"]["end"] + 2.3, 3),
    }
    return plan


if __name__ == "__main__":
    plan = build(sys.argv[1], sys.argv[2])
    Path(sys.argv[3]).write_text(json.dumps(plan, ensure_ascii=False, indent=2))
    for k, v in plan["lines"].items():
        print(f"{k:9s} {v['start']:6.2f} - {v['end']:6.2f}")
    print("ref", plan["ref"], "cut", plan["cut"], "end", plan["end"])
    print(plan["sched"])
