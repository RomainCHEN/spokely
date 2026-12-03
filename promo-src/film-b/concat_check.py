"""Join narration clips into Groq check files with 1.0 s of silence between
lines, and record each line's offset so word times map back to lines.

Usage: python -I concat_check.py <clip dir> <out dir> <ids comma-separated> <name>
"""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

GAP = 1.0


def main(src, dst, ids, name):
    src, dst = Path(src), Path(dst)
    dst.mkdir(parents=True, exist_ok=True)
    parts, offsets, t = [], {}, 0.0
    for i in ids.split(","):
        x, sr = sf.read(src / f"{i}.wav", dtype="float32")
        assert sr == 48000
        offsets[i] = round(t, 4)
        parts += [x, np.zeros(int(GAP * sr), dtype="float32")]
        t += len(x) / sr + GAP
    sf.write(dst / f"{name}.wav", np.concatenate(parts), 48000, subtype="PCM_16")
    (dst / f"{name}.offsets.json").write_text(json.dumps(offsets, indent=2))
    print(name, round(t, 2), offsets)


if __name__ == "__main__":
    main(*sys.argv[1:5])
