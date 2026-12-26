"""Packs trees grown by Evermere's systems/arbor.js (exported to JSON) into assets/trees.js."""
import sys,json,base64,io,numpy as np,cv2
r=json.load(open(sys.argv[1])); im=cv2.imdecode(np.frombuffer(base64.b64decode(r['leaf'].split(',')[1]),np.uint8),-1); im=cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA)
ok,b=cv2.imencode('.webp',im,[cv2.IMWRITE_WEBP_QUALITY,82]); out={}; blob=b''
def put(a):
    global blob; a=np.asarray(a); blob+=b'\0'*(-len(blob)%4); o=len(blob); blob+=a.tobytes(); return [o,a.size]
for n,vs in r['trees'].items():
    out[n]=[]
    for v in vs:
        L=[]
        for lod in v:
            e={}
            for k in 'wl':
                g=lod[k]; P=np.array(g['position']).reshape(-1,3); e[k]={'p':put((P/12*32767).clip(-32767,32767).astype('<i2')),'n':put((np.array(g['normal'])*127).clip(-127,127).astype('i1')),'u':put((np.array(g['uv'])*4096).round().clip(-32767,32767).astype('<i2')),'i':put(np.array(g['i'],'<u2')),'c':len(P)}
            L.append(e)
        out[n].append(L)
open(sys.argv[2],'w').write('// Trees, grown by the generator in Evermere. Packed by tools/trees.py.\nconst treePack={meta:%s,data:"%s",leaf:"data:image/webp;base64,%s"};\n'%(json.dumps(out,separators=(',',':')),base64.b64encode(blob).decode(),base64.b64encode(b).decode())); print(len(blob)>>10,len(b)>>10)
cv2.imwrite('/tmp/leaf.jpg',im[...,:3]*(im[...,3:]>100)+90*(im[...,3:]<=100))
