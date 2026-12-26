// film strips: N frames of one soldier along a script; node ws.cjs . strip.js out 1280 720 ; env S=names
const fs=require('fs');
module.exports=async(p,save,out)=>{
await p.evaluate(()=>{document.getElementById('menu')&&(document.getElementById('menu').style.display='none');W.light&&0;
window.cut=document.createElement('canvas');
window.film=(o)=>{ // o:{n,step,setup,tick,w,h,dist,yaw,fov,floor}
 const L=W.troops.list;while(L.length)W.troops.free(L[0]);const X=o.x??PX,Z=o.z??PZ;const u=W.troops.make({nation:o.nation||'nord',kit:o.kit||'rifle',seed:o.seed||5});u.x=X;u.z=Z;u.y=W.solid.floorAt(X,Z,W.height(X,Z)+1);u.gun=o.gun||'m16';u.yaw=o.yaw??-Math.PI/2;window.U=u;o.setup&&o.setup(u);quiet(o.warm??50,16.7);
 const n=o.n||10,cw=o.w||190,ch=300;cut.width=cw*n;cut.height=ch;const g=cut.getContext('2d');const t0=W.S.t;const cam=W.cam;
 for(let i=0;i<n;i++){for(let k=0;k<(o.step||3);k++){const dt=1/60,t=W.S.t-t0+dt;if(o.tick)o.tick(u,t,dt);if(!u.dead){u.x+=u.vx*dt;u.z+=u.vz*dt;if(!o.fly)u.y=W.solid.floorAt(u.x,u.z,u.y+.5)}
  const d=(o.dist||4.2)*.72,a=o.cam??0;const cx=u.x,cz=u.z;W.cam.fov=o.dist>20?40:33;W.cam.aspect=1280/720;W.cam.updateProjectionMatrix();window.CAM=()=>{W.cam.position.set(cx+Math.sin(a)*d,u.y+1.15,cz+Math.cos(a)*d);W.cam.rotation.set(-.04,a,0)};
  if(k<(o.step||3)-1)quiet(1,16.7)}
  W.renderer.shadowMap.needsUpdate=true;now_+=16.7;W.S.tick+=0;W.beat(now_);const C=W.canvas,sh=C.height,sw=sh*cw/ch;g.drawImage(C,(C.width-sw)/2,0,sw,sh,i*cw,0,cw,ch)}
 return cut.toDataURL('image/jpeg',.88)};
W.frame(79,'filmcam',()=>window.CAM&&CAM());
// flat open ground
let best=null;for(let x=-900;x<900;x+=23)for(let z=-900;z<900;z+=23){const h=W.height(x,z);if(h<3)continue;let r=0;for(let a=0;a<6.3;a+=.7)for(const q of[6,14])r=Math.max(r,Math.abs(W.height(x+Math.cos(a)*q,z+Math.sin(a)*q)-h));if(!best||r<best[2])if(!W.solid.floorAt||Math.abs(W.solid.floorAt(x,z,h+30)-h)<.05)best=[x,z,r]}
window.PX=best[0];window.PZ=best[1];window.F=(sp,yaw,dir=0)=>[-Math.sin(yaw+dir)*sp,-Math.cos(yaw+dir)*sp];window.go2=(u,sp,dir,dt,grip=13)=>{const[a,b]=F(sp,u.yaw,dir),k=1-Math.exp(-dt*grip);u.vx+=(a-u.vx)*k;u.vz+=(b-u.vz)*k}});
const S={
slope:`(()=>{let b=null;for(let x=-800;x<800;x+=19)for(let z=-800;z<800;z+=19){const h=W.height(x,z);if(h<4)continue;const g=Math.hypot(W.height(x+2,z)-h,W.height(x,z+2)-h)/2;if(g>.42&&g<.55&&Math.abs(W.solid.floorAt(x,z,h+20)-h)<.05){b=[x,z];break}}const[x,z]=b;return{n:12,step:7,w:300,dist:6,x,z,tick:(u,t)=>{if(!u.dead)u.dead={at:W.S.t,x:-1.5,y:0,z:.9,part:'chest'}}}})()`,

plant:`{n:12,step:8,cam:.9,tick:(u,t)=>{u.side='foe';u.pack=t<.8;if(!u.nx&&t>.15){u.nx=1;u.act='plant';u.actAt=W.S.t}if(t>1.4)u.act=null}}`,
sides:`{n:12,step:3,setup:u=>{u.side='mine';u.pack=true;},tick:(u,t)=>{u.yaw=t*8;if(t>.3)u.side='foe'}}`,
sidefar:`{n:12,step:3,dist:28,setup:u=>{u.side='mine'},tick:(u,t)=>{u.yaw=t*8;if(t>.3)u.side='foe'}}`,
start:`{n:12,step:4,tick:(u,t,dt)=>go2(u,t<.5?5.8:0,0,dt)}`,
walk:`{n:12,step:4,tick:(u,t,dt)=>go2(u,3.4,0,dt)}`,
sprint:`{n:12,step:3,setup:u=>{},warm:5,tick:(u,t,dt)=>go2(u,6.6,0,dt)}`,
strafeL:`{n:12,step:4,yaw:0,setup:u=>u.aiming=true,tick:(u,t,dt)=>go2(u,t<.45?3:-3,1.57,dt),cam:Math.PI}`,
back:`{n:12,step:4,setup:u=>u.aiming=true,tick:(u,t,dt)=>go2(u,3,3.14,dt)}`,
turn:`{n:12,step:4,yaw:0,cam:Math.PI,tick:(u,t,dt)=>{u.yaw=Math.min(2.4,t*3)}}`,
crouch:`{n:12,step:4,tick:(u,t,dt)=>{u.stance=t>.15&&t<.65?1:0;go2(u,2,0,dt)}}`,
slide:`{n:12,step:4,setup:u=>{const v=F(6.4,u.yaw);u.vx=v[0];u.vz=v[1]},warm:0,tick:(u,t,dt)=>{u.stance=t>.12?1:0;go2(u,t<.12?6.4:t<.55?7*(1-(t-.12)):0,0,dt)}}`,
peek:`{n:12,step:4,yaw:0,cam:Math.PI,setup:u=>u.aiming=true,tick:(u,t)=>{u.lean=Math.sin(t*7)}}`,
fire:`{n:12,step:2,setup:u=>{u.aiming=true},dist:2.6,tick:(u,t)=>{if(!u.nx||t>u.nx){u.nx=t+.085;u.fired=W.S.t}}}`,
bolt:`{n:12,step:6,gun:'m24',kit:'sniper',setup:u=>{u.aiming=true},dist:2.6,tick:(u,t)=>{if(!u.nx){u.nx=1;u.fired=W.S.t}}}`,
reload:`{n:12,step:13,dist:2.6,tick:(u,t)=>{if(!u.nx){u.nx=1;u.act='reload';u.actAt=W.S.t}if(t>2.4)u.act=null}}`,
throw:`{n:12,step:5,tick:(u,t)=>{if(!u.nx){u.nx=1;u.act='throw';u.actAt=W.S.t}if(t>.95)u.act=null}}`,
melee:`{n:12,step:3,tick:(u,t)=>{if(!u.nx){u.nx=1;u.act='melee';u.actAt=W.S.t}if(t>.55)u.act=null}}`,
...Object.fromEntries(['head','chest','belly','arm','leg'].map(q=>['hit_'+q,`{n:12,step:3,setup:u=>u.aiming=true,tick:(u,t)=>{if(!u.nx){u.nx=1;u.hitAt=W.S.t;u.hitX=-1;u.hitZ=0;u.hitPart='${q}';u.hitForce=1.1}}}`])),
knife:`{n:12,step:3,gun:'knife',cam:-.6,yaw:Math.PI-.6,tick:(u,t)=>{if(!u.nx){u.nx=1;u.act='melee';u.actAt=W.S.t}if(t>.55)u.act=null}}`,
weak:`{n:12,step:5,setup:u=>u.s.weakTill=1e9,tick:(u,t,dt)=>go2(u,2.6,0,dt)}`,
...Object.fromEntries(['head','chest','belly','arm','leg'].map(q=>['die_'+q,`{n:12,step:7,w:300,tick:(u,t)=>{if(!u.dead)u.dead={at:W.S.t,x:-1.7,y:0,z:.2,part:'${q}'}}}`])),
die_front:`{n:12,step:7,w:300,tick:(u,t)=>{if(!u.dead)u.dead={at:W.S.t,x:1.7,y:0,z:.2,part:'chest'}}}`,
die_blast:`{n:12,step:7,w:300,dist:6,tick:(u,t)=>{if(!u.dead)u.dead={at:W.S.t,x:-3,y:2.4,z:.8,part:'blast'}}}`,
die_run:`{n:12,step:7,w:300,dist:5,setup:u=>{const v=F(6,u.yaw);u.vx=v[0];u.vz=v[1]},warm:0,tick:(u,t)=>{if(t>.3&&!u.dead)u.dead={at:W.S.t,x:-.6,y:0,z:.2,part:'chest'}}}`,
jump:`{n:12,step:4,fly:1,tick:(u,t,dt)=>{go2(u,4,0,dt);u.v??=6.3;const f=W.solid.floorAt(u.x,u.z,u.y+.2);u.y+=u.v*dt;u.v-=17*dt;if(u.y<f){u.y=f;u.v=0}}}`};
global.STRIPS=S;
for(const k of (process.env.S||Object.keys(S).join()).split(',')){const d=await p.evaluate(c=>film((0,eval)('('+c+')')),S[k]);fs.writeFileSync(out+k+'.jpg',Buffer.from(d.split(',')[1],'base64'))}
console.log(await p.evaluate(()=>W.steps.filter(s=>s.fails||s.broken).map(s=>s.name).join()+' '+JSON.stringify(W.troops.stats)))}
