"""python3 train/names/export.py <in.npz> <out.js>: pack the weights as 8-bit numbers, one scale per output unit."""
import sys, base64, json, numpy as np
z = np.load(sys.argv[1]); layers = []; count = 0
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
for i in range(4):
    w, b = z[f'w{i}'].T, z[f'b{i}']                      # one row per output unit
    s = np.abs(w).max(1) / 127 + 1e-12
    layers.append({'in': w.shape[1], 'out': w.shape[0], 'w': b64(np.round(w / s[:, None]).astype(np.int8)), 's': b64(s.astype('<f4')), 'b': b64(b.astype('<f4'))})
    count += w.size + b.size
body = json.dumps({'count': count, 'mean': b64(z['mean'].astype('<f4')), 'sd': b64(z['sd'].astype('<f4')), 'layers': layers})
open(sys.argv[2], 'w').write("/* The trained network's numbers, made by train/train.py and train/export.py. */\n(function (r, d) { if (typeof module === 'object' && module.exports) module.exports = d; else r.WLWeights = d; })(typeof self !== 'undefined' ? self : this, " + body + ");\n")
print(count, 'weights')
