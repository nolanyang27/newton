"""Train the reader from scratch on simulated drawings. JAX, CPU only, hand-written Adam.
   python3 train/train.py <minutes> <out.npz> [widths, like 384,256,192]
   One network, five kinds of answer:
     which rule (18 kinds), a few yes/no details, a cloud of possible details given the kind (a mixture of 3
     Gaussians over 6 numbers), and 10%, 50% and 90% marks for 15 curve values."""
import sys, time, glob, os
import numpy as np, jax, jax.numpy as jnp
minutes, out = float(sys.argv[1]), sys.argv[2]; widths = [int(w) for w in (sys.argv[3] if len(sys.argv) > 3 else '384,256,192').split(',')]
DATA = os.environ.get('DATA', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data'))
IN, ANS, KINDS, MIX, D, CURVE = 147, 26, 18, 3, 6, 15
HEAD = KINDS + 1 + 3 + 1 + 1 + CURVE * 3; TRI = D * (D + 1) // 2; COND = 16 + 1 + 3 + 1; CLOUD = MIX * (1 + D + TRI)
files = sorted(glob.glob(f'{DATA}/r/a*.f32'))
rows = np.empty((sum(os.path.getsize(f) for f in files) // 4 // (IN + ANS), IN + ANS), np.float32); at = 0
for f in files: part = np.fromfile(f, np.float32).reshape(-1, IN + ANS); rows[at:at + len(part)] = part; at += len(part)
val, rows = rows[-50000:], rows[:-50000]
print('drawings', len(rows), 'widths', widths, flush=True)
mean, sd = rows[:400000, :IN].mean(0), rows[:400000, :IN].std(0) + 1e-3
some = rows[:400000, IN + 5:IN + 11]; mid, scale = np.nanmean(some, 0), np.nanstd(some, 0)
sizes = [IN] + widths; key = jax.random.PRNGKey(0)
def layer(a, b, gain=1.):
    global key; key, k = jax.random.split(key); return (jax.random.normal(k, (a, b)) * np.sqrt(2 / a) * gain, jnp.zeros(b))
params = {'body': [layer(a, b) for a, b in zip(sizes, sizes[1:])], 'head': layer(widths[-1], HEAD, .1), 'c1': layer(widths[-1] + COND, 128), 'c2': layer(128, CLOUD, .3)}
lin = lambda p, x: x @ p[0] + p[1]
def body(p, x):
    for w in p['body']: x = jax.nn.relu(lin(w, x))
    return x
def bce(z, y): return jnp.maximum(z, 0) - z * y + jnp.log1p(jnp.exp(-jnp.abs(z)))
def masked(l, ok): return jnp.where(ok, l, 0.)
rowi, coli = np.tril_indices(D); diag = np.array([i * (i + 3) // 2 for i in range(D)])
def cloud_nll(o, y):
    o = o.reshape(-1, MIX, 1 + D + TRI); w = jax.nn.log_softmax(o[..., 0]); mu = o[..., 1:1 + D]; t = o[..., 1 + D:]
    logd = jnp.clip(t[..., diag], -4, 6); L = jnp.zeros(t.shape[:-1] + (D, D)).at[..., rowi, coli].set(t).at[..., np.arange(D), np.arange(D)].set(jnp.exp(logd))
    z = jnp.einsum('bkij,bkj->bki', L, y[:, None] - mu)   # L is the Cholesky root of the inverse covariance
    return -jax.nn.logsumexp(w + logd.sum(-1) - .5 * (z ** 2).sum(-1), axis=1)
def marks(o):
    o = o.reshape(-1, CURVE, 3); m = o[..., 1]; return jnp.stack([m - jax.nn.softplus(o[..., 0]), m, m + jax.nn.softplus(o[..., 2])], -1)
TAUS = jnp.array([.1, .5, .9])
def parts(p, x, a, noise):
    h = body(p, (x - mean) / sd); o = lin(p['head'], h); kind = a[:, 0].astype(int); named = kind < 16; A = jnp.nan_to_num(a)
    ce = -jnp.take_along_axis(jax.nn.log_softmax(o[:, :KINDS]), kind[:, None], 1)[:, 0]; k = KINDS
    side = kind // 4; fade = named & (side == 1); lasts = named & ((side == 1) | (side == 3)); two = ~jnp.isnan(a[:, 4])
    small = masked(bce(o[:, k], A[:, 1]), fade) + masked(-jnp.take_along_axis(jax.nn.log_softmax(o[:, k + 1:k + 4]), A[:, 2:3].astype(int), 1)[:, 0], lasts) + masked(bce(o[:, k + 4], A[:, 3]), named) + masked(bce(o[:, k + 5], A[:, 4]), two)
    cond = jnp.concatenate([jax.nn.one_hot(jnp.where(named, kind, 0), 16), jnp.where(fade, A[:, 1], 0)[:, None], jax.nn.one_hot(A[:, 2].astype(int), 3) * lasts[:, None], A[:, 3:4]], 1)
    y = a[:, 5:11]; y = jnp.where(jnp.isnan(y), noise, (jnp.nan_to_num(y) - mid) / scale)
    cl = masked(cloud_nll(lin(p['c2'], jax.nn.relu(lin(p['c1'], jnp.concatenate([h, cond], 1)))), y), named)
    q = marks(o[:, k + 6:]); t = a[:, 11:26]; ok = ~jnp.isnan(t); e = jnp.nan_to_num(t)[..., None] - q
    weight = jnp.array([1.] * 14 + [.15])
    pin = (jnp.where(ok[..., None], jnp.maximum(TAUS * e, (TAUS - 1) * e), 0).sum(-1) * weight).sum(1)
    return ce, small, cl, pin, o, q
def loss(p, x, a, n): ce, s, c, q, _, _ = parts(p, x, a, n); return ce.mean() + .4 * s.mean() + .3 * c.mean() + 3 * q.mean()
@jax.jit
def step(p, m, v, avg, x, a, n, lr, t):
    g = jax.grad(loss)(p, x, a, n); norm = jnp.sqrt(sum((q ** 2).sum() for q in jax.tree.leaves(g))); g = jax.tree.map(lambda q: q * jnp.minimum(1, 5 / norm), g)
    m = jax.tree.map(lambda m, g: .9 * m + .1 * g, m, g); v = jax.tree.map(lambda v, g: .999 * v + .001 * g * g, v, g)
    p = jax.tree.map(lambda p, m, v: p - lr * ((m / (1 - .9 ** t)) / (jnp.sqrt(v / (1 - .999 ** t)) + 1e-8) + 1e-5 * p), p, m, v)
    return p, m, v, jax.tree.map(lambda a, p: .999 * a + .001 * p, avg, p)
check = jax.jit(parts); rng = np.random.default_rng(1)
def report(tag):
    ce, s, c, q, o, m = [np.array(z) for z in check(avg, val[:, :IN], val[:, IN:], vn)]; full = val[:, 77] == 1; t = val[:, IN + 11:IN + 26]; ok = ~np.isnan(t); f = full[:, None] & ok
    inside = (t >= m[..., 0]) & (t <= m[..., 2]); err = np.abs(t - m[..., 1])
    print(f'{tag} kind {ce.mean():.4f} small {s.mean():.4f} cloud {c.mean():.4f} curves {q.mean():.4f} | with 3 flashes: kind right {np.mean(o[full, :18].argmax(1) == val[full, IN]):.4f}, side error {100*err[:, :7][f[:, :7]].mean():.2f} pts, fall error {100*err[:, 7:14][f[:, 7:14]].mean():.2f} pts, in band {np.mean(inside[f]):.3f}', flush=True)
zero = jax.tree.map(jnp.zeros_like, params); m, v, avg = zero, zero, params; vn = rng.standard_normal((len(val), D)).astype(np.float32)
B = 1024; t = 0; start = time.time(); order = rng.permutation(len(rows)); at = 0; last = 0
def save(): np.savez(out, mean=mean, sd=sd, mid=mid, scale=scale, **{f'{n}_{i}': np.array(a) for n, ws in [('body%d' % j, w) for j, w in enumerate(avg['body'])] + [('head', avg['head']), ('c1', avg['c1']), ('c2', avg['c2'])] for i, a in enumerate(ws)})
while (el := time.time() - start) < minutes * 60:
    if at + B > len(rows): order = rng.permutation(len(rows)); at = 0
    b = rows[np.sort(order[at:at + B])]; at += B; t += 1
    lr = 2e-3 * min(1, t / 500) * (0.5 + 0.5 * np.cos(np.pi * el / (minutes * 60))) + 1e-6
    params, m, v, avg = step(params, m, v, avg, b[:, :IN], b[:, IN:], rng.standard_normal((B, D)).astype(np.float32), lr, t)
    if el - last > minutes * 6: last = el; report(f'{el:.0f}s step {t} passes {t*B/len(rows):.1f}'); save()
report(f'end step {t} passes {t*B/len(rows):.1f}'); save()
