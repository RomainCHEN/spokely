"""Subtitle cues from the narration, timed against the cleaned clips.

Each cue is a hand-split phrase (narration.json "subs"). Its start and end come from
the clip's voiced time: characters are spread over the voiced segments (pauses
excluded) in proportion to syllable weight, so a cue starts when the voice reaches
its first syllable even if a pause precedes it.

Usage: python -I subs.py <narration.json> <plan.json> <clean voice dir> <out cues.json>
"""
import json
import math
import re
import sys
from pathlib import Path
import soundfile as sf
from voice_prep import voiced_segments

PUNCT = re.compile(r"[\s，。、：；！？,.!?]")


def weight(phrase):
    """Syllable weight: one per Chinese character, Latin words by length."""
    total = 0.0
    for token in re.findall(r"[A-Za-z]+|[一-鿿]", phrase):
        total += math.ceil(len(token) / 2.5) if token.isascii() else 1
    return total


def cue_times(phrases, segs, line_dur):
    weights = [weight(p) for p in phrases]
    voiced_total = sum(b - a for a, b in segs)
    bounds = []
    acc = 0.0
    for w in weights:
        bounds.append((acc / sum(weights) * voiced_total, (acc + w) / sum(weights) * voiced_total))
        acc += w

    def to_clip_time(u):
        left = u
        for a, b in segs:
            if left <= b - a + 1e-9:
                return a + left
            left -= b - a
        return segs[-1][1]

    return [(to_clip_time(u0), to_clip_time(u1)) for u0, u1 in bounds]


def main(narration, plan, voice_dir, out):
    script = json.loads(Path(narration).read_text())
    plan = json.loads(Path(plan).read_text())
    cues = []
    for line in script["lines"]:
        info = plan["lines"][line["id"]]
        x, sr = sf.read(Path(voice_dir) / f"{line['id']}.wav", dtype="float32")
        segs = voiced_segments(x, sr)
        times = cue_times(line["subs"], segs, len(x) / sr)
        for k, (phrase, (a, b)) in enumerate(zip(line["subs"], times)):
            start = info["start"] + a
            end = info["start"] + b
            # hold a cue through a short pause so the line does not blink,
            # and until the line ends for the last cue
            if k + 1 < len(times):
                nxt = info["start"] + times[k + 1][0]
                end = max(end, min(nxt - 0.04, end + 0.35))
            else:
                end = max(end, info["end"] - 0.02)
            cues.append({"line": line["id"], "text": phrase, "start": round(start - 0.04, 3), "end": round(end, 3)})
    Path(out).write_text(json.dumps(cues, ensure_ascii=False, indent=2))
    for c in cues:
        print(f"{c['start']:6.2f}-{c['end']:6.2f} {c['text']}")


if __name__ == "__main__":
    main(*sys.argv[1:5])
