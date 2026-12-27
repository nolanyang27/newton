# Real pen strokes from Quick, Draw! (CC BY 4.0). Keep only shape: 64 residuals from the straight chord, or the raw path for "no law" doodles.
# python3 train/strokes.py, after putting raw line, squiggle, zigzag and circle .ndjson files in train/data/qd/.
import json, os, hashlib, numpy as np
DATA = os.environ.get('DATA', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data'))
def res(x,y,n=64):
    p=np.stack([x,y],1).astype(float); d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    if d[-1]<150: return None
    k=np.r_[True,np.diff(d)>1e-9]; s=np.linspace(0,d[-1],n)
    return np.stack([np.interp(s,d[k],p[k,i]) for i in (0,1)],1), d[-1]
tr,te=[],[]; seen=0
for l in open(f'{DATA}/qd/line.ndjson'):
    try:j=json.loads(l)
    except Exception:continue
    seen+=1
    if len(j['drawing'])!=1 or len(j['drawing'][0][0])<8: continue
    r=res(*j['drawing'][0][:2])
    if r is None: continue
    p,L=r; c=p[-1]-p[0]; C=np.hypot(*c)
    if C<.9*L: continue
    u=c/C; q=(p-p[0])/C; perp=q@np.array([-u[1],u[0]]); 
    if abs(perp).max()>.12: continue
    (te if int(hashlib.md5(j['key_id'].encode()).hexdigest(),16)%10==0 else tr).append(perp)
print('seen',seen,'kept',len(tr),len(te)); a=np.array(tr); print('rms % of length: median',100*np.median(a.std(1)),'90th',100*np.quantile(a.std(1),.9))
np.array(tr,np.float32).tofile(f'{DATA}/line-train.f32'); np.array(te[:6000],np.float32).tofile(f'{DATA}/line-test.f32')
tr,te=[],[]
for w in ('squiggle','zigzag','circle'):
    for l in open(f'{DATA}/qd/{w}.ndjson'):
        try:j=json.loads(l)
        except Exception:continue
        s=max(j['drawing'],key=lambda s:len(s[0]))
        if len(s[0])<8: continue
        r=res(*s[:2])
        if r is None: continue
        p=r[0]; p=p-p[0]; m=np.abs(p).max(); 
        (te if int(hashlib.md5(j['key_id'].encode()).hexdigest(),16)%10==0 else tr).append((p/m).ravel())
print('doodles',len(tr),len(te))
np.array(tr,np.float32).tofile(f'{DATA}/doodle-train.f32'); np.array(te,np.float32).tofile(f'{DATA}/doodle-test.f32')
