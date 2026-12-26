from gear import *
import cv2
TX=R+'textures/'
def rc(c,a=0,e=0):
    d={'caucasian':c,'african':a,'asian':e}; return {k:v for k,v in d.items() if v}
two=lambda n,v:{n.replace('*','l'):v,n.replace('*','r'):v}
# name: race, age, face, skin photo, tint, eyes, brow, beard
HEADS=dict(
 nord0=dict(race=rc(1),age=.10,x={'chin/chin-prominent-incr':.35,'head/head-rectangular':.4,'nose/nose-hump-incr':.25},skin='young_caucasian_male2',eyes='blue',brow='001',hair=(74,52,34),beard=.45),
 nord1=dict(thick=1.1,race=rc(1),age=.42,x={'head/head-square':.6,'nose/nose-volume-incr':.4,'chin/chin-width-incr':.4},skin='middleage_caucasian_male',eyes='grey',brow='006',hair=(92,66,42),beard=.95),
 jade0=dict(thick=.85,race=rc(0,0,1),age=.10,x={'head/head-oval':.4,'chin/chin-prominent-incr':.2},skin='young_asian_male',eyes='blackbrown',brow='003',hair=(20,16,14),beard=.08),
 jade1=dict(race=rc(0,0,1),age=.42,x={'head/head-square':.5,**two('cheek/*-cheek-bones-incr',.5)},skin='middleage_asian_male',eyes='blackbrown',brow='006',hair=(18,14,12),beard=.35),
 sahra0=dict(race=rc(.82,.18),age=.14,x={'nose/nose-hump-incr':.55,'nose/nose-scale-vert-incr':.25,'head/head-oval':.4},skin='young_caucasian_male',tint=(.88,.78,.69),eyes='darkbrown',brow='008',hair=(18,14,12),beard=1.1),
 sahra1=dict(thick=1.25,race=rc(.80,.20),age=.45,x={'nose/nose-hump-incr':.7,'head/head-rectangular':.4,'nose/nose-scale-depth-incr':.3},skin='middleage_caucasian_male',tint=(.83,.73,.64),eyes='brown',brow='006',hair=(22,17,14),beard=1.5),
 savan0=dict(race=rc(0,1),age=.10,x={'head/head-oval':.4,'chin/chin-prominent-incr':.2},skin='young_african_male',tint=(1.62,1.66,1.72),eyes='darkbrown',brow='001',hair=(14,11,10),beard=.35),
 savan1=dict(race=rc(0,1),age=.40,x={'head/head-square':.5,'chin/chin-width-incr':.3},skin='middleage_african_male',tint=(1.45,1.48,1.52),eyes='blackbrown',brow='006',hair=(14,11,10),beard=.8),
 selva0=dict(race=rc(.50,.12,.38),age=.12,x={'head/head-oval':.3,**two('cheek/*-cheek-bones-incr',.35)},skin='young_caucasian_male',tint=(.90,.80,.68),eyes='darkbrown',brow='003',hair=(18,14,12),beard=.35),
 selva1=dict(race=rc(.45,.15,.40),age=.42,x={'head/head-square':.4,'nose/nose-volume-incr':.4},skin='middleage_caucasian_male',tint=(.82,.73,.61),eyes='brown',brow='006',hair=(20,16,14),beard=.7))
RF=((.632,.175,1.0,.860)) # face, scalp and neck on the photo
SZ=512
def smo(a,b,x): 
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
# the face gets most of the picture, the scalp little
KX=([0,.36,.40,1],[0,.13,.16,1]); KY=([0,.17,.24,.76,.83,1],[0,.07,.12,.88,.93,1])
def wx(x): return np.interp(x,*KX)
def wy(y): return np.interp(y,*KY)
def face_uv(uv,eye=False):
    x,y=uv[...,0],1-uv[...,1]
    if eye: return np.stack([(436+x*72)/SZ,(436+y*72)/SZ],-1)
    a,b,c,d=RF; return np.stack([wx(np.clip((x-a)/(c-a),0,1))*.9999,wy(np.clip((y-b)/(d-b),0,1))*.9999],-1)
def head(name,canon):
    d=HEADS[name]; V=person(sex='male',race=d['race'],age=d['age'],muscle=.66,weight=.50,height=.6,prop=.4,extra=d['x']); m=Man(V); dom=np.array(NAMES)[W.argmax(1)]
    # stand this head on the shared neck
    sh=np.array([0,canon['chin'],0]); k=(canon['top']-canon['headj'][1])/(V[:13380,1].max()-m.j('head')[1]); 
    fit=lambda P:(P-m.j('head'))*k+canon['headj']
    keep=np.isin(dom,['head','jaw','neck','eyeL','eyeR']); keep[13380:]=False; F=FV[keep[FV].all(1)]; Fu=FU[keep[FV].all(1)]
    # inside of the mouth and scalp under the helmet stay out
    c=V[F].mean(1); hj=m.j('head'); top=V[:13380,1].max(); 
    f,u=tris(F,Fu); P,ff,ui=compact(V,f); N=vnorm(V,FV[(FV<13380).all(1)])[ui]
    B=BVHTree.FromPolygons([Vector(p) for p in P],ff.tolist()); T3=P[ff].mean(1); tn=np.cross(P[ff[:,1]]-P[ff[:,0]],P[ff[:,2]]-P[ff[:,0]]); tn/=np.linalg.norm(tn,axis=1,keepdims=True)+1e-12
    cen=np.array([0,hj[1]+.07,hj[2]+.01]); vis=np.ones(len(ff),bool)
    for i,(q,n) in enumerate(zip(T3,tn)):
        o=(q-cen); r=0
        for e in (n,n+[0,0,.8],n+[.6,0,.2],n+[-.6,0,.2]):
            e=e/np.linalg.norm(e)
            if B.ray_cast(Vector(q+n*.0006),Vector(e),.3)[0] is None: r=1;break
        vis[i]=r
    for _ in range(2):
        k_=np.zeros(len(P),bool); k_[ff[vis]]=True; vis=vis|(k_[ff].sum(1)>=2)
    keepv=vis.copy(); ff=ff[vis]; uu=UV[u[vis]]
    eyes=proxy('proxies/eyes_low-poly.pack',V*10); ef,eu=tris(eyes['faces'],eyes['fuv']); eP=eyes['P']*.1; eN=vnorm(eP,np.concatenate([ef,ef[:,2:]],1)); fr=eN[ef].mean(1)[:,2]>.15; ef=ef[fr];eu=eu[fr]
    # ---- photo, then brows, beard and short hair painted by place ----
    im=cv2.imread(TX+'skin_'+d['skin']+'.jpg')[...,::-1].astype(np.float32)/255; H_,W_=im.shape[:2]; a,b,c_,e_=RF; big=cv2.resize(im[int(b*H_):int(e_*H_),int(a*W_):int(c_*W_)],(1024,1024),interpolation=cv2.INTER_AREA); g_=(np.arange(SZ*2)+.5)/SZ/2; mx,my=np.meshgrid(np.interp(g_,KX[1],KX[0])*1024-.5,np.interp(g_,KY[1],KY[0])*1024-.5); img=cv2.resize(cv2.remap(big,mx.astype(np.float32),my.astype(np.float32),cv2.INTER_LINEAR),(SZ,SZ),interpolation=cv2.INTER_AREA)
    if 'tint' in d: img=img**1.05*np.array(d['tint'],np.float32)
    pos=np.zeros((SZ,SZ,3),np.float32); nor=np.zeros((SZ,SZ,3),np.float32); hit=np.zeros((SZ,SZ),bool); fu=face_uv(uu)*SZ
    for t_,q in zip(ff,fu):
        x0,y0=np.floor(q.min(0)).astype(int);x1,y1=np.ceil(q.max(0)).astype(int); 
        if (x1-x0)>160 or (y1-y0)>160: continue
        gx,gy=np.meshgrid(np.arange(max(0,x0),min(SZ,x1+1)),np.arange(max(0,y0),min(SZ,y1+1))); A_,B_,C_=q; dn=(B_[1]-C_[1])*(A_[0]-C_[0])+(C_[0]-B_[0])*(A_[1]-C_[1])
        if abs(dn)<1e-9: continue
        l0=((B_[1]-C_[1])*(gx+.5-C_[0])+(C_[0]-B_[0])*(gy+.5-C_[1]))/dn; l1=((C_[1]-A_[1])*(gx+.5-C_[0])+(A_[0]-C_[0])*(gy+.5-C_[1]))/dn; l2=1-l0-l1; k_=(l0>-.02)&(l1>-.02)&(l2>-.02)
        pos[gy[k_],gx[k_]]=l0[k_][:,None]*P[t_[0]]+l1[k_][:,None]*P[t_[1]]+l2[k_][:,None]*P[t_[2]]; nor[gy[k_],gx[k_]]=l0[k_][:,None]*N[t_[0]]+l1[k_][:,None]*N[t_[1]]+l2[k_][:,None]*N[t_[2]]; hit[gy[k_],gx[k_]]=1
    lipm=np.clip((img[...,0]-img[...,1]*1.45)*6,0,1)*0
    rg=np.random.default_rng(3); X,Y,Z=pos[...,0],pos[...,1],pos[...,2]; ey=eP[:,1].mean(); ez=eP[:,2].max(); hair=np.array(d['hair'],np.float32)/255; grain=cv2.GaussianBlur(rg.random((SZ,SZ)).astype(np.float32),(0,0),.9); grain=(grain-grain.mean())/grain.std()
    # beard: jaw, chin, lip and sideburns, away from the mouth
    mth=ey-.072; jaw=smo(mth+.022,mth-.006,Y-.35*np.clip(np.abs(X)-.030,0,1))*smo(ey-.175,ey-.135,Y)*smo(hj[2]-.015,hj[2]+.02,Z); lip=np.exp(-((X/.026)**4))*np.exp(-(((Y-(mth+.004))/.011)**2)); stache=np.exp(-((X/.030)**6))*np.exp(-(((Y-(mth+.017))/.0075)**2)); side=smo(.058,.066,np.abs(X))*smo(ey-.09,ey-.05,Y)*smo(ey+.03,ey+.01,Y)*smo(hj[2]+.005,hj[2]+.02,Z)*smo(hj[2]+.055,hj[2]+.040,Z); bm_=np.clip(np.maximum(jaw*(1-lip),np.maximum(stache,side*.9)),0,1)*hit
    lp=np.exp(-((X/.030)**6))*np.exp(-(((Y-(mth-.001))/.016)**4))*hit; g_=img.mean(-1,keepdims=True); sk_=np.median(img[hit&(Y>ey-.05)&(Y<ey-.02)&(Z>hj[2]+.04)],0); img=img*(1-.5*lp[...,None])+.5*lp[...,None]*(g_/max(sk_.mean(),1e-3)*sk_*np.array([1.03,.96,.95]))
    s_=d['beard']; al=np.clip(bm_*(.42*min(s_,1)+.42*max(0,s_-.7))*(1+.12*grain),0,.93)[...,None]; img=img*(1-al)+hair*(.75+.2*grain[...,None])*al
    # cropped hair where no helmet hides it
    hl=smo(ey+.052,ey+.066,Y-.25*np.clip(np.abs(X)-.03,0,1)*0+.55*np.clip(hj[2]+.075-Z,0,.2))*hit; hl=np.maximum(hl,smo(hj[2]+.012,hj[2]-.010,Z)*smo(ey-.075,ey-.045,Y)*hit); al=np.clip(hl*(.88+.08*grain),0,.96)[...,None]; img=img*(1-al)+hair*(.8+.25*grain[...,None])*al
    # brows
    ax=np.abs(X); q=(ax-.0135)/.044; yb=ey+.0215+.0085*np.sin(np.clip(q,0,1)*2.2)-.004*np.clip(q,0,1)**2; th_=.0062*(1-.55*np.clip(q,0,1)**1.5)*d.get('thick',1); st_=cv2.GaussianBlur(rg.random((SZ,SZ)).astype(np.float32),(0,0),sigmaX=2.2,sigmaY=.6); st_=(st_-st_.mean())/st_.std(); am=np.exp(-np.abs((Y-yb)/th_)**2.6)*smo(0,.10,q)*smo(1.02,.86,q)*hit*(Z>hj[2]+.03)*np.clip(.80+.16*st_,0,1); am=am.astype(np.float32)
    al=np.clip(cv2.GaussianBlur(am,(0,0),.6)*1.05,0,.95)[...,None]; img=img*(1-al)+hair*.8*al
    # shade the sockets, nostrils and under the jaw, then bleed the edges
    occ=np.ones((SZ,SZ),np.float32); ys,xs=np.where(hit); st=ys%2+xs%2==0; dirs=rg.normal(size=(14,3)); dirs/=np.linalg.norm(dirs,axis=1,keepdims=True)
    for y_,x_ in zip(ys[st],xs[st]):
        p,n=pos[y_,x_],nor[y_,x_]; s=0;c0=0
        for v in dirs:
            k_=v@n; 
            if k_<0:v=v-2*k_*n;k_=-k_
            h=B.ray_cast(Vector(p+n*.002),Vector(v),.05); c0+=k_; s+=k_*(1 if h[0] is None else h[3]/.05)
        occ[y_:y_+2,x_:x_+2]=s/c0
    occ=cv2.GaussianBlur(occ,(0,0),1.6); img=img*(.42+.58*occ)[...,None]
    hm=hit.astype(np.uint8); bl=img.copy(); mk=hm.astype(np.float32)
    for r_ in(3,9,27): 
        bb=cv2.blur(bl*mk[...,None],(r_,r_)); w_=cv2.blur(mk,(r_,r_)); f_=bb/np.maximum(w_,1e-4)[...,None]; bl=np.where((mk>0)[...,None],bl,f_); mk=np.maximum(mk,(w_>1e-3)*.5).astype(np.float32)
    img=np.clip(bl,0,1); e=cv2.imread(TX+'eyes_'+d['eyes']+'.png',1)[...,::-1].astype(np.float32)/255; img[436:508,436:508]=cv2.resize(e,(72,72),interpolation=cv2.INTER_AREA)*.82
    # weights: head, and the neck blending to the chest
    y=P[:,1]; k1=smo(hj[1]-.055,hj[1]+.005,y+.35*np.clip(P[:,2]-hj[2]-.02,0,1)); w=np.zeros((len(P),len(S))); w[:,IDX['head']]=k1; w[:,IDX['neck']]=1-k1
    # brow glasses slot: mask cloth over the lower face
    g=(P[:,1]<mth+.047-.0*np.abs(P[:,0]))&(P[:,1]>hj[1]-.10); mf=ff[g[ff].all(1)]; mP,mF,mu=compact(P,np.concatenate([mf,mf[:,2:]],1)); mP0=mP.copy(); mP=smooth(mP,mF,14,.5); mN=vnorm(mP,mF); mP=mP+mN*.006; mP=pushout(mP,mF,P,np.concatenate([ff,ff[:,2:]],1),.0045); mP=smooth(mP,mF,2,.4)
    ew=np.zeros((len(eP),len(S))); ew[:,IDX['head']]=1
    return dict(name=name,P=fit(P),F=ff,N=N,W=w,uv=face_uv(uu),eP=fit(eP),eF=ef,eN=eN,eW=ew,euv=face_uv(eyes['uv'][eu],True),img=img,mask=dict(P=fit(mP),F=mF,W=w[mu]))
