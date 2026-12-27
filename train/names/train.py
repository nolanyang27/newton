"""Train the network from scratch on simulated drawings. JAX, CPU only, hand-written Adam.
   python3 train/names/train.py <minutes> <width> <out.npz>
   Outputs per drawing: 13 law scores (12 laws + follows no law), then mean and log-variance of
   log(tau) for fading, log(tau) for growing and the wait, then two yes/no scores (hard stop, even fall)."""
import sys, time, glob, os
import numpy as np, jax, jax.numpy as jnp
minutes, width, out = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3]
DATA = os.environ.get('DATA', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data'))
IN, ANS = 78, 5
rows = np.concatenate([np.fromfile(f, np.float32).reshape(-1, IN + ANS) for f in sorted(glob.glob(f'{DATA}/t/a*.f32'))])
val = rows[-60000:]; rows = rows[:-60000]
print('drawings', len(rows), flush=True)
mean, sd = rows[:400000, :IN].mean(0), rows[:400000, :IN].std(0) + 1e-3
FADE = jnp.array([l.startswith('fade') for l in ['keep-accel','keep-steady','keep-wait','fade-accel','fade-steady','fade-wait','quit-accel','quit-steady','quit-wait','grow-accel','grow-steady','grow-wait','none']])
GROW = jnp.array([9 <= i < 12 for i in range(13)]); WAIT = jnp.array([i % 3 == 2 and i < 12 for i in range(13)])
sizes = [IN, width, width, width // 2, 21]
key = jax.random.PRNGKey(0); params = []
for a, b in zip(sizes, sizes[1:]):
    key, k = jax.random.split(key); params.append((jax.random.normal(k, (a, b)) * np.sqrt(2 / a) * (0.1 if b == 21 else 1), jnp.zeros(b)))
def net(p, x):
    for i, (w, b) in enumerate(p):
        x = x @ w + b
        if i < len(p) - 1: x = jax.nn.relu(x)
    return x
def nll(mu, lv, y): lv = jnp.clip(lv, -9, 3); return 0.5 * (lv + (y - mu) ** 2 * jnp.exp(-lv))
def bce(z, y): return jnp.maximum(z, 0) - z * y + jnp.log1p(jnp.exp(-jnp.abs(z)))
def parts(p, x, a):
    o = net(p, (x - mean) / sd); law = a[:, 0].astype(int)
    ce = -jnp.take_along_axis(jax.nn.log_softmax(o[:, :13]), law[:, None], 1)[:, 0]
    fade, grow, wait = FADE[law], GROW[law], WAIT[law]
    extra = fade * nll(o[:, 13], o[:, 14], a[:, 1]) + grow * nll(o[:, 15], o[:, 16], a[:, 1]) + wait * nll(o[:, 17], o[:, 18], a[:, 2] * 5) + fade * bce(o[:, 19], a[:, 3]) + wait * bce(o[:, 20], a[:, 4])
    return ce, extra, o
def loss(p, x, a): ce, e, _ = parts(p, x, a); return ce.mean() + 0.15 * e.mean()
@jax.jit
def step(p, m, v, avg, x, a, lr, t):
    g = jax.grad(loss)(p, x, a)
    m = jax.tree.map(lambda m, g: .9 * m + .1 * g, m, g); v = jax.tree.map(lambda v, g: .999 * v + .001 * g * g, v, g)
    p = jax.tree.map(lambda p, m, v: p - lr * ((m / (1 - .9 ** t)) / (jnp.sqrt(v / (1 - .999 ** t)) + 1e-8) + 1e-5 * p), p, m, v)
    return p, m, v, jax.tree.map(lambda a, p: .999 * a + .001 * p, avg, p)
@jax.jit
def check(p, x, a): ce, e, o = parts(p, x, a); return ce, o[:, :13].argmax(1) == a[:, 0]
zero = jax.tree.map(jnp.zeros_like, params); m, v, avg = zero, zero, params
rng = np.random.default_rng(1); B = 1024; t = 0; start = time.time(); order = rng.permutation(len(rows)); at = 0; last = 0
while (el := time.time() - start) < minutes * 60:
    if at + B > len(rows): order = rng.permutation(len(rows)); at = 0
    b = rows[np.sort(order[at:at + B])]; at += B; t += 1
    f = el / (minutes * 60); lr = 2e-3 * min(1, t / 500) * (0.5 + 0.5 * np.cos(np.pi * f)) + 1e-6
    params, m, v, avg = step(params, m, v, avg, b[:, :IN], b[:, IN:], lr, t)
    if el - last > minutes * 6:
        last = el; ce, ok = check(avg, val[:, :IN], val[:, IN:]); fin = val[:, 77] == 1
        print(f'{el:.0f}s step {t} passes {t*B/len(rows):.1f} loss {ce.mean():.4f} right {np.mean(ok):.4f} with 3 flashes {np.mean(np.array(ok)[fin]):.4f}', flush=True)
ce, ok = check(avg, val[:, :IN], val[:, IN:]); fin = val[:, 77] == 1
print(f'end step {t} passes {t*B/len(rows):.1f} loss {ce.mean():.4f} right {np.mean(ok):.4f} with 3 flashes {np.mean(np.array(ok)[fin]):.4f}', flush=True)
np.savez(out, mean=mean, sd=sd, **{f'w{i}': np.array(w) for i, (w, b) in enumerate(avg)}, **{f'b{i}': np.array(b) for i, (w, b) in enumerate(avg)})
