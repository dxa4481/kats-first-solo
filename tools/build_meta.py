"""Derive per-call audio metadata (duration + waveform bars) for the replay UI.

Run from the site root:  python3 tools/build_meta.py
Reads data.js and clips/*.wav, writes calls-meta.js (window.SOLO_CALL_META).
"""
import json
import wave
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parent.parent
text = (root / 'data.js').read_text()
data = json.loads(text[text.index('{'):text.rindex('}') + 1])
BARS = 44
meta = []
for call in data['calls']:
    with wave.open(str(root / call['audio'])) as w:
        rate = w.getframerate()
        samples = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float)
    dur = len(samples) / rate
    edges = np.linspace(0, len(samples), BARS + 1).astype(int)
    rms = np.array([np.sqrt(np.mean(samples[a:b] ** 2)) if b > a else 0 for a, b in zip(edges, edges[1:])])
    peak = rms.max() or 1
    bars = [round(float(v), 2) for v in np.sqrt(rms / peak)]
    meta.append({'dur': round(dur, 2), 'bars': bars})
(root / 'calls-meta.js').write_text('window.SOLO_CALL_META = ' + json.dumps(meta, separators=(',', ':')) + ';\n')
print(len(meta), 'calls;', round(sum(m['dur'] for m in meta), 1), 'seconds of radio')
