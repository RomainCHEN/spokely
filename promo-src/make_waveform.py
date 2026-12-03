"""Waveform bars for the reference-voice widget: 60 RMS values per second of build/demo.wav,
shaped by x**0.7 and scaled so the loudest value is 1."""
import json

import numpy as np
import soundfile as sf

SR = 48000
HOP = SR // 60

x, sr = sf.read('build/demo.wav', dtype='float32')
if sr != SR:
    raise SystemExit('voice must be 48k')
if x.ndim > 1:
    x = x.mean(1)
n = len(x) // HOP
rms = np.sqrt((x[:n * HOP].reshape(n, HOP) ** 2).mean(1))
bars = (rms / rms.max()) ** 0.7
with open('build/waveform.json', 'w') as f:
    json.dump([round(float(v), 3) for v in bars], f)
print('wrote', n, 'values for', round(len(x) / sr, 3), 'seconds')
