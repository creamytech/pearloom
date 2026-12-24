"""Alpha masks with torn, painterly edges, so a picture melts into the page instead
of ending in a box. From the repo root: python3 scripts/fades.py (needs numpy, pillow)"""
import numpy as np
from PIL import Image, ImageFilter
def noise(w,h,seed,cells,oct=5):
    r=np.random.default_rng(seed);out=np.zeros((h,w),np.float32);amp=1;tot=0
    for o in range(oct):
        n=max(2,int(cells*2**o));m=max(2,int(n*h/w));g=(r.random((m+1,n+1))*255).astype(np.uint8)
        out+=amp*np.asarray(Image.fromarray(g).resize((w,h),Image.BICUBIC),np.float32)/255;tot+=amp;amp*=.55
    return out/tot
def fade(name,w,h,l,t,r,b,seed,wob=.55):
    x=np.linspace(0,1,w,dtype=np.float32)[None,:];y=np.linspace(0,1,h,dtype=np.float32)[:,None]
    d=np.ones((h,w),np.float32)*9
    for v,k in ((x,l),(1-x,r),(y,t),(1-y,b)):
        if k: d=-np.log(np.exp(-3*d)+np.exp(-3*(v*np.ones_like(d))/k))/3
    n=noise(w,h,seed,4,3);f=noise(w,h,seed+9,18,4)
    a=d-.35+(n-.5)*wob*1.9+(f-.5)*.45*np.clip(1.6-d,0,1)
    # keep the very rim empty whatever the noise says
    rim=np.ones((h,w),np.float32)
    for v,k in ((x,l),(1-x,r),(y,t),(1-y,b)):
        if k: rim=np.minimum(rim,np.clip(v/(k*.28),0,1))
    a=np.clip(a/1.15,0,1);a=a*a*(3-2*a)*rim
    im=Image.fromarray((a*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    im=im.resize((w*55//100,h*55//100),Image.LANCZOS);out=Image.new('RGBA',im.size,(0,0,0,0));out.putalpha(im);p=f'public/fade/{name}.webp'
    out.save(p,quality=40,alpha_quality=92,method=6)
    import os;print(name,os.path.getsize(p)//1024,'KB')
import os;os.makedirs('public/fade',exist_ok=True)
fade('all-1',760,500,.16,.15,.17,.2,3);fade('all-2',760,500,.2,.13,.14,.18,14);fade('all-3',760,500,.13,.17,.2,.16,27)
fade('tall',500,700,.15,.13,.15,.16,41)
fade('foot',900,560,0,0,0,.3,52);fade('left',900,560,.42,0,0,.14,63);fade('right',900,560,0,0,.42,.14,74)
