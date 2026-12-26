"""Bakes assets/sheet.js: 28 tiling layers of 512 px. R,G = normal xy, B = tone/height.
Layers 0-11 come from Evermere's craft sheet, the ground from its CC0 Poly Haven scans, the rest is drawn here."""
import sys,json,base64,numpy as np,cv2
from scipy.ndimage import gaussian_filter as G
E=sys.argv[1]; out=sys.argv[2]; N=512; rng=np.random.default_rng(7)
Y,X=np.mgrid[0:N,0:N]/N
def blur(a,s): return G(a,s,mode='wrap')
def noise(s,seed=0): 
    a=blur(np.random.default_rng(seed).standard_normal((N,N)),s); return a/a.std()
def fbm(s,seed,o=5): return sum(noise(s/2**i,seed+i)*.5**i for i in range(o))/1.6
def layer(h,k=1.,tone=None):
    "height in metres-ish units to normal; tone 0..1 around .6"
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*k
    n=np.sqrt(dx*dx+dy*dy+1); t=h if tone is None else tone
    return np.dstack([(-dx/n*.5+.5),(dy/n*.5+.5),np.clip(t,0,1)])
def bricks(cols,rows,gap,seed,wob=.0,bev=.012):
    r=np.floor(Y*rows); u=X*cols+(r%2)*.5; w=wob*fbm(18,seed)/cols; u=u+w*cols; v=Y*rows+wob*fbm(22,seed+9)*.6
    r=np.floor(v); c=np.floor(u)%cols; fu=(u%1)/cols; fv=(v%1)/rows
    d=np.minimum(np.minimum(fu,1/cols-fu),np.minimum(fv,1/rows-fv))-gap; m=np.clip(d/bev,0,1); 
    R=np.random.default_rng(seed).random((rows+1,cols+1)); return m,R[(r%rows).astype(int),c.astype(int)]
L={}
cr=cv2.imread(E+'/craft.webp')[...,::-1]/255.
names=['PLANK','TIMBER','SAIL','METAL','PLATE','ROPE','WICKER','PAINT','SILK','SHINGLE','TILE','GLASS']
for i,n in enumerate(names): L[n]=cr[i*512:(i+1)*512]
f=fbm(90,1); p=noise(1.2,3); pits=np.clip(noise(2.2,4)-2.0,0,1)
seam=np.minimum(np.abs((X*1)%1-.0),np.abs((Y*2)%1-.0)/2); seam=np.minimum(seam,1-X); seam=np.clip(seam/.006,0,1); holes=np.ones((N,N))
for a in (.25,.75):
    for b in (.125,.375,.625,.875): holes=np.minimum(holes,np.clip((np.hypot(X-a,Y-b)-.006)/.005,0,1))
L['CONCRETE']=layer(.02*f+.006*p-.05*pits+.09*seam+.08*holes,5,.60+.045*f+.018*p-.10*pits-.16*(1-seam)-.2*(1-holes)-.05*np.clip(blur(rng.standard_normal((1,N)).repeat(N,0),2)*2,0,2))
crack=np.exp(-np.abs(fbm(60,30))*42)*np.clip(fbm(80,40),0,1)
L['STUCCO']=layer(.05*noise(3,11)+.03*noise(1.2,12)-.2*crack,3,.60+.05*fbm(70,13)+.02*noise(3,11)-.25*crack)
m,r=bricks(4,12,.006,20,.10,.010); L['BRICK']=layer(.16*m+.02*noise(1.5,21)*m+.03*r,7,np.where(m>.3,.52+.20*r+.03*noise(2,22),.44+.02*noise(1.4,23)))
m,r=bricks(3,8,.012,31,.35,.03); st=noise(1.1,33); L['MUDBRICK']=layer(.12*m+.03*noise(4,32)+.012*st,6,.54+.08*m+.07*(r-.5)+.03*noise(5,34)+.015*st)
w=np.sin(X*2*np.pi*10); L['CORRUGATED']=layer(.55*w+.01*noise(4,41),1.6,.60+.05*w+.05*fbm(60,42)-.12*np.clip(fbm(40,44)-.9,0,1)-.2*(np.abs(Y-.5)<.004))
L['ASPHALT']=layer(.10*noise(1.0,51)+.05*noise(2.2,52)-.3*np.exp(-np.abs(fbm(70,55))*60),2.6,.58+.045*noise(1.,51)+.04*fbm(80,53)-.2*np.exp(-np.abs(fbm(70,55))*60)*np.clip(fbm(90,56)+.3,0,1))
m,r=bricks(4,4,.004,61,.02,.008); L['PAVER']=layer(.12*m+.01*noise(2,62)+.02*r,6,.44+.14*m+.10*(r-.5)+.02*noise(2,63)+.03*fbm(50,64))
v=Y*8; rr=np.floor(v); u=X*4+(rr%2)*.5; cu=np.cos((u%1-.5)*np.pi)**.35; cv=np.cos((v%1-.5)*np.pi)**.6; weave=np.sin(X*2*np.pi*110)*np.sin(Y*2*np.pi*110)
L['SANDBAG']=layer(1.0*cu*cv+.03*noise(6,71)+.012*weave,2.6,.30+.34*(cu*cv)**.6+.025*weave+.03*fbm(40,72))
s=cv2.imread(E+'/color.webp')[...,::-1]/255.; H=s.shape[0]//2; q=[s[:H,:H],s[:H,H:],s[H:,:H],s[H:,H:]]
nm=cv2.imread(E+'/normal.webp')[...,::-1]/255.; h2=nm.shape[0]//2; qn=[nm[:h2,:h2],nm[:h2,h2:],nm[h2:,:h2],nm[h2:,h2:]]
def scan(i,k=1.):
    a=cv2.resize(q[i],(N,N),interpolation=cv2.INTER_AREA).mean(2); a=a-blur(a,60); a=.6+a/a.std()*.10*k; n=cv2.resize(qn[i],(N,N),interpolation=cv2.INTER_AREA); return np.dstack([n[...,0],n[...,1],np.clip(a,0,1)])
L['STONEWALL']=scan(0); L['ROCK']=scan(2); L['LITTER']=scan(3)
b=np.zeros((N,N)); 
for i in range(5200):
    x,y=rng.random(2)*N; a=rng.normal(-np.pi/2,.9); l=rng.uniform(14,38); c=rng.uniform(.25,1); 
    for ox in (-N,0,N):
        for oy in (-N,0,N):
            if -40<x+ox<N+40 and -40<y+oy<N+40: cv2.line(b,(int(x+ox),int(y+oy)),(int(x+ox+np.cos(a)*l),int(y+oy+np.sin(a)*l)),float(c),1,cv2.LINE_AA)
L['TURF']=layer(.35*blur(b,.6)+.10*fbm(30,81),2.2,.36+.34*b+.05*fbm(40,82))
peb=np.zeros((N,N))
for i in range(420):
    x,y=rng.random(2)*N; r_=rng.uniform(1.5,6)**1.0; d=np.hypot((X*N-x+N/2)%N-N/2,((Y*N-y+N/2)%N-N/2)*rng.uniform(1,1.5)); peb=np.maximum(peb,np.clip(1-d/r_,0,1)**.5*rng.uniform(.5,1))
L['DIRT']=layer(.16*fbm(34,91)+.5*peb+.05*noise(1.1,92),2.0,.55+.07*fbm(34,91)+.18*peb+.03*noise(1.2,92))
rip=np.sin(2*np.pi*(Y*9+.10*fbm(60,95)))
L['SAND']=layer(.30*rip+.05*noise(1,96),1.5,.60+.045*rip+.03*noise(1.,96)+.04*fbm(70,97))
c=np.floor(X*14); g=(X*14)%1; rnd=np.random.default_rng(5).random(14)[c.astype(int)]; node=(np.abs(((Y+rnd)*3)%1-.5)<.012); prof=np.sqrt(np.clip(1-(2*g-1)**2,0,1))
L['BAMBOO']=layer(1.5*prof+.3*node,1.2,.24+.42*prof**.5+.10*(rnd-.5)-.14*node+.02*noise(3,101))
t=blur(rng.standard_normal((N,N)),(9,.8)); t/=t.std(); step=((Y*3)%1); L['THATCH']=layer(.18*t+.7*step,2,.42+.09*t+.20*step)
c1=(fbm(44,111)>.25); c2=(fbm(36,121)>.45); c3=(fbm(26,131)>.8); L['CAMO']=layer(.03*np.sin(X*2*np.pi*128)+.03*np.sin(Y*2*np.pi*128),3,np.select([c3,c2,c1],[.12,.38,.86],.62))
order=list(L); sheet=np.concatenate([L[k] for k in order]); im=(np.clip(sheet,0,1)*255+.5).astype(np.uint8)
print(len(order),order,im.shape)
# WebP stops at 16383 px, so lay the layers out in a 4-wide grid.
R=-(-len(order)//4); big=np.full((R*N,4*N,3),128,np.uint8)
for i in range(len(order)): big[(i//4)*N:(i//4+1)*N,(i%4)*N:(i%4+1)*N]=im[i*N:(i+1)*N]
ok,buf=cv2.imencode('.webp',big[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,88]); print(len(buf)>>10,'k')
open(out,'w').write('// Tiling surfaces. Built by tools/sheet.py, sources in assets/SOURCES.md.\nconst sheetPack={names:%s,src:"data:image/webp;base64,%s"};\n'%(json.dumps(order),base64.b64encode(buf).decode()))
cv2.imwrite('/tmp/sheet.jpg',cv2.resize(np.hstack([big[...,2::-1][...,2]]),(1200,int(1200*R/4))))
