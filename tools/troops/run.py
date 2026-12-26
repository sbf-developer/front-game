import pickle,sys,time
from heads import *
def canon():
    V=person(sex='male',race={'caucasian':.4,'african':.35,'asian':.25},age=.15,muscle=.74,weight=.50,height=.42,prop=.7,extra={'torso/torso-vshape-incr':.35}); return V
if __name__=='__main__':
    what=sys.argv[1]; V=canon(); m=Man(V); top=V[:13380,1].max(); C=dict(headj=m.j('head'),top=top,chin=m.j('jaw')[1]); print('height',top,'head',m.j('head'))
    if what=='heads':
        for n in (sys.argv[2:] or HEADS): t=time.time(); h=head(n,C); pickle.dump(h,open(f'h_{n}.pkl','wb')); cv2.imwrite(f'h_{n}.png',(h['img'][...,::-1]*255).astype(np.uint8)); print(n,len(h['F']),len(h['eF']),round(time.time()-t),flush=True)
    else:
        t=time.time(); reset(); uniform(m,V); base=len(m.pieces); print('uniform',round(time.time()-t),flush=True)
        for k in('rifle','support','sniper','rocket','medic'):
            n=len(m.pieces); hold=m.pieces[:base]; m.pieces=hold[:]; kit(m,k); new=m.pieces[base:]; 
            C.setdefault('kits',[]).extend(new); m.pieces=hold
        hc=np.array([0,top+.012,m.j('head')[2]+.012])
        for k in('nord','jade','sahra','savan','selva','boonie'): m.pieces=m.pieces[:base]; headgear(m,hc,k); headmark(m,hc,k); C['kits'].extend(m.pieces[base:])
        m.pieces=m.pieces[:base]+[p for p in C['kits'] if p['grp']=='rifle']; n=len(m.pieces); marks(m); satchel(m); C['kits'].extend(m.pieces[n:])
        m.pieces=m.pieces[:base]+C.pop('kits'); pickle.dump(dict(V=V,H=m.H,T=m.T,pieces=m.pieces,C=C),open('body.pkl','wb'))
        import collections; c=collections.Counter()
        for p in m.pieces: c[p['grp']]+=len(tri(p['F']))
        print(c,round(time.time()-t))
