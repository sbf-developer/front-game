"""Uniform, gear and helmets for one shared body. Pieces carry: P,F(quads),W(56 bones),slot name,pal index,dye,prio."""
from wardrobe import *
from mathutils.bvhtree import BVHTree
LAY=['PLANK','TIMBER','SAIL','METAL','PLATE','ROPE','WICKER','PAINT','SILK','SHINGLE','TILE','GLASS','CONCRETE','STUCCO','BRICK','MUDBRICK','CORRUGATED','ASPHALT','PAVER','SANDBAG','STONEWALL','ROCK','LITTER','TURF','DIRT','SAND','BAMBOO','THATCH','CAMO']
# palette places, one colour each per soldier
CAMO,GEAR,POUCH,BOOT,GLOVE,HELM,PATCH,SCARF,DARK,PACK,ACC=0,4,5,6,7,8,9,10,11,12,13
def tree(ps): 
    P=[];F=[];o=0
    for p in ps:
        P.append(p['P']); F+= [tuple(int(v)+o for v in dict.fromkeys(q)) for q in p['F'].tolist()]; o+=len(p['P'])
    return BVHTree.FromPolygons([Vector(v) for v in np.concatenate(P)],F)
class Man(Fig):
    def put(s,name,P,F,W_,slot,pal,dye=0xffffff,metal=0,grp='body',prio=1):
        s.add(name,P,F,W_,slot,dye,metal); s.pieces[-1].update(pal=pal,grp=grp,prio=prio); return s.pieces[-1]
    def one(s,n,bone):
        w=np.zeros((n,len(S))); w[:,IDX[bone]]=1; return w
    def named(s,*n): return [p for p in s.pieces if p['name'] in n]
def orient(P,F):
    T_=tri(F);a,b,c=P[T_[:,0]],P[T_[:,1]],P[T_[:,2]]; m=P.mean(0)
    if (np.cross(a-m,b-m)*(c-m)).sum()<0: F=np.where((F[:,2]==F[:,3])[:,None],F[:,[0,2,1,1]],F[:,[0,3,2,1]])
    return F
def pad(m,name,centre,normal,w,h,off,thick,refs,slot,pal,dye=0xffffff,bone=None,up=(0,1,0),r=.25,nx=9,ny=9,fit=2,flat=0,metal=0,grp='vest',prio=1,puff=.6,taper=1.,far=.25):
    """A soft or hard slab lying on what is beneath it: sampled along -normal, smoothed by a low-order fit."""
    n=np.array(normal,float); n/=np.linalg.norm(n); u=np.cross(up,n); u/=np.linalg.norm(u); v=np.cross(n,u); c=np.array(centre,float); B=refs if isinstance(refs,BVHTree) else tree(refs)
    a=np.linspace(-1,1,nx); b=np.linspace(-1,1,ny); D=np.full((ny,nx),np.nan)
    for j in range(ny):
        for i in range(nx):
            o=c+u*a[i]*w/2+v*b[j]*h/2+n*far; q=B.ray_cast(Vector(o),Vector(-n),far*2.2); 
            if q[0] is not None: D[j,i]=far-q[3]
    if np.isnan(D).all(): D[:]=0
    A_,B_=np.meshgrid(a,b); ok=~np.isnan(D); terms=[A_**i*B_**j for i in range(fit+1) for j in range(fit+1-i)]; M=np.stack([t_[ok] for t_ in terms],1); k=np.linalg.lstsq(M,D[ok],rcond=None)[0]; Z=sum(k_*t_ for k_,t_ in zip(k,terms)); Z=Z*(1-flat)+np.nanmax(D)*flat
    # rounded corners by a superellipse pull
    def sq(s): # inset s in metres
        q=np.zeros((ny,nx,2)); 
        for j in range(ny):
            for i in range(nx):
                x,y=a[i],b[j]; k=max(abs(x),abs(y)); 
                if k>0: e=(abs(x)**(2/r)+abs(y)**(2/r))**(r/2); x,y=x*k/e*(1),y*k/e
                q[j,i]=[x*(w/2-s)*(1+(taper-1)*(.5+.5*y)),y*(h/2-s)]
        return q
    def lay(q,z): return c+q[...,0:1]*u+q[...,1:2]*v+(z)[...,None]*n
    rim=np.clip(1-np.maximum(np.abs(A_),np.abs(B_)),0,1)
    q0,q1=sq(0),sq(min(thick*.45,w*.12,h*.12)); top=lay(q1,Z+off+thick*(1-puff*.35*(1-np.sqrt(np.clip(rim*2.2,0,1))))); 
    ring=[(0,i) for i in range(nx)]+[(j,nx-1) for j in range(1,ny)]+[(ny-1,i) for i in range(nx-2,-1,-1)]+[(j,0) for j in range(ny-2,0,-1)]
    R1=np.array([lay(q0[j:j+1,i:i+1],Z[j:j+1,i:i+1]+off+thick*.55)[0,0] for j,i in ring]); R0=np.array([lay(q0[j:j+1,i:i+1],Z[j:j+1,i:i+1]+min(0,off)-.004)[0,0] for j,i in ring])
    P=np.concatenate([top.reshape(-1,3),R1,R0]); F=[[j*nx+i,j*nx+i+1,(j+1)*nx+i+1,(j+1)*nx+i] for j in range(ny-1) for i in range(nx-1)]; o1=nx*ny;o2=o1+len(ring); L=len(ring)
    for k in range(L): k2=(k+1)%L; A0=ring[k][0]*nx+ring[k][1]; A1=ring[k2][0]*nx+ring[k2][1]; F.append([A0,o1+k,o1+k2,A1]); F.append([o1+k,o2+k,o2+k2,o1+k2])
    F=np.array(F); T_=tri(F[:1]); nn=np.cross(P[T_[0,1]]-P[T_[0,0]],P[T_[0,2]]-P[T_[0,0]])
    if nn@n<0: F=F[:,::-1]
    W_=m.weights(P) if bone is None else m.one(len(P),bone)
    if bone is None:
        k=[IDX[x+s] for x in('arm','fore','twist','hand') for s in 'LR']; W_[:,IDX['upchest']]+=W_[:,k].sum(1); W_[:,k]=0
    return m.put(name,P,F,W_,slot,pal,dye,metal,grp,prio)
def bar(m,name,a,b,r,slot,pal,bone,dye=0xffffff,n=8,metal=0,grp='vest',prio=1,cone=1.,cap=True):
    a,b=np.array(a,float),np.array(b,float); d=b-a; d/=np.linalg.norm(d); x=np.cross(d,[.3,.2,.93]); x/=np.linalg.norm(x); y=np.cross(d,x); th=np.linspace(0,2*np.pi,n,endpoint=False); c=np.outer(np.cos(th),x)+np.outer(np.sin(th),y)
    P=np.concatenate([a+c*r,b+c*r*cone,[a],[b]]); F=[[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)]+[[(i+1)%n,i,2*n,2*n] for i in range(n)]+[[n+i,n+(i+1)%n,2*n+1,2*n+1] for i in range(n)]
    F=orient(P,np.array(F)); return m.put(name,P,F,m.one(len(P),bone),slot,pal,dye,metal,grp,prio)
def strap(m,name,pts,w,thick,slot,pal,bone=None,dye=0xffffff,grp='vest',prio=1,normals=None):
    "a flat strap along points, lying with the given outward normals"
    P=[];pts=np.array(pts,float);n=len(pts); T_=np.gradient(pts,axis=0); T_/=np.linalg.norm(T_,axis=1,keepdims=True)
    N=np.array(normals,float); N-=(N*T_).sum(1,keepdims=True)*T_; N/=np.linalg.norm(N,axis=1,keepdims=True); X=np.cross(T_,N)
    for i in range(n): P+= [pts[i]-X[i]*w/2,pts[i]-X[i]*w/2+N[i]*thick,pts[i]+X[i]*w/2+N[i]*thick,pts[i]+X[i]*w/2]
    P=np.array(P); F=[[i*4+j,i*4+(j+1)%4,(i+1)*4+(j+1)%4,(i+1)*4+j] for i in range(n-1) for j in range(4)]+[[0,1,2,3],[(n-1)*4+3,(n-1)*4+2,(n-1)*4+1,(n-1)*4]]; F=orient(P,np.array(F)); return m.put(name,P,F,m.weights(P) if bone is None else m.one(len(P),bone),slot,pal,dye,0,grp,prio)
# ---- gloves closed for a gun ----
def fist(V,side,curl,thumb):
    H,T=bones(V); up=H[IDX['f21'+side]]-H[IDX['f51'+side]]; up/=np.linalg.norm(up); along=H[IDX['f31'+side]]-H[IDX['hand'+side]]; along/=np.linalg.norm(along)
    palm=np.cross(along,up)*(1 if side=='R' else -1); 
    # palm points down in the rest pose; flip if not
    if palm[1]>0: palm=-palm
    Q=V.copy(); acc={}
    from scipy.spatial.transform import Rotation as Ro
    M={IDX['hand'+side]:(np.eye(3),np.zeros(3))}
    for f_ in range(1,6):
        pR,pt=np.eye(3),np.zeros(3)
        for j in range(1,4):
            i=IDX[f'f{f_}{j}{side}']; d=T[i]-H[i]; d/=np.linalg.norm(d); a=curl[f_-2][j-1] if f_>1 else thumb[j-1]
            ax=np.cross(d,palm) if f_>1 else np.cross(d,palm*.35+up*0-along*0+np.cross(up,palm)*0+(-up)*.9)
            ax/=np.linalg.norm(ax); r=Ro.from_rotvec(ax*np.radians(a)).as_matrix(); R_=pR@r; h=pR@H[i]+pt; t_=h-R_@H[i]; M[i]=(R_,t_); pR,pt=R_,t_
    ks=[i for i in M if i!=IDX['hand'+side]]; w=W[:,ks]; s=w.sum(1); idx=np.where(s>.01)[0]
    out=V[idx]*(1-s[idx])[:,None]
    for k,i in enumerate(ks): R_,t_=M[i]; out+=w[idx,k:k+1]*(V[idx]@R_.T+t_)
    Q[idx]=out; return Q,palm
def gloves(m,V0):
    for s,curl,th in(('R',[(18,28,14),(62,70,35),(68,75,40),(70,78,40)],(12,18,22)),('L',[(38,48,30),(42,52,32),(46,54,34),(50,56,36)],(0,8,8))):
        V,_=fist(V0,s,curl,th); dom=np.array(NAMES)[W.argmax(1)]; sel=np.isin(dom,['hand'+s,'twist'+s]+[f'f{a}{b}{s}' for a in range(1,6) for b in range(1,4)]); sel[13380:]=False
        F=FV[sel[FV].all(1)]; P,f,u=compact(V,F); P=P+vnorm(P,f)*.0028; w=np.zeros((len(P),len(S))); al=((V0[u]-m.j('fore'+s))@(m.j('hand'+s)-m.j('fore'+s)))/np.sum((m.j('hand'+s)-m.j('fore'+s))**2); k=sm(.90,1.0,al); w[:,IDX['hand'+s]]=k; w[:,IDX['twist'+s]]=1-k
        m.put('glove'+s,P,f,w,'SILK',GLOVE)
        # hard knuckles and a cuff
        c=(m.j('f21'+s)+m.j('f51'+s))/2; kn=[(m.j(f'f{a}1{s}')) for a in (2,3,4,5)]
        for q in kn[:]: pass
        band(m,'twist'+s,0,0xffffff,.55,.80,.004,'gcuff'+s,ref=['shirt'],rows=3,n=16); p=m.pieces[-1]; w=np.zeros((len(p['P']),len(S))); w[:,IDX['twist'+s]]=1; p.update(W=w,pal=GLOVE,layer='SILK',grp='body',prio=2)
def boot(m,s):
    "a laced combat boot lofted heel to toe, with its shaft and a lugged sole"
    A=m.j('foot'+s); T_=m.T[IDX['toe'+s]]; toe=m.j('toe'+s); d=np.array([T_[0]-A[0],0,T_[2]-A[2]]); d/=np.linalg.norm(d); x=np.array([d[2],0,-d[0]]); o=np.array([A[0],0,A[2]]); L=np.dot(T_-A,d)+.018; n=18; th=np.linspace(0,2*np.pi,n,endpoint=False)
    u=np.array([-.078,-.074,-.058,-.02,.03,.075,.115,.150,L-.035,L-.010,L-.001]); hw=np.interp(u,[-.078,-.06,-.02,.04,.10,.15,L-.035,L-.010,L],[.012,.031,.035,.038,.046,.048,.042,.027,.008]); top=np.interp(u,[-.078,-.06,-.02,.04,.10,.15,L-.035,L-.010,L],[.085,.128,.135,.122,.092,.074,.064,.050,.030]); 
    def loft(grow,y0,yt=None):
        P=[]
        for a,w_,h in zip(u,hw+grow,top if yt is None else np.full(len(u),yt)):
            cs,sn=np.cos(th),np.sin(th); e=.62; X=np.sign(cs)*np.abs(cs)**e*w_; Y=y0+(h-y0)*(.5+.5*np.sign(sn)*np.abs(sn)**(e if yt is None else .15)); P.append(o+d*(a+(grow if a>0 else -grow))+np.outer(X,x)+np.outer(Y,[0,1,0]))
        k=len(P); P=np.concatenate(P+[[P[0].mean(0)],[P[-1].mean(0)]]); F=[[i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j] for i in range(k-1) for j in range(n)]+[[(j+1)%n,j,k*n,k*n] for j in range(n)]+[[(k-1)*n+j,(k-1)*n+(j+1)%n,k*n+1,k*n+1] for j in range(n)]
        F=orient(P,np.array(F)); w=np.zeros((len(P),len(S))); q=sm(np.dot(toe-o,d)-.02,np.dot(toe-o,d)+.03,(P-o)@d); w[:,IDX['toe'+s]]=q; w[:,IDX['foot'+s]]=1-q; return P,F,w
    m.put('boot'+s,*loft(0,.018),'SILK',BOOT,grp='body',prio=1); m.put('sole'+s,*loft(.0045,.0,.027),'SILK',DARK,grp='body',prio=1)
    band(m,'shin'+s,0,0xffffff,.085,.262,.013,'bootshaft'+s,ref=None,rows=6,n=18,flare=-.002); p=m.pieces[-1]; w=np.zeros((len(p['P']),len(S))); k=sm(.10,.15,p['P'][:,1]); w[:,IDX['shin'+s]]=k; w[:,IDX['foot'+s]]=1-k; p.update(W=w,pal=BOOT,layer='SILK',grp='body',prio=1)
    for i in range(4): # laces
        y=.125+i*.030; B=tree(m.named('bootshaft'+s,'boot'+s)); pad(m,'lace',o+[0,y,0]+d*.0,d+[0,.25,0],.050,.008,.0005,.004,B,'SILK',DARK,bone='shin'+s if i>0 else 'foot'+s,grp='body',prio=3,nx=3,ny=2,far=.2)
def uniform(m,V0):
    w=m.j('spine')[1]+.05
    trousers(m,0xffffff,loose=.017,shr=-.045,tuck=.20,low=.10); m.pieces[-1].update(pal=CAMO,layer='CAMO',grp='body',prio=0)
    shirt(m,0xffffff,loose=.007,hem=w-.08,cuff=.90,shr=-.07); m.pieces[-1].update(pal=CAMO,layer='CAMO',grp='body',prio=0)
    for q in 'LR': boot(m,q)
    # standing collar
    cowl(m,0xffffff,r=.112,neckr=.074,name='collar',refs=('shirt',),frames=1); p=m.pieces[-1]; P=p['P']; p.update(pal=CAMO,layer='CAMO',grp='body',prio=1)
    c=m.j('neck'); n_=80; rows=16; top=c[1]+.028; Q=[]
    for i in range(rows):
        u=i/(rows-1); th=np.linspace(0,2*np.pi,n_,endpoint=False); q=.071+.05*u**1.4; Q.append(np.stack([q*np.sin(th)*1.04,top-.062*u-.020*np.cos(th)*(1-u*.4)-.0,c[2]+.012+q*np.cos(th)*1.02],1))
    p['P']=np.concatenate(Q); p['W']=m.weights(p['P']); k=IDX['neck']; p['W'][:,IDX['upchest']]+=p['W'][:,k]*.6; p['W'][:,k]*=.4
    gloves(m,V0)
    for s,sg in(('L',1),('R',-1)):
        k=m.j('shin'+s); B=m.named('trousers')
        pad(m,'knee'+s,k+[0,.0,.02],(sg*.12,0,1),.108,.140,.004,.014,B,'METAL',DARK,bone='shin'+s,grp='body',prio=2,nx=7,ny=7,r=.55); q=m.pieces[-1]; R=B[-1]; q['W']=R['W'][np.linalg.norm(R['P'][None]-q['P'][:,None],axis=2).argmin(1)].copy()
        band(m,'shin'+s,0,0xffffff,k[1]-.045,k[1]-.02,.003,'kstrap'+s,ref=['trousers'],rows=2,n=14); m.pieces[-1].update(pal=DARK,layer='SILK',grp='body',prio=3)
        # thigh pocket and shoulder patch
        t=(m.j('thigh'+s)*.45+m.j('shin'+s)*.55); pad(m,'cargo'+s,t+[sg*.03,0,0],(sg,0,.12),.15,.17,.001,.010,B,'CAMO',CAMO,grp='body',prio=3,nx=5,ny=5,r=.2)
        a=m.j('arm'+s);d=m.j('fore'+s)-a; q=a+d*.42; nn=np.cross(d/np.linalg.norm(d),[0,0,1]); nn=nn if nn[1]>0 else -nn; pad(m,'patch'+s,q,nn,.062,.075,.005,.004,m.named('shirt'),'SILK',PATCH,bone='arm'+s,up=-d,grp='body',prio=3,nx=3,ny=3,r=.2,far=.15)
    B=m.named('shirt','trousers'); band(m,'hips',0,0xffffff,w-.07,w-.025,.006,'belt',ref=['shirt','trousers'],bw='hips',rows=3,n=28); m.pieces[-1].update(pal=GEAR,layer='SILK',grp='body',prio=1)
    # holster on the right thigh
    t=m.j('thighR')*.72+m.j('shinR')*.28; pad(m,'holster',t+[-.05,0,.01],(-1,0,.1),.075,.19,.004,.035,m.named('trousers'),'SILK',DARK,bone='thighR',grp='body',prio=2,nx=5,ny=5,r=.3,taper=1.2); q=m.pieces[-1]['P']; x=q[:,0].mean()-.012
    bar(m,'pistol',[x,t[1]+.05,t[2]+.015],[x+.006,t[1]+.125,t[2]-.02],.015,'METAL',DARK,'thighR',grp='body',prio=3,n=6)
def carrier(m,big=0,grp='vest',slim=False):
    B=tree(m.named('shirt')); y0=m.j('spine')[1]+.055; top=m.j('neck')[1]-.085; h=top-y0; yc=(top+y0)/2; g=dict(grp=grp)
    pad(m,'plateF',(0,yc,.0),(0,.06,1),.285+big,h,.006,.030,B,'SILK',GEAR,nx=11,ny=11,r=.28,taper=.80,**g,prio=0); pad(m,'plateB',(0,yc+.015,0),(0,.02,-1),.30+big,h+.03,.006,.032,B,'SILK',GEAR,nx=11,ny=11,r=.28,taper=.84,**g,prio=0)
    band(m,'spine',0,0xffffff,y0+.015,y0+.155,.010,'cummer',ref=['shirt'],rows=4,n=26); m.pieces[-1].update(pal=GEAR,layer='SILK',**g,prio=0)
    for sg in(1,-1):
        pts=[];ns=[]
        for a in np.linspace(-1.0,1.0,9):
            d=np.array([0,np.cos(a*1.25),np.sin(a*1.25)]); o=np.array([sg*.098,top-.06,m.j('upchest')[2]+.005]); q=B.ray_cast(Vector(o+d*.4),Vector(-d),.5); p=np.array(q[0]) if q[0] is not None else o+d*.1; pts.append(p+d*.006); ns.append(d)
        strap(m,'shoulder',pts,.062,.014,'SILK',GEAR,**g,prio=0,normals=ns)
    return y0,top
def pouches(m,row,z=1,grp='vest',refs=('plateF','cummer')):
    B=tree(m.named(*refs)); 
    for (x,y,w,h,d,pal) in row:
        a=x*3.4 if abs(x)>.1 else x*.8; pad(m,'pouch',(x,y,0),(np.sin(a),0,np.cos(a)*z),w,h,.0,d*.8,B,'SILK',pal,bone=None,grp=grp,prio=1,nx=5,ny=6,r=.16,puff=.35)
def kit(m,kind):
    g=dict(grp=kind); y0,top=carrier(m,.03 if kind=='support' else 0,kind); ph=y0+.075
    if kind=='rifle':
        pouches(m,[(-.088,ph,.078,.135,.036,POUCH),(0,ph,.078,.135,.036,POUCH),(.088,ph,.078,.135,.036,POUCH),(.17,ph-.01,.09,.13,.04,GEAR),(-.17,ph-.01,.08,.12,.04,POUCH),(.06,top-.075,.11,.075,.022,GEAR)],grp=kind)
        pad(m,'pack',(0,y0+.22,0),(0,0,-1),.23,.34,0,.075,m.named('plateB'),'SILK',PACK,bone='chest',**g,nx=7,ny=7,r=.35); pad(m,'pocket',(0,y0+.14,0),(0,0,-1),.17,.13,0,.03,m.named('pack'),'SILK',PACK,bone='chest',**g,nx=5,ny=5,r=.3); radio(m,.105,kind)
    if kind=='support':
        pouches(m,[(-.085,ph,.135,.165,.075,POUCH),(.085,ph,.135,.165,.075,POUCH),(.185,ph-.01,.11,.15,.06,POUCH),(-.185,ph-.01,.11,.15,.06,POUCH),(0,top-.075,.16,.085,.03,GEAR)],grp=kind)
        pad(m,'pack',(0,y0+.22,0),(0,0,-1),.33,.43,0,.16,m.named('plateB'),'SILK',PACK,bone='chest',**g,nx=8,ny=8,r=.4); pad(m,'pocket',(0,y0+.13,0),(0,0,-1),.26,.19,-.005,.06,m.named('pack'),'SILK',PACK,bone='chest',**g,nx=6,ny=5,r=.3); 
        q=m.named('pack')[-1]['P'] ; zz=q[:,2].min()
        for sg in(1,-1): pad(m,'box',(sg*.05,y0+.18,q[:,2].mean()),(sg,0,0),.13,.24,-.004,.055,m.named('pack'),'PAINT',GEAR,0xb8c0a0,bone='chest',**g,nx=4,ny=4,r=.12,flat=1)
        for s,sg in(('L',1),('R',-1)):  # upper-arm armour
            a=m.j('arm'+s);d=m.j('fore'+s)-a; q=a+d*.20; d/=np.linalg.norm(d); nn=np.cross(d,[0,0,1]); nn=nn if nn[1]>0 else -nn; pad(m,'daps',q,nn,.17,.17,.006,.016,m.named('shirt'),'SILK',GEAR,bone='arm'+s,up=-d,**g,nx=7,ny=6,r=.4,far=.2)
        radio(m,.12,kind)
    if kind=='sniper':
        pouches(m,[(-.06,ph-.01,.10,.10,.028,POUCH),(.06,ph-.01,.10,.10,.028,POUCH),(.16,ph-.01,.08,.10,.03,GEAR)],grp=kind)
        # shoulder cape of hanging strips
        r=np.random.default_rng(3); B=tree(m.named('shirt','plateB','plateF','shoulder'))
        for i in range(96):
            a=r.uniform(-2.35,2.35); y=top+.055-r.uniform(0,1)**1.2*.30; back=np.cos(a)<.15
            if not back and y<top-.05: y=top+r.uniform(-.05,.05)
            d=np.array([np.sin(a),.0,-np.cos(a)*-1 if False else np.cos(a)]); d=np.array([np.sin(a),.15,-np.cos(a)]); d/=np.linalg.norm(d); o=np.array([0,y,m.j('upchest')[2]]); q=B.ray_cast(Vector(o+d*.45),Vector(-d),.5)
            if q[0] is None: continue
            p=np.array(q[0]); 
            if abs(p[0])>.185: continue
            L=r.uniform(.12,.24); s=np.array([r.uniform(-.25,.25),-1,0]); w_=r.uniform(.022,.045); pts=[p+d*.004,p+d*.022+s*L*.45,p+d*.016+s*L*.9]; strap(m,'strip',pts,w_,.004,'CAMO',CAMO,bone='upchest',**g,prio=2,normals=[d,d,d])
        pad(m,'pack',(0,y0+.13,0),(0,0,-1),.20,.24,0,.05,m.named('plateB'),'SILK',PACK,bone='chest',**g,nx=5,ny=5,r=.35)
    if kind=='rocket':
        pouches(m,[(-.088,ph,.078,.135,.036,POUCH),(0,ph,.078,.135,.036,POUCH),(.088,ph,.078,.135,.036,POUCH),(.175,ph-.01,.09,.13,.045,POUCH)],grp=kind)
        pad(m,'pack',(0,y0+.17,0),(0,0,-1),.27,.36,0,.12,m.named('plateB'),'SILK',PACK,bone='chest',**g,nx=7,ny=7,r=.3); q=m.named('pack')[-1]['P']; z=q[:,2].min()+.06; yt=q[:,1].max()
        for x in(-.082,0,.082):
            bar(m,'tube',[x,yt-.07,z],[x*1.1,yt+.10,z-.012],.030,'METAL',DARK,'chest',0x9aa080,**g,n=8); bar(m,'cone',[x*1.1,yt+.10,z-.012],[x*1.12,yt+.19,z-.018],.041,'METAL',ACC,'chest',0x8f9a6a,**g,n=8,cone=.86); bar(m,'tip',[x*1.12,yt+.19,z-.018],[x*1.15,yt+.31,z-.026],.0355,'METAL',ACC,'chest',0x8f9a6a,**g,n=8,cone=.14)
    if kind=='medic':
        pouches(m,[(-.05,ph,.078,.13,.034,POUCH),(.05,ph,.078,.13,.034,POUCH),(.17,ph,.12,.15,.06,PACK),(-.17,ph,.12,.15,.06,PACK),(0,top-.075,.13,.075,.024,GEAR)],grp=kind)
        pad(m,'pack',(0,y0+.235,0),(0,0,-1),.34,.44,0,.15,m.named('plateB'),'SILK',PACK,bone='chest',**g,nx=8,ny=8,r=.32); P0=m.named('pack')
        pad(m,'panel',(0,y0+.25,0),(0,0,-1),.19,.19,.012,.010,P0,'SILK',15,0xe6e4da,bone='chest',**g,nx=4,ny=4,r=.2,flat=1)
        for a,b in((.13,.042),(.042,.13)): pad(m,'mark',(0,y0+.25,0),(0,0,-1),a,b,.003,.005,m.named('panel'),'SILK',15,0x2c8f5c,bone='chest',**g,nx=3,ny=3,r=.08,flat=1)
        zp=min(q['P'][:,2].min() for q in P0)  # proud of the bulging pack
        for q in m.pieces:
            if q['grp']==kind and q['name'] in('panel','mark'): z=q['P'][:,2]; f=z<(z.min()+z.max())/2 if q['name']=='panel' else z<9; q['P'][f,2]=zp-(.008 if q['name']=='panel' else .013)-(0 if q['name']=='panel' else (z[f]>z.min()+.004)*-.006)
        q=P0[-1]['P']; bar(m,'roll',[-.17,q[:,1].max()+.045,q[:,2].mean()-.02],[.17,q[:,1].max()+.045,q[:,2].mean()-.02],.052,'SILK',GEAR,'chest',**g,n=9)
        a=m.j('armL');d=m.j('foreL')-a; band(m,'armL',0,0xffffff,.50,.78,.004,'armband',ref=['shirt'],rows=3,n=16); p=m.pieces[-1]; p.update(W=m.one(len(p['P']),'armL'),pal=15,color=0xe6e4da,layer='SILK',prio=1,**g)
def radio(m,x,grp):
    y=m.j('neck')[1]-.09; pad(m,'radio',(x+.02,y-.05,0),(.25,0,-1),.065,.15,0,.035,m.named('plateB'),'SILK',DARK,bone='chest',grp=grp,prio=1,nx=4,ny=5,r=.2); q=m.pieces[-1]['P']; bar(m,'aerial',[q[:,0].mean(),q[:,1].max()-.01,q[:,2].mean()],[q[:,0].mean()+.02,q[:,1].max()+.26,q[:,2].mean()-.02],.0045,'METAL',DARK,'chest',grp=grp,prio=2,n=4)
# ---- Headgear, turned on the shared skull ----
def shell(m,hc,name,prof,cut,rx,rz,slot,pal,grp,n=40,rows=14,thick=.006,prio=0,squash=None,lift=0):
    "hc = top of skull centre. cut(theta)-> lowest height below crown. theta 0 is the face"
    th=np.linspace(0,2*np.pi,n,endpoint=False); P=[]
    for i in range(rows):
        u=i/(rows-1); 
        low=np.array([cut(np.angle(np.exp(1j*t))) for t in th]); y=-low*(1-u)**1.0; 
        k=np.clip(1+y/prof,-.45,1); r=np.sqrt(np.clip(1-np.clip(k,0,1)**2.35,0,1)); r=np.where(k<0,1+k*.05,r); r=np.where(u>.999,0,r)
        if squash: r=r*(1+squash(th,u))
        P.append(np.stack([hc[0]+rx*r*np.sin(th),hc[1]+lift+y,hc[2]+rz*r*np.cos(th)],1))
    P=np.concatenate(P); F=np.array([[i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j] for i in range(rows-1) for j in range(n)]); F=orient(P,F); Q,G=solid(P,F,thick); return m.put(name,Q,G,m.one(len(Q),'head'),slot,pal,grp=grp,prio=prio),P[:n]
def headgear(m,hc,kind):
    g=dict(grp='h_'+kind); C=lambda *k:(lambda t:float(np.interp(abs(t),[0,.55,1.0,1.35,1.75,2.2,3.14],k))); B=lambda *n:tree(m.named(*n)); H_='head'
    def rail():
        for sg in(1,-1): pad(m,'rail',(sg*.05,hc[1]-.088,hc[2]+.005),(sg,.12,0),.115,.024,.001,.008,B('shell'),'METAL',DARK,bone=H_,**g,nx=3,ny=3,r=.12,far=.18,prio=2)
    def goggles(y,strap_=True,lens=0x1a1c20):
        pad(m,'gog',(0,y,hc[2]),(0,.10,1),.140,.052,.001,.022,B('shell'),'METAL',DARK,bone=H_,**g,nx=7,ny=4,r=.45,far=.25); pad(m,'lens',(0,y,hc[2]),(0,.10,1),.120,.036,0,.004,B('gog'),'GLASS',15,lens,bone=H_,**g,nx=5,ny=3,r=.5,far=.25)
        if strap_: 
            th=np.linspace(.6,2*np.pi-.6,15); b=B('shell'); pts=[];ns=[]
            for t_ in th:
                d=np.array([np.sin(t_),.05,np.cos(t_)]);d/=np.linalg.norm(d); o=np.array([hc[0],y+.004,hc[2]]); q=b.ray_cast(Vector(o+d*.3),Vector(-d),.3); 
                if q[0] is not None: pts.append(np.array(q[0])+d*.001);ns.append(d)
            strap(m,'gstrap',pts,.024,.003,'SILK',DARK,bone=H_,**g,prio=2,normals=ns)
    def mount():
        pad(m,'mount',(0,hc[1]-.062,hc[2]),(0,.35,1),.042,.055,.001,.014,B('shell'),'METAL',DARK,bone=H_,**g,nx=3,ny=3,r=.2,far=.25,prio=1)
    def headset():
        for sg,s in((1,'L'),(-1,'R')): bar(m,'cup',[sg*.080,hc[1]-.142,hc[2]-.002],[sg*.112,hc[1]-.142,hc[2]-.002],.036,'METAL',DARK,H_,**g,n=10,cone=.8)
        bar(m,'mic',[.10,hc[1]-.165,hc[2]+.02],[.045,hc[1]-.205,hc[2]+.105],.0045,'METAL',DARK,H_,**g,n=4,prio=2)
    def straps():
        for sg in(1,-1): strap(m,'chin',[[sg*.082,hc[1]-.125,hc[2]+.012],[sg*.074,hc[1]-.175,hc[2]+.030],[sg*.035,hc[1]-.232,hc[2]+.062],[0,hc[1]-.240,hc[2]+.070]],.016,.003,'SILK',DARK,bone=H_,**g,prio=2,normals=[[sg,0,0],[sg,-.1,.2],[sg*.6,-.6,.6],[0,-1,.5]])
    if kind=='nord':   # high cut, rails, night-vision mount
        shell(m,hc,'shell',.128,C(.074,.080,.100,.098,.108,.150,.158),.106,.126,'PAINT',HELM,g['grp']); rail(); mount(); headset(); straps(); goggles(hc[1]-.040,True); bar(m,'lamp',[-.108,hc[1]-.075,hc[2]+.045],[-.108,hc[1]-.075,hc[2]+.095],.012,'METAL',DARK,H_,**g,n=7,prio=2)
    if kind=='jade':   # smooth full helmet, cloth cover, clear visor band
        shell(m,hc,'shell',.132,C(.078,.088,.120,.150,.156,.158,.160),.111,.131,'CAMO',CAMO,g['grp'],squash=lambda t,u:.045*np.exp(-((np.abs(np.angle(np.exp(1j*t)))-1.6)/.45)**2)*np.clip(1-u*2.2,0,1)); straps(); mount(); bar(m,'mic',[.098,hc[1]-.165,hc[2]+.02],[.045,hc[1]-.205,hc[2]+.105],.0045,'METAL',DARK,H_,**g,n=4,prio=2)
        pad(m,'tag',(0,hc[1]-.09,hc[2]),(0,.1,-1),.07,.035,.001,.003,B('shell'),'SILK',PATCH,bone=H_,**g,nx=3,ny=3,far=.25,prio=2)
    if kind=='sahra':  # high cut with big dust goggles and a neck cloth
        shell(m,hc,'shell',.128,C(.072,.080,.104,.110,.122,.150,.156),.107,.127,'SILK',HELM,g['grp']); rail(); straps(); headset(); goggles(hc[1]-.050,True,0x3a2a14)
    if kind=='savan':  # brimmed helmet under a net and a band
        shell(m,hc,'shell',.132,C(.082,.092,.128,.146,.150,.154,.156),.110,.130,'CAMO',CAMO,g['grp'],squash=lambda t,u:np.clip(1-u*7,0,1)*(.05+.13*np.exp(-(np.angle(np.exp(1j*t))/.8)**2))); straps(); 
        th=np.linspace(0,2*np.pi,22); b=B('shell'); pts=[];ns=[]
        for t_ in th: d=np.array([np.sin(t_),0,np.cos(t_)]); q=b.ray_cast(Vector(np.array([hc[0],hc[1]-.072,hc[2]])+d*.3),Vector(-d),.3); pts.append(np.array(q[0])+d*.001);ns.append(d)
        strap(m,'hband',pts,.026,.004,'SILK',GEAR,bone=H_,**g,normals=ns,prio=1); goggles(hc[1]-.060,False)
    if kind=='selva':  # rounder shell, leaves tucked into the cover
        shell(m,hc,'shell',.132,C(.080,.090,.122,.146,.150,.150,.150),.110,.130,'CAMO',CAMO,g['grp']); straps(); r=np.random.default_rng(8); b=B('shell')
        for i in range(34):
            a=r.uniform(0,2*np.pi); e=r.uniform(.05,1.1); d=np.array([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)]); q=b.ray_cast(Vector(np.array([hc[0],hc[1]-.08,hc[2]])+d*.3),Vector(-d),.3)
            if q[0] is None: continue
            p=np.array(q[0]); s=np.cross(d,r.normal(size=3)); s/=np.linalg.norm(s); L=r.uniform(.045,.085); strap(m,'leaf',[p-d*.002,p+d*.016+s*L*.5,p+d*.010+s*L],r.uniform(.012,.024),.002,'SILK',CAMO+int(r.integers(0,2)),bone=H_,**g,prio=2,normals=[d,d,d])
    if kind=='boonie':
        n=36; prof=[(.158,-.108),(.150,-.100),(.128,-.090),(.108,-.082),(.104,-.074),(.101,-.030),(.090,.002),(.055,.012),(0,.013)]; th=np.linspace(0,2*np.pi,n,endpoint=False); P=[]
        for a,h in prof: P.append(np.stack([hc[0]+a*np.sin(th)*.98,np.full(n,hc[1]+h)+(.012*np.cos(2*th+.4)+.006*np.sin(3*th))*np.clip((a-.11)/.045,0,1),hc[2]+a*np.cos(th)*1.13],1))
        P=np.concatenate(P); F=orient(P,np.array([[i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j] for i in range(len(prof)-1) for j in range(n)])); Q,G=solid(P,F,.004); m.put('shell',Q,G,m.one(len(Q),H_),'CAMO',CAMO,**g,prio=0)
        r=np.random.default_rng(5); b=B('shell')
        for i in range(30):
            a=r.uniform(0,2*np.pi); y=hc[1]-r.uniform(.0,.075); d=np.array([np.sin(a),.25,np.cos(a)]);d/=np.linalg.norm(d); q=b.ray_cast(Vector(np.array([hc[0],y,hc[2]])+d*.3),Vector(-d),.3)
            if q[0] is None: continue
            p=np.array(q[0]); s=np.array([r.uniform(-.5,.5),-1,0]); L=r.uniform(.05,.10); strap(m,'leaf',[p,p+d*.014+s*L*.5,p+d*.020+s*L],r.uniform(.014,.026),.002,'CAMO',CAMO,bone=H_,**g,prio=2,normals=[d,d,d])

# ---- Marks of friend and foe: wide bands on both arms and round the headgear, self-lit; and the bomb bag ----
GLOW=125
def marks(m):
    for s in 'LR':
        band(m,'arm'+s,0,0xffffff,.50,.88,.012,'mark'+s,ref=['shirt'],rows=2,n=12); m.pieces[-1].update(pal=PATCH,layer='SILK',grp='marks',prio=0,glow=GLOW)
def headmark(m,hc,kind):
    b=tree([p for p in m.pieces if p['grp']=='h_'+kind and p['name'] in('shell','gog','gstrap','lens','mount','hband')]); y=hc[1]-(.034 if kind=='boonie' else .044); pts=[];ns=[]
    for t_ in np.linspace(0,2*np.pi,17):
        d=np.array([np.sin(t_),0,np.cos(t_)]); r_=[]
        for dy in(-.016,0,.016):
            q=b.ray_cast(Vector(np.array([hc[0],y+dy,hc[2]])+d*.3),Vector(-d),.3)
            if q[0] is not None: r_.append(np.hypot(q[0][0]-hc[0],q[0][2]-hc[2]))
        pts.append(np.array([hc[0],y,hc[2]])+d*(max(r_)+.001)); ns.append(d)
    strap(m,'headmark',pts,.040,.004,'SILK',PATCH,bone='head',grp='b_'+kind,normals=ns,prio=0); m.pieces[-1]['glow']=GLOW
def satchel(m):
    g=dict(grp='satchel'); y=m.j('hips')[1]+.045; B=tree(m.named('shirt','trousers')); pad(m,'bag',(0,y,0),(0,-.05,-1),.36,.23,.004,.135,B,'SILK',15,0xa08a52,bone='hips',**g,nx=6,ny=5,r=.22,puff=.4,prio=0); pad(m,'flap',(0,y+.055,0),(0,-.05,-1),.33,.12,.0,.012,m.named('bag'),'SILK',15,0x6d5c34,bone='hips',**g,nx=5,ny=3,r=.2,prio=0,flat=1)
    pad(m,'lamp',(.0,y+.03,0),(0,-.05,-1),.05,.035,.002,.012,m.named('flap'),'PAINT',15,0xff3a1c,bone='hips',**g,nx=3,ny=3,r=.3,prio=0,flat=1); m.pieces[-1]['glow']=200
    b=tree([p for p in m.pieces if p['grp'] in('body','rifle') and p['name'] in('shirt','plateF','plateB','cummer','pouch')]); a=np.array([-.17,y+.07,0]); c=np.array([.085,m.j('neck')[1]-.035,0]); 
    for z in(1,-1):
        pts=[];ns=[]
        for u in np.linspace(0,1,9):
            p=a+(c-a)*u; q=b.ray_cast(Vector(p+np.array([0,0,z*.5])),Vector((0,0,-z)),.6); h=np.array(q[0]) if q[0] is not None else np.array([p[0],p[1],0]); pts.append(h+np.array([0,0,z*.006])); ns.append([0,0,z])
        strap(m,'sling',pts,.045,.005,'SILK',15,dye=0x6d5c34,**g,prio=1,normals=ns)
