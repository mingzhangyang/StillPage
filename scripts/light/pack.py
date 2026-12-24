"""Join direct and bounced light, clean up, and pack for src/room/light.ts: the lamps in colour, the sky without."""
import gzip
import os
import sys

import numpy as np
from PIL import Image

o, dst = (p.rstrip('/') + '/' for p in sys.argv[1:3])
RANGE=6.0
SKY,SKY_AIR=0.6,0.75 # as in src/room/light.ts
def blur(a,s):
    r=int(3*s)+1; k=np.exp(-.5*(np.arange(-r,r+1)/s)**2); k/=k.sum()
    for ax in (0,1):
        p=[(0,0)]*a.ndim; p[ax]=(r,r); b=np.pad(a,p,mode='edge')
        a=np.apply_along_axis(lambda m:np.convolve(m,k,'valid'),ax,b)
    return a
def heal(a,s,steps=60):
    """Smooth without mixing in, and then fill, the parts hidden under furniture."""
    ok=(a[...,:1]>=0).astype(float); v=np.where(ok>0,a,0)
    out=blur(v,s)/np.maximum(blur(ok,s),1e-6) if s else v
    out=np.where(ok>0,out,0)
    for _ in range(steps):
        if ok.min()>0: break
        n=np.zeros_like(out); c=np.zeros_like(ok)
        for d,ax in ((1,0),(-1,0),(1,1),(-1,1)):
            n+=np.roll(out*ok,d,ax); c+=np.roll(ok,d,ax)
        new=(ok==0)&(c>0); out=np.where(new,n/np.maximum(c,1),out); ok=np.where(new,1.,ok)
    return out
def up(a,w,h):
    H,W=a.shape[:2]; y=np.clip((np.arange(h)+.5)*H/h-.5,0,H-1); x=np.clip((np.arange(w)+.5)*W/w-.5,0,W-1)
    y0=np.floor(y).astype(int); x0=np.floor(x).astype(int); y1=np.minimum(y0+1,H-1); x1=np.minimum(x0+1,W-1); fy=(y-y0)[:,None,None]; fx=(x-x0)[None,:,None]
    return (a[y0][:,x0]*(1-fx)+a[y0][:,x1]*fx)*(1-fy)+(a[y1][:,x0]*(1-fx)+a[y1][:,x1]*fx)*fy
sheets={'floor':(360,744,0,0),'ceiling':(180,372,364,0),'left':(456,99,364,376),'front':(219,99,364,479),'back':(219,99,587,479)}
def sheet_atlas(light):
    rd=lambda n,w,h:np.fromfile(f'{o}{light}/{n}',np.float32).reshape(h,w,3).astype(float)
    atlas=np.zeros((746,824,3))
    for n,(w,h,x,y) in sheets.items():
        d=heal(rd(n+'.direct',w,h),.7); i=heal(rd(n+'.indirect',w//3,h//3),1.3)
        e=d+up(i,w,h); print(light,n,'mean',e.mean((0,1)).round(3),'max',e.max().round(2))
        q=np.pad(e,((2,2),(2,2),(0,0)),mode='edge')
        ys=slice(max(y-2,0),min(y+h+2,746)); xs=slice(max(x-2,0),min(x+w+2,824))
        atlas[ys,xs]=q[ys.start-(y-2):ys.stop-(y-2), xs.start-(x-2):xs.stop-(x-2)]
    return atlas
def picture(atlas,most):
    v=np.sqrt(np.clip(atlas/most,0,1))*255; v+=np.random.default_rng(1).random(v.shape)-.5
    return Image.fromarray(np.clip(v.round(),0,255).astype('u1').squeeze())
nx,ny,nz=26,20,142
def air(light):
    a=np.fromfile(f'{o}{light}/volume',np.float32).reshape(nz,ny,nx,12).astype(float); ok=np.fromfile(f'{o}{light}/volume.ok',np.float32).reshape(nz,ny,nx,1).astype(float)
    # light smoothing between neighbours that are both in the open
    for ax in (0,1,2):
        n=a*ok*2; c=ok*2
        for d in (1,-1):
            sh=np.roll(a*ok,d,ax); so=np.roll(ok,d,ax).copy(); idx=[slice(None)]*4; idx[ax]=0 if d==1 else -1; so[tuple(idx)]=0; sh[tuple(idx)]=0
            n+=sh; c+=so
        a=np.where(ok>0,n/np.maximum(c,1e-6),a)
    for _ in range(6):
        n=np.zeros_like(a); c=np.zeros_like(ok)
        for ax,ws in ((0,1.),(1,.05),(2,.3)):
            for d in (1,-1):
                sh=np.roll(a*ok,d,ax); so=np.roll(ok,d,ax).copy(); idx=[slice(None)]*4; idx[ax]=0 if d==1 else -1; so[tuple(idx)]=0; sh[tuple(idx)]=0
                n+=sh*ws; c+=so*ws
        new=(ok==0)&(c>0); a=np.where(new,n/np.maximum(c,1e-6),a); ok=np.where(new,1.,ok)
    return a
def store(name,t):
    raw=(np.clip(t,0,1)*255).round().astype('u1').tobytes(); open(dst+name,'wb').write(gzip.compress(raw,9,mtime=0))
def tilt(d,s): return np.clip(d/(2*s)*.5+.5,0,1)

picture(sheet_atlas('lamps'),RANGE).save(dst+'light.webp',quality=93,method=6)
a=air('lamps'); s=np.maximum(a[...,:3],1e-4); print('lamps volume max',s.max())
t=np.concatenate([np.sqrt(np.clip(s/4,0,1))]+[tilt(a[...,3+k*3:6+k*3],s) for k in range(3)],axis=1) # y stacked: brightness, x, y, z
assert t.shape==(nz,ny*4,nx,3)
store('light-air.bin',t)
# The sky is white: one number for how bright, three for whence.
picture(sheet_atlas('sky')[...,1:2],SKY).save(dst+'light-sky.webp',quality=93,method=6)
a=air('sky'); s=np.maximum(a[...,1:2],1e-5); print('sky volume max',s.max())
store('light-sky.bin',np.concatenate([np.sqrt(np.clip(s/SKY_AIR,0,1))]+[tilt(a[...,4+k*3:5+k*3],s) for k in range(3)],axis=3))
c=np.fromfile(o+'lamps/chairs',np.float32); store('light-chairs.bin',c)
print({f:os.path.getsize(dst+f) for f in ('light.webp','light-air.bin','light-chairs.bin','light-sky.webp','light-sky.bin')})
