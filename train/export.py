"""python3 train/export.py <in.npz> <out.js>: pack the weights as 8-bit numbers, one scale per output unit."""
import sys, base64, json, numpy as np
z = np.load(sys.argv[1]); count = 0
b64 = lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def pack(name):
    global count
    w, b = z[f'{name}_0'].T, z[f'{name}_1']              # one row per output unit
    s = np.abs(w).max(1) / 127 + 1e-12; count += w.size + b.size
    return {'in': w.shape[1], 'out': w.shape[0], 'w': b64(np.round(w / s[:, None]).astype(np.int8)), 's': b64(s.astype('<f4')), 'b': b64(b.astype('<f4'))}
body = [pack(f'body{i}') for i in range(sum(k.startswith('body') for k in z.files) // 2)]
d = {'body': body, 'head': pack('head'), 'c1': pack('c1'), 'c2': pack('c2'), 'mid': [round(float(v), 5) for v in z['mid']], 'scale': [round(float(v), 5) for v in z['scale']], 'mean': b64(z['mean'].astype('<f4')), 'sd': b64(z['sd'].astype('<f4'))}
d['count'] = count
open(sys.argv[2], 'w').write("/* The trained reader's numbers, made by train/train.py and train/export.py. */\n(function (r, d) { if (typeof module === 'object' && module.exports) module.exports = d; else r.WLReaderWeights = d; })(typeof self !== 'undefined' ? self : this, " + json.dumps(d) + ");\n")
print(count, 'weights')
