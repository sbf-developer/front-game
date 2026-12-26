"""LODs, shade, texture coordinates; writes assets/troops.js"""
import pickle,sys,json,gzip,base64,cv2
from gear import *
SPAN=[1.35,.9,1.9,1,3,.16,.52,1.25,2.2,1.8,1.55,1,2.4,1.6,1,1.5,.8,3,1.2,1.6,2.4,4,3,1.6,2.6,3.2,1.2,1.4,1.1]
OUT=['hips','spine','chest','upchest','neck','head','clavL','armL','foreL','handL','thighL','shinL','footL','toeL','clavR','armR','foreR','handR','thighR','shinR','footR','toeR','twistL','twistR']
D=pickle.load(open('body.pkl','rb')); H=D['H']; Tl=D['T']; SC=1.80/(D['V'][:13380,1].max()); FM=np.zeros((len(S),len(OUT)))
for i,n in enumerate(NAMES):
    k=n
    while k not in OUT: k=NAMES[PAR[IDX[k]]]
    FM[i,OUT.index(k)]=1
def decimate(P,F,n):
    T0=tri(F)
    if len(T0)<=n: return P,T0
    o=obj(P,F,'d'); mod(o,'TRIANGULATE'); mod(o,'WELD',merge_threshold=1e-5); mod(o,'DECIMATE',ratio=n/len(T0),use_collapse_triangulate=True); m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Q=np.empty(len(m.vertices)*3); m.vertices.foreach_get('co',Q); T_=np.array([list(p.vertices)[:3] for p in m.polygons]).reshape(-1,3); bpy.data.objects.remove(o); return Q.reshape(-1,3),T_
def charts(P,T,Wt):
    C=P[T].mean(1); lab=Wt[T].mean(1); trunk=[IDX[k] for k in('hips','spine','chest','upchest','neck','head','clavL','clavR')]; out=np.zeros((len(T),3,2))
    G=[(0,trunk,.15)]+[(k+1,[IDX[a+s] for a in b],r) for k,(b,s,r) in enumerate([(('arm',),'L',.055),(('arm',),'R',.055),(('fore','twist','hand'),'L',.045),(('fore','twist','hand'),'R',.045),(('thigh',),'L',.08),(('thigh',),'R',.08),(('shin',),'L',.06),(('shin',),'R',.06),(('foot','toe'),'L',.05),(('foot','toe'),'R',.05)])]
    ch=np.stack([lab[:,g].sum(1) for _,g,_ in G],1).argmax(1)
    for k,(_,g,r) in enumerate(G):
        m=ch==k
        if not m.any(): continue
        if k==0: A=np.zeros(3);Dv=np.array([0,1.,0]);X=np.array([1.,0,0]);Z=np.array([0,0,1.])
        elif k>=9: A=H[g[0]];Dv=np.array([0,0,1.]);X=np.array([1.,0,0]);Z=np.array([0,1.,0])
        else: A=H[g[0]];Dv=Tl[g[0]]-A;Dv/=np.linalg.norm(Dv);X=np.cross(Dv,[0,0,1.]);X/=np.linalg.norm(X);Z=np.cross(X,Dv)
        q=P[T[m]]-A;a=np.arctan2(q@X,q@Z);cc=C[m]-A;a0=np.arctan2(cc@X,cc@Z)[:,None];a=a0+np.angle(np.exp(1j*(a-a0)));out[m]=np.stack([a*r+k*.37,q@Dv+k*.21],-1)
    return out
def boxmap(P,T):
    p=P[T]; n=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]); a=np.abs(n).argmax(1); I=np.array([[2,1],[0,2],[0,1]])[a]; return np.stack([np.take_along_axis(p[:,k],I,1) for k in range(3)],1)
def bv(*ps):
    P=[];F=[];o=0
    for a,b in ps: P.append(a);F+=[tuple(int(v)+o for v in dict.fromkeys(q)) for q in b.tolist()];o+=len(a)
    return BVHTree.FromPolygons([Vector(v) for v in np.concatenate(P)],F)
def ao(P,N,B,rays=18,far=.22):
    r=np.random.default_rng(1); d=r.normal(size=(rays*3,3)); d/=np.linalg.norm(d,axis=1,keepdims=True); out=np.ones(len(P))
    for i,(p,n) in enumerate(zip(P,N)):
        s=c=0;o=Vector(p+n*.006)
        for v in d[(i*7)%3::3]:
            k=v@n
            if k<0:v=v-2*k*n;k=-k
            h=B.ray_cast(o,Vector(v),far);c+=k;s+=k*(1 if h[0] is None else (h[3]/far)**.7)
        out[i]=s/max(c,1e-6)
    return out
words=[];nv=0;parts={}
def octa(N):
    n=N/(np.abs(N).sum(1,keepdims=True)+1e-9); x,y=n[:,0].copy(),n[:,2].copy(); neg=n[:,1]<0; X=np.where(neg,(1-np.abs(y))*np.where(x>=0,1,-1),x);Y=np.where(neg,(1-np.abs(x))*np.where(y>=0,1,-1),y); q=lambda v:np.round(np.clip(v,-1,1)*127).astype(np.int64)&255; return q(X)|q(Y)<<8
def emit(key,lod,corners):
    """corners: lists of P,N,W24,uv,rgb(sqrt linear 0..1),ao,slot,pal,metal per triangle corner"""
    global nv
    P,N,Wt,U,C,A,Sl,Pa,M=[np.concatenate(c) for c in corners]; P=P*SC
    b=np.argsort(-Wt,1)[:,:4]; w=np.take_along_axis(Wt,b,1); 
    if lod==2: w[:,1:]=0
    if lod==1: w[:,2:]=0
    w/=w.sum(1,keepdims=True); wq=np.floor(w*255).astype(np.int64); wq[:,0]+=255-wq.sum(1); b=np.where(wq>0,b,0)
    q=lambda v:(np.round(v/2.2*32767).astype(np.int64)&65535); h=np.clip(U,-60,60).astype(np.float16).view(np.uint16).astype(np.int64); c=np.round(np.clip(C,0,1)*255).astype(np.int64)
    R_=np.stack([q(P[:,0])|q(P[:,1])<<16,q(P[:,2])|octa(N)<<16,h[:,0]|h[:,1]<<16,c[:,0]|c[:,1]<<8|c[:,2]<<16|np.round(A*255).astype(np.int64)<<24,b[:,0]|b[:,1]<<8|b[:,2]<<16|b[:,3]<<24,wq[:,0]|wq[:,1]<<8|wq[:,2]<<16|wq[:,3]<<24,Sl.astype(np.int64)|Pa.astype(np.int64)<<8|np.round(M*255).astype(np.int64)<<16,np.zeros(len(P),np.int64)],1).astype(np.uint32)
    u,inv=np.unique(R_,axis=0,return_inverse=True); inv=inv.reshape(-1,3); 
    # order for the vertex cache
    inv=inv[np.argsort(inv.min(1),kind='stable')]; g=inv[(inv[:,0]!=inv[:,1])&(inv[:,1]!=inv[:,2])&(inv[:,0]!=inv[:,2])]
    parts.setdefault(key,[None]*3)[lod]=(nv,g.astype(np.uint16)); words.append(u); nv+=len(u)
def lin(c): v=np.array([c>>16&255,c>>8&255,c&255])/255.; v=np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4); return np.sqrt(v)
def corners(p,Q,T_,sh,W_=None):
    t=cKDTree(p['P']); _,i=t.query(Q); N0=p['N'][i]; g=T_.reshape(-1); W_=p['W'][i]; n=len(g); fn=np.cross(Q[T_[:,1]]-Q[T_[:,0]],Q[T_[:,2]]-Q[T_[:,0]]); fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-12; N_=N0[g].copy(); f3=np.repeat(fn,3,0); bad=(N_*f3).sum(1)<.25; N_[bad]=f3[bad]
    soft=p['layer'] in('CAMO',) or p['name'][:4] in('trou','shir','glov'); uv=charts(Q,T_,W_) if soft or p['name'] in('cummer','belt') else boxmap(Q,T_); s=LAY.index(p['layer']); sc={'CAMO':1.5,'SILK':3.}.get(p['layer'],1)
    return [Q[g],N_,(W_@FM)[g],uv.reshape(-1,2)/SPAN[s]*sc,np.tile(lin(p['color']),(n,1)),sh[i][g],np.full(n,s+(p.get('glow',60 if p['name'][:5]=='patch' or p['name']=='tag' else 0)<<24),np.int64),np.full(n,p['pal']),np.full(n,p['metal']*.8)]
def collect(L): return [list(z) for z in zip(*L)]
pcs=D['pieces']
for p in pcs:
    P,F=p['P'],p['F']; p['N']=vnorm(P,F)
grp={}
for p in pcs: grp.setdefault(p['grp'],[]).append(p)
if '--drop-hidden' or 1:
    # cloth under the plates and boots under the cuffs never shows
    outer=bv(*[(p['P'],p['F']) for p in grp['rifle'] if p['name'] in('plateF','plateB')]); 
    for p in grp['body']:
        if p['name']=='trousers':
            y=p['P'][:,1]; k=y>.19; p['F']=p['F'][k[p['F']].any(1)]
        if p['name']=='shirt': 
            Bp=grp['body'][0]; y=p['P'][:,1]; k=y>D['H'][IDX['spine']][1]-.005; p['F']=p['F'][k[p['F']].any(1)]
BUD={'body':(3000,720,166),'kit':(1350,390,84),'hat':(620,170,44)}
FARKEEP=('markL','markR','headmark','bag','flap','pack','tube','cone','tip','plateF','plateB','strip','shell','trousers','shirt','bootL','bootR','bootshaftL','bootshaftR','gloveL','gloveR','boxx','panel','shoulderx')
import collections; tot={}
def lods(key,ps,B,bud):
    for p in ps: p['sh']=ao(p['P'],p['N'],B)**.9 if len(p['P'])<4000 else None
    for p in ps:
        if p['sh'] is None: # sparse shade spread over the dense cloth
            i=np.random.default_rng(1).choice(len(p['P']),2600,replace=False); a=ao(p['P'][i],p['N'][i],B); d,j=cKDTree(p['P'][i]).query(p['P'],k=5); w=1/(d+.004); p['sh']=((a[j]*w).sum(1)/w.sum(1))**.9
    for l,n in enumerate(bud):
        use=[p for p in ps if l==0 or l==1 and p['prio']<=1 or l==2 and p['name'] in FARKEEP]
        if l==2 and key=='sniper': k=[p for p in use if p['name']=='strip']; use=[p for p in use if p['name']!='strip']+k[::4]
        if l==1 and key=='sniper': k=[p for p in ps if p['name']=='strip']; use=[p for p in use if p['name']!='strip']+k[::2]
        if l==1 and key=='h_selva': use+=[p for p in ps if p['name']=='leaf'][::3]
        area=np.array([np.linalg.norm(np.cross(p['P'][tri(p['F'])[:,1]]-p['P'][tri(p['F'])[:,0]],p['P'][tri(p['F'])[:,2]]-p['P'][tri(p['F'])[:,0]]),axis=1).sum() for p in use]); full=np.array([len(tri(p['F'])) for p in use])
        w=area**.62; 
        if key=='body': w=w*np.array([1.5 if p['name'][:5]=='glove' and l==0 else 1 for p in use])
        want=np.zeros(len(use)); left=n; free=np.ones(len(use),bool)
        for _ in range(6):
            q=w*free/max((w*free).sum(),1e-9)*left; hit=free&(q>=full); want=np.where(free,q,want)
            if not hit.any(): break
            want[hit]=full[hit]; left=n-want[~free|hit].sum(); free&=~hit
        cs=[]
        for p,k in zip(use,want):
            Q,T_=decimate(p['P'],p['F'],max(int(k),[12,8,6][l]))
            if len(T_): cs.append(corners(p,Q,T_,p['sh']))
        emit(key,l,collect(cs)); tot[key,l]=len(parts[key][l][1])
P0=[(p['P'],p['F']) for p in grp['body']]; rif=[(p['P'],p['F']) for p in grp['rifle']]; jh=[(p['P'],p['F']) for p in grp['h_jade'] if p['name']=='shell']
hv=pickle.load(open('h_jade0.pkl','rb')); hf=[(hv['P'],np.concatenate([hv['F'],hv['F'][:,2:]],1))]
lods('body',grp['body'],bv(*P0,*rif,*hf),BUD['body'])
for k in('rifle','support','sniper','rocket','medic'): lods(k,grp[k],bv(*P0,*hf,*[(p['P'],p['F']) for p in grp[k]]),BUD['kit'])
for k in[g for g in grp if g.startswith('h_')]: lods(k,grp[k],bv(*P0,*hf,*[(p['P'],p['F']) for p in grp[k]]),BUD['hat'])
lods('marks',grp['marks'],bv(*P0),(96,48,40))
for k in[g for g in grp if g.startswith('b_')]: lods(k,grp[k],bv(*hf),(64,48,20))
lods('satchel',grp['satchel'],bv(*P0,*rif,*[(p['P'],p['F']) for p in grp['satchel']]),(420,130,30))
import heads as HD
faces=[];names=list(HD.HEADS)
for hi,n in enumerate(names):
    h=pickle.load(open(f'h_{n}.pkl','rb')); faces.append((h['img'][...,::-1]*255).round().astype(np.uint8)); P,F=h['P'],h['F']; B=bv(*P0,*rif,*jh,(P,np.concatenate([F,F[:,2:]],1)))
    # keep seams: decimate with texture coordinates carried along
    for l,k in enumerate((1100,220,40)):
        o=obj(P,np.concatenate([F,F[:,2:]],1),'d'); u=o.data.uv_layers.new(name='u'); u.data.foreach_set('uv',h['uv'].reshape(-1).astype(np.float32)); g=o.vertex_groups.new(name='f'); hj=D['C']['headj']
        for i in range(len(P)): g.add([i],float(np.clip(.25+.75*HD.smo(hj[2]+.05,hj[2]+.075,P[i,2])*HD.smo(hj[1]+.0,hj[1]+.03,P[i,1])*HD.smo(hj[1]+.16,hj[1]+.13,P[i,1]),0,1)),'REPLACE')
        dm=mod(o,'DECIMATE',ratio=k/len(F),use_collapse_triangulate=True); 
        m=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); Q=np.empty(len(m.vertices)*3);m.vertices.foreach_get('co',Q);Q=Q.reshape(-1,3);T_=np.array([list(p.vertices)[:3] for p in m.polygons]);U_=np.array([[m.uv_layers[0].data[i].uv[:] for i in list(p.loop_indices)[:3]] for p in m.polygons]); bpy.data.objects.remove(o)
        _,i=cKDTree(P).query(Q); a=ao(P,h['N'],B,14,.16) if l==0 else a0; a0=a; e=T_.reshape(-1); cs=[[Q[e],h['N'][i][e],(h['W'][i]@FM)[e],U_.reshape(-1,2),np.ones((len(e),3)),(.35+.65*a[i])[e],np.full(len(e),40+hi),np.full(len(e),15),np.zeros(len(e))]]
        if l<2:
            e=h['eF'].reshape(-1); cs.append([h['eP'][e],h['eN'][e],(h['eW']@FM)[e],h['euv'].reshape(-1,2),np.ones((len(e),3)),np.full(len(e),.8),np.full(len(e),60+hi),np.full(len(e),15),np.zeros(len(e))])
        emit('f_'+n,l,collect(cs)); tot['f_'+n,l]=len(parts['f_'+n][l][1])
    mk=h['mask']; p=dict(name='mask',P=mk['P'],F=mk['F'],W=mk['W'],N=vnorm(mk['P'],mk['F']),layer='SILK',color=0xffffff,pal=SCARF,metal=0); sh=np.clip(ao(p['P'],p['N'],bv(*P0,*rif,*jh,(p['P'],p['F'])),12,.16),0,1)
    for l,k in enumerate((260,80,20)): Q,T_=decimate(p['P'],p['F'],k); emit('m_'+n,l,collect([corners(p,Q,T_,sh)]))
print(tot); V8=np.concatenate(words); print('vertices',nv)
Bn=[];off=0
def add(a):
    global off
    b=np.ascontiguousarray(a).tobytes(); b+=b'\0'*(-len(b)%4); r=[off,int(a.size)]; Bn.append(b); off+=len(b); return r
meta=dict(bones=OUT,parents=[-1 if PAR[IDX[n]]<0 else OUT.index(NAMES[PAR[IDX[n]]]) for n in OUT],rest=[round(float(v*SC),5) for n in OUT for v in H[IDX[n]]],heads=names,verts=add(V8),parts={k:[[b,*add(g.reshape(-1))] for b,g in v] for k,v in parts.items()},clips={})
m=Man(D['V']); 
for s in 'LR':
    from gear import fist
    c=(H[IDX['f21'+s]]+H[IDX['f51'+s]]+H[IDX['f31'+s]]+H[IDX['hand'+s]])/4; up=H[IDX['f21'+s]]-H[IDX['f51'+s]]; up/=np.linalg.norm(up); _,palm=fist(D['V'],s,[(0,0,0)]*4,(0,0,0)); al=(H[IDX['f31'+s]]+H[IDX['f41'+s]])/2; meta['palm'+s]=dict(at=[round(float(v*SC),5) for v in al+palm*.030-(al-H[IDX['hand'+s]])*.10],up=[round(float(v),4) for v in up],face=[round(float(v),4) for v in palm])
leg=lambda H_:np.linalg.norm(H_[IDX['shinL']]-H_[IDX['thighL']])+np.linalg.norm(H_[IDX['footL']]-H_[IDX['shinL']])
BN,C=pickle.load(open('clips.pkl','rb')); assert BN==OUT[:22]
import mocap_leg
k=leg(H)*SC/mocap_leg.leg
for n,o in dict(idle='idle',walk='walk',jog='jog',run='run',work='work').items():
    c=C[o]; q=c['q']; r=c['root']*k; 
    if n in('idle','work'): q=q[::2];r=r[::2]
    q=q/np.linalg.norm(q,axis=-1,keepdims=True); meta['clips'][n]=dict(n=len(q),dur=round(c['dur'],4),speed=round(c['speed']*k,3),q=add(np.round(q*32767).astype('<i2')),root=add(np.round(r*10000).astype('<i2')))
raw=gzip.compress(b''.join(Bn),9); fs=np.vstack([np.hstack(faces[:5]),np.hstack(faces[5:])]); ok,w=cv2.imencode('.webp',fs,[cv2.IMWRITE_WEBP_QUALITY,90]); meta['faces']='data:image/webp;base64,'+base64.b64encode(w).decode()
open(sys.argv[1],'w').write('// Soldiers of five nations: bodies, gear, faces and motion. Built by tools/troops, sources in assets/SOURCES.md.\nconst troopsPack='+json.dumps(meta,separators=(',',':'))[:-1]+',"data":"'+base64.b64encode(raw).decode()+'"};\n'); print(len(raw)>>10,'k data',len(w)>>10,'k faces')
