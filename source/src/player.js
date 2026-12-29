// First-person arms and whatever you are holding.
import * as T from 'three'
import {loadModel,reach,aimHand,worldTurn} from './people.js'
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js'
import {makeBat,makeMallet,makeHorn} from './building.js'
import {makeChicken,makeTool} from './gear.js'
import {QUAD,RAPID} from './punch.js'
const V=T.Vector3,v=(x,y,z)=>new V(x,y,z),ease=u=>u*u*(3-2*u)
export const WEAPONS={
 fists:{name:'Bare hands',reach:1.55,hit:.13,end:.42},
 bat:{name:'Baseball bat',reach:2.15,hit:.25,end:.74,make:makeBat,grip:-.27,r:.0165},
 mallet:{name:'Big mallet',reach:2.2,hit:.27,end:.76,make:makeMallet,grip:-.31,r:.021},
 chicken:{name:'Rubber chicken',reach:1.8,hit:.22,end:.62,make:makeChicken,grip:-.066,r:.0205},
 horn:{name:'Air horn',reach:0,hit:.1,end:1.02,make:makeHorn,grip:-.142,r:.0345}}
// [time, position, rotation] in camera space
const KEYS={
 bat:[[0,[.3,-.0,-.6],[-.5,.1,-.3]],[.12,[.4,-.02,-.36],[.3,-.9,-1.0]],[.25,[.12,-.1,-.62],[-1.25,.2,.55]],[.36,[-.22,-.16,-.5],[-1.35,.9,1.35]],[.74,[.3,-.0,-.6],[-.5,.1,-.3]]],
 mallet:[[0,[.3,.03,-.62],[-.42,.35,-.22]],[.14,[.28,.1,-.36],[.75,0,-.2]],[.27,[.1,-.12,-.68],[-1.5,0,.05]],[.38,[.1,-.2,-.62],[-1.75,0,.05]],[.76,[.3,.03,-.62],[-.42,.35,-.22]]],
 chicken:[[0,[.27,-.17,-.56],[-.12,-.28,-.12]],[.1,[.42,-.02,-.36],[.35,-.7,-.9]],[.22,[.08,-.14,-.62],[-1.15,.25,.6]],[.34,[-.18,-.2,-.5],[-1.25,.85,1.25]],[.62,[.27,-.17,-.56],[-.12,-.28,-.12]]],
 horn:[[0,[.25,-.13,-.46],[-.06,.62,-.05]],[.09,[.15,-.03,-.44],[.05,.12,0]],[.11,[.15,-.03,-.425],[.09,.12,0]],[.72,[.15,-.03,-.44],[.05,.12,0]],[1.02,[.25,-.13,-.46],[-.06,.62,-.05]]]}
export class Arms{
 constructor(camera){this.root=new T.Group;this.root.scale.setScalar(.3);camera.add(this.root);this.item='fists';this.t=9;this.side=1;this.bob=0;this.curl=0}
 async load(){
  const g=cloneRig(await loadModel('Male_Adult_12'));this.rig=g;g.rotation.y=Math.PI;g.position.set(0,-1.6,.1);this.root.add(g)
  const extra=[];g.traverse(o=>{
   if(!o.isMesh)return
   const keep=new Set,sk=o.skeleton.bones,ix=o.geometry.attributes.skinIndex,w=o.geometry.attributes.skinWeight,idx=o.geometry.index,out=[],glove=[]
   sk.forEach((b,i)=>{if(/(UpperArm|Forearm|Hand|Finger)/.test(b.name))keep.add(i)})
   const hand=new Set;sk.forEach((b,i)=>{if(/(Hand|Finger)/.test(b.name))hand.add(i)})
   const on=(i,keep_=keep)=>{const keep=keep_;let s=0;for(let k=0;k<4;k++)if(keep.has(ix.getComponent(i,k)))s+=w.getComponent(i,k);return s>.5}
   for(let i=0;i<idx.count;i+=3){const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);if(on(a)&&on(b)&&on(c))(on(a,hand)||on(b,hand)||on(c,hand)?glove:out).push(a,b,c)}
   o.geometry=o.geometry.clone();o.geometry.setIndex(out);o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false;o.visible=out.length>0
   if(glove.length){const m=o.clone();m.geometry=o.geometry.clone();m.geometry.setIndex(glove);m.material=new T.MeshStandardMaterial({color:0x353d4a,roughness:.58,normalMap:o.material.normalMap});m.bind(o.skeleton,o.bindMatrix);m.castShadow=false;m.frustumCulled=false;m.visible=true;extra.push([o.parent,m])}
  })
  for(const [a,m] of extra)a.add(m)
  this.b={};g.traverse(o=>this.b[o.name.replace(/^Bip01_?/,'')]=o)
  this.rest=[];g.traverse(o=>{if(/(UpperArm|Forearm|Hand|Finger)/.test(o.name)&&o.isBone)this.rest.push([o,o.quaternion.clone()])})
  this.root.updateWorldMatrix(true,true);{const P=o=>this.root.worldToLocal(o.getWorldPosition(new V)),a=P(this.b.R_UpperArm),c=P(this.b.R_Forearm);this.shoulder=a;this.armLen=a.distanceTo(c)+c.distanceTo(P(this.b.R_Hand))}this.grips={};for(const k in WEAPONS)if(WEAPONS[k].r)this.grips[k]=this.grasp(WEAPONS[k].r)
  this.models={};for(const k in WEAPONS)if(WEAPONS[k].make){const m=WEAPONS[k].make();m.traverse(o=>{if(o.isMesh){o.castShadow=false;o.frustumCulled=false}});m.visible=false;this.root.add(m);this.models[k]=m}
  this.tools={};for(const k of ['pick','wrench']){const m=makeTool(k);m.traverse(o=>o.frustumCulled=false);m.visible=false;this.root.add(m);this.tools[k]=m}this.pinches={R:this.pinch('R'),L:this.pinch('L')}
 }
 // Works out how the right hand closes round a handle of radius r. Every joint folds until it touches, as a real hand does.
 grasp(r){
  const B=this.b,P=o=>this.root.worldToLocal(o.getWorldPosition(new V)),Z=v(0,0,1),q=new T.Quaternion,W=P(B.R_Hand),F=n=>B['R_Finger'+n],set=(o,rest,ang)=>{o.quaternion.copy(rest).multiply(q.setFromAxisAngle(Z,ang));o.updateMatrixWorld(true)}
  const f=P(F(2)).sub(W).normalize(),a=P(F(1)).sub(P(F(4)));a.addScaledVector(f,-a.dot(f)).normalize();const n=new V().crossVectors(a,f),K=v(0,0,0);for(let i=1;i<5;i++)K.addScaledVector(P(F(i)),.25)
  const C=K.clone().addScaledVector(f,-.012).addScaledVector(n,r+.0135),far=p=>{const d=p.clone().sub(C);return d.addScaledVector(a,-d.dot(a)).length()},out={fingers:{},off:[C.clone().sub(W).dot(f),C.clone().sub(W).dot(a),C.clone().sub(W).dot(n)]}
  for(let i=1;i<5;i++){const J=[F(i),F(i+'1'),F(i+'2')],rest=J.map(o=>o.quaternion.clone()),L=[P(J[0]).distanceTo(P(J[1])),P(J[1]).distanceTo(P(J[2]))],end=()=>{ // the last joint has no child, so carry its line on
     const p0=P(J[2]),dir=v(1,0,0).applyQuaternion(J[2].getWorldQuaternion(new T.Quaternion)).applyQuaternion(this.root.getWorldQuaternion(new T.Quaternion).invert());const old=P(J[2]).sub(P(J[1])).normalize();if(dir.dot(old)<-.2)dir.negate();return p0.addScaledVector(dir,L[1]*.8)}
   const pad=[.0115,.0105,.0095],max=[1.45,1.7,1.15],ang=[0,0,0];for(let j=0;j<3;j++){const probe=()=>j===2?end():P(J[j+1]);let best=1e9;for(let x=0;x<=max[j];x+=.03){set(J[j],rest[j],x);const d=far(probe());if(d<r+pad[j]&&x>0||d>best+.0004)break;best=Math.min(best,d);ang[j]=x}set(J[j],rest[j],ang[j])}
   out.fingers[i]=ang}
  // the thumb goes round the other way and lies over the top
  const J=[F('0'),F('01'),F('02')],rest=J.map(o=>o.quaternion.clone()),lvl=P(F(1)).sub(C).dot(a),L=P(J[1]).distanceTo(P(J[2])),e=new T.Euler,goal=C.clone().addScaledVector(a,lvl+.006).addScaledVector(n.clone().multiplyScalar(.93).addScaledVector(f,-.37),r+.013)
  const pose=x=>{J[0].quaternion.copy(rest[0]).multiply(q.setFromEuler(e.set(x[0],x[1],x[2])));set(J[1],rest[1],x[3]);set(J[2],rest[2],x[4]);J[0].updateMatrixWorld(true)},line=o=>v(1,0,0).applyQuaternion(o.getWorldQuaternion(new T.Quaternion)).applyQuaternion(this.root.getWorldQuaternion(new T.Quaternion).invert())
  const sgn=Math.sign(line(J[2]).dot(P(J[2]).sub(P(J[1]))))||1,cost=x=>{pose(x);const m=P(J[1]),k=P(J[2]),t=k.clone().addScaledVector(line(J[2]),sgn*L*.85),in_=d=>Math.max(0,r+.012-d)**2*40;return t.distanceToSquared(goal)*9+in_(far(m))+in_(far(k))+in_(far(m.clone().lerp(k,.5)))+(x[0]**2+x[1]**2+x[2]**2)*3e-4+(x[3]-.35)**2*1.2e-4+(x[4]-.4)**2*1.2e-4}
  let x=[0,0,0,.2,.2],c=cost(x);const lo=[-1,-1.1,-1.1,-.2,-.2],hi=[1,1.1,1.1,1.1,1.2];for(let st=.32;st>.012;st*=.62)for(let k=0;k<7;k++)for(let i=0;i<5;i++)for(const s of [1,-1]){const y=[...x];y[i]=T.MathUtils.clamp(y[i]+s*st,lo[i],hi[i]);const d=cost(y);if(d<c){c=d;x=y}}
  out.thumb=x;out.miss=c;for(const [o,k] of this.rest){o.quaternion.copy(k)}this.root.updateWorldMatrix(true,true);return out
 }
 // Thumb and first finger brought together, to hold something thin. The other fingers fold out of the way.
 pinch(side){
  const F=n=>this.b[side+'_Finger'+n],q=new T.Quaternion,e=new T.Euler,Z=v(0,0,1),P=o=>this.root.worldToLocal(o.getWorldPosition(new V)),J=[F('1'),F('11'),F('12'),F('0'),F('01'),F('02')],rest=J.map(o=>o.quaternion.clone())
  const pose=x=>{for(let i=0;i<3;i++)J[i].quaternion.copy(rest[i]).multiply(q.setFromAxisAngle(Z,x[i]));J[3].quaternion.copy(rest[3]).multiply(q.setFromEuler(e.set(x[3],x[4],x[5])));for(let i=4;i<6;i++)J[i].quaternion.copy(rest[i]).multiply(q.setFromAxisAngle(Z,x[i+2]));J[0].updateMatrixWorld(true);J[3].updateMatrixWorld(true)}
  const cost=x=>{pose(x);const a=this.tip(side,1),b=this.tip(side,0),k=P(J[5]),m=P(J[2]);return (a.distanceTo(b)-.017)**2*12+Math.max(0,.03-k.distanceTo(m))**2*20+(x[0]-.62)**2*4e-4+(x[1]-.75)**2*3e-4+(x[2]-.4)**2*2e-4+(x[3]**2+x[4]**2+x[5]**2)*2.5e-4+(x[6]-.25)**2*2e-4+(x[7]-.3)**2*2e-4}
  let x=[.62,.75,.4,0,0,0,.25,.3],c=cost(x);const lo=[0,.1,0,-1,-1.1,-1.1,-.3,-.3],hi=[1.3,1.5,1,1,1.1,1.1,.9,.9];for(let st=.3;st>.01;st*=.62)for(let k=0;k<8;k++)for(let i=0;i<8;i++)for(const s of [1,-1]){const y=[...x];y[i]=T.MathUtils.clamp(y[i]+s*st,lo[i],hi[i]);const d=cost(y);if(d<c){c=d;x=y}}
  for(const [o,k] of this.rest)o.quaternion.copy(k);this.root.updateWorldMatrix(true,true);return x
 }
 tip(side,n){ // the end of a finger, or of the thumb (0)
  const a=this.b[side+'_Finger'+n+'1'],b=this.b[side+'_Finger'+n+'2'],P=o=>this.root.worldToLocal(o.getWorldPosition(new V)),p=P(a),k=P(b),d=v(1,0,0).applyQuaternion(b.getWorldQuaternion(new T.Quaternion)).applyQuaternion(this.root.getWorldQuaternion(new T.Quaternion).invert()),l=p.distanceTo(k);if(d.dot(k.clone().sub(p))<0)d.negate();return k.addScaledVector(d,l*(n?.8:.85))
 }
 // ---- the lock pick. job.t runs from the moment you are crouched: pick out of the pocket, then the wrench, then both at the lock.
 fiddle(j,cam,dir){
  const ss=T.MathUtils.smoothstep,t=j.t,q=new T.Quaternion,Y=v(0,1,0),away=j.off?ss(t,j.off,j.off+.45):0,work=t>1.55&&!j.still?1:0,L=v(0,.006,-.7);this.wob=(this.wob||0)+(work-(this.wob||0))*.12;const w=this.wob
  const mix=(a,b,k)=>a.clone().lerp(b,k),rise=ss(t,0,.5)*(1-away),go=ss(t,.95,1.45),lift=ss(t,.75,1.35)*(1-away)
  const tw=Math.sin(t*23)*Math.sin(t*5.3),dR=mix(v(-.62,.66,-.42),v(-.42,.2+.05*tw*w,-.88),go).normalize(),into=v(.06,.1,-1).normalize(),turn=(.1+.16*Math.sin(t*3.1))*w,along=v(1,.1+turn,-.12);along.addScaledVector(into,-along.dot(into)).normalize()
  // the wrench is an L: its short leg goes in the bottom of the lock and the long one is what you lean on
  const X=into.clone().negate(),qL=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X,along,new V().crossVectors(X,along))),qR=new T.Quaternion().setFromUnitVectors(Y,dR),cL=v(.0127,-.03,0),cR=v(0,-.012,0)
  const tipR=L.clone().add(v(.002,.004+.004*tw*w,0)),pR=mix(v(.3,-.75,-.45),mix(v(.07,-.12,-.55),tipR.addScaledVector(dR,-.117),go),rise),pL=mix(v(-.3,-.75,-.45),L.clone().add(v(-.001,-.0065,.004)).add(cL.clone().sub(v(-.0141,.0504,0)).applyQuaternion(qL)),lift)
  {const S=this.shoulder,l=this.armLen*.95;let z=.05;for(const [s,p] of [[1,pR],[-1,pL]]){const x=p.x+s*.05-s*S.x,y=p.y-S.y,room=Math.sqrt(Math.max(.01,l*l-x*x-y*y));z=Math.min(z,.1+p.z+.11+room-S.z)}this.rig.position.z=Math.max(-.3,z)} // lean in
  this.root.updateWorldMatrix(true,true)
  for(const [k,s,p,Q,m,c] of [['R',1,pR,qR,this.tools.pick,cR],['L',-1,pL,qL,this.tools.wrench,cL]]){
   m.visible=k==='R'?rise>.02:lift>.02;const h=this.b[k+'_Hand'],x=this.pinches[k],F=n=>this.b[k+'_Finger'+n],f=v(-s*.42,-.05,-.9).lerp(v(-s*.3,.45,-.84),k==='R'?1-go:0).normalize(),ac=v(-s*.45,.89,0)
   for(let i=0;i<3;i++)F(['1','11','12'][i]).quaternion.multiply(q.setFromAxisAngle(v(0,0,1),x[i]));F('0').quaternion.multiply(q.setFromEuler(new T.Euler(x[3],x[4],x[5])));F('01').quaternion.multiply(q.setFromAxisAngle(v(0,0,1),x[6]));F('02').quaternion.multiply(q.setFromAxisAngle(v(0,0,1),x[7]))
   for(let n=2;n<5;n++)['','1','2'].forEach((j,i)=>F(n+j).quaternion.multiply(q.setFromAxisAngle(v(0,0,1),[.72+.13*n,.95+.08*n,.6][i])))
   const pole=dir(v(s*.8,-1,.2));let goal=p.clone();for(let i=0;i<3;i++){reach(this.b[k+'_UpperArm'],this.b[k+'_Forearm'],h,cam(goal),pole);aimHand(h,F('1'),F('2'),F('4'),dir(f),dir(ac));const at_=this.tip(k,1).add(this.tip(k,0)).multiplyScalar(.5);goal.add(p).sub(at_);if(i===2)goal=at_}
   m.quaternion.copy(Q);m.position.copy(goal).sub(c.clone().applyQuaternion(Q))
  }
 }
 hold(k){this.item=k;this.t=9;if(this.models)for(const n in this.models)this.models[n].visible=n===k}
 // ---- fists: each click throws the next punch of four. Hold, and it is a flurry that ends in an uppercut.
 jab(){const c=this.combo;if(c&&c.k!=='quad')return false;if(c&&c.next)return false;if(c&&c.n<3&&c.out===undefined){c.next=true;return true}const n=c?0:this.last===undefined||this.time-this.lastAt>1.6?0:(this.last+1)%4;this.go({k:'quad',f:QUAD.hits[n][0]-5.2,n});return true}
 flurry(on){const c=this.combo;if(on){if(c?.k==='rapid'&&!c.off)return;this.go({k:'rapid',f:RAPID.from,t:0})}else if(c?.k==='rapid'&&!c.off){c.off=true;c.quit=c.t<.55}}
 go(c){c.w=this.combo?.w||0;c.x=0;c.old=this.now?[...this.now]:null;this.combo=c}
 fight(dt){ // moves the combo on and says what just landed
  const c=this.combo;this.time=(this.time||0)+dt;if(!c)return null;const C=c.k==='quad'?QUAD:RAPID,a=c.f;let ev=null;c.x+=dt;c.t=(c.t||0)+dt
  if(c.out===undefined)c.f+=dt*30*(c.k==='quad'?1.12:c.f>=RAPID.windup?.74:.69)
  if(c.k==='quad'){const h=C.hits[c.n];if(a<h[0]&&c.f>=h[0]){ev={k:c.n===3?'finish':'jab',side:h[1]};this.last=c.n;this.lastAt=this.time}
   if(c.f>h[0]+2&&c.out===undefined){if(c.next&&c.n<3){c.n++;c.next=false}else if(c.f>h[0]+5)c.out=0}}
  else{for(const h of C.hits)if(a<h[0]&&c.f>=h[0]&&(!c.off||c.f<C.windup+1))ev={k:'flurry',side:h[1],first:!c.hit},c.hit=true
   if(c.quit&&ev)c.out=0;else if(c.off&&!c.up){const q=C.peaks.find(q=>a<q&&c.f>=q);if(q){c.up=true;if(q!==C.windup){c.old=[...this.now];c.x=0;c.f=C.windup}}}
   else if(!c.off&&c.f>=C.loop[1]){c.old=[...this.now];c.x=0;c.f=C.loop[0]+(c.f-C.loop[1])}
   if(c.up&&a<C.upper&&c.f>=C.upper)ev={k:'upper',side:'R'};if(c.f>=C.end&&c.out===undefined)c.out=0}
  if(c.out!==undefined){c.out+=dt;c.w=Math.max(0,1-c.out/.26)}else c.w=Math.min(1,c.w+dt/.06)
  const i=Math.min(C.rows.length-2,Math.floor(c.f)),u=Math.min(1,c.f-i),A=C.rows[i],B=C.rows[i+1],m=c.old?Math.min(1,c.x/.075):1;this.now=A.map((v,j)=>{const q=v+(B[j]-v)*u;return m<1?c.old[j]+(q-c.old[j])*m:q})
  if(c.w<=0)this.combo=null;return ev
 }
 swing(){if(this.t<WEAPONS[this.item].end)return false;this.t=0;this.struck=false;this.side=-this.side;return true}
 squeeze(k=1){this.sq=Math.max(this.sq||0,k)}
 flop(m,dt){ // a rubber neck: it lags behind the swing, droops, and wobbles back
  const F=this.fl??={x:0,z:0,vx:0,vz:0,p:new V,v:new V},tip=v(0,.35,0).applyQuaternion(m.quaternion).add(m.position),h=Math.max(.004,dt),vel=tip.clone().sub(F.p).divideScalar(h);if(F.p.lengthSq()===0||vel.length()>30)vel.set(0,0,0)
  const inv=m.quaternion.clone().invert(),acc=vel.clone().sub(F.v).divideScalar(h).clampLength(0,90).applyQuaternion(inv),g=v(0,-1,0).applyQuaternion(inv);F.p.copy(tip);F.v.copy(vel);const yawed=T.MathUtils.clamp((this.turn||0)*16,-26,26)
  const w=this.wk||0,wx=Math.sin(this.bob*.5+.5)*.62*w,wz=Math.sin(this.bob+.4)*.42*w-.12*w // each step swings it: side to side with the hips, nodding with the feet
  for(let i=0;i<2;i++){const d=h/2,gx=.1+g.x*.85+wx,gz=.3+g.z*.85+wz;F.vx+=(-(F.x-gx)*95-acc.x*2.3+yawed-F.vx*5.2)*d;F.vz+=(-(F.z-gz)*95-acc.z*2.3-F.vz*5.2)*d;F.x=T.MathUtils.clamp(F.x+F.vx*d,-1.5,1.5);F.z=T.MathUtils.clamp(F.z+F.vz*d,-1.4,1.5)}
  const {neck,head}=m.userData;neck.rotation.set(F.z*.62,0,-F.x*.62);head.rotation.set(F.z*.5+.16,0,-F.x*.6)
  this.sq=(this.sq||0)*Math.exp(-7*dt);const q=this.sq;m.scale.set(1+q*.2,1-q*.16,1+q*.22);head.scale.setScalar(1+q*.24)
 }
 update(dt,moving,run,carrying){this.shove=Math.max(0,(this.shove||0)-dt);const cu=this.carry=(this.carry||0)+((carrying?1:0)-(this.carry||0))*Math.min(1,dt*10);
  const W=WEAPONS[this.item];this.t+=dt;this.bob+=dt*(moving?run?13:9:1.4);const amp=moving?run?.016:.01:.003,bx=Math.sin(this.bob*.5)*amp,by=-Math.abs(Math.sin(this.bob*.5))*amp
  let strike=!this.struck&&this.t>=W.hit&&this.t<W.end;if(strike)this.struck=true
  if(this.item!=='fists'||carrying)this.combo=null;const ev=this.fight(dt);if(this.item==='fists')strike=ev
  if(!this.rig)return strike
  for(const [o,q] of this.rest)o.quaternion.copy(q)
  this.root.updateWorldMatrix(true,true)
  const cam=p=>this.root.localToWorld(p.clone()),dir=p=>cam(p).sub(cam(v(0,0,0))).normalize(),q=new T.Quaternion
  const goal={L:v(-.23+bx,-.27+by,-.46),R:v(.23+bx,-.27+by,-.46)},fing={L:v(.22,.02,-1),R:v(-.22,.02,-1)},across={L:v(1,.75,0),R:v(-1,.75,0)};let gripped=null,curl={L:.38,R:.38};const pole={L:v(-.7,-1,.25),R:v(.7,-1,.25)}
  if(this.models)for(const n in this.models)this.models[n].visible=n===this.item&&cu<.5&&!this.job
  if(this.job){this.combo=null;this.fiddle(this.job,cam,dir);return false}else if(this.tools?.pick.visible)this.tools.pick.visible=this.tools.wrench.visible=false
  if(this.item==='fists'||cu>=.5){
   const c=this.combo;curl={L:.5,R:.5}
   if(c){const N=this.now,at=(k,o)=>v(N[k+o],N[k+o+1],N[k+o+2]);let far=0
    for(const [k,o,s] of [['L',0,-1],['R',12,1]]){const g=at(o,0),ext=T.MathUtils.smoothstep(-g.z,.36,.6),up=T.MathUtils.smoothstep(g.y,-.02,.12);g.y+=.05;g.x+=(s*.05-g.x)*ext*.72;g.y+=(-.09-g.y)*ext*.6*(1-up);g.z-=.16*ext;if(c.up&&s>0){const e=T.MathUtils.smoothstep(c.f,87.6,89.6);g.z+=(-.62-g.z)*e;g.y+=(g.y*.68-g.y)*e;g.x+=(.05-g.x)*e;far=Math.max(far,.55*e*c.w)} // keep the uppercut out in front of your nose
     far=Math.max(far,ext*c.w)
     goal[k].lerp(g,c.w);fing[k].lerp(at(o,3),c.w);across[k].lerp(at(o,6),c.w);pole[k].lerp(at(o,9),c.w);curl[k]=.5+.85*c.w}
    this.rig.position.z=.1-.17*far}else this.rig.position.z=.1
   if(cu>.01||this.shove){const w=Math.max(cu,this.shove*3.4),out=this.shove*1.1,wide=carrying?Math.min(.3,.1+carrying.prop.size.x*.32):.16;goal.L.lerp(v(-wide+.03,-.17,-.62-out),w);goal.R.lerp(v(wide+.03,-.17,-.62-out),w);across.L.lerp(v(.35,1,0),w);across.R.lerp(v(-.35,1,0),w)}
  }else{
   const K=KEYS[this.item],m=this.models[this.item];let i=0;const t=Math.min(this.t,K.at(-1)[0]);while(i<K.length-2&&t>K[i+1][0])i++
   const A=K[i],B=K[i+1],u=ease(T.MathUtils.clamp((t-A[0])/(B[0]-A[0]),0,1));m.position.set(...A[1]).lerp(v(...B[1]),u);m.position.x+=bx;m.position.y+=by
   m.quaternion.setFromEuler(new T.Euler(...A[2])).slerp(q.setFromEuler(new T.Euler(...B[2])),u)
   this.wk=(this.wk||0)+((moving?run?1.25:1:0)-(this.wk||0))*Math.min(1,dt*5)
   if(m.userData.neck&&this.wk>.004){const w=this.wk*(this.t<W.end?.25:1),pivot=v(0,W.grip,0).applyQuaternion(m.quaternion);m.quaternion.multiply(q.setFromEuler(new T.Euler(Math.sin(this.bob)*.07*w,0,Math.sin(this.bob*.5)*.17*w)));m.position.add(pivot).sub(v(0,W.grip,0).applyQuaternion(m.quaternion))} // hangs from the fist, so it swings from the fist
   m.updateMatrix()
   if(m.userData.neck)this.flop(m,dt)
   if(m.userData.label){const L=m.userData.label;L.rotation.y=Math.PI/2-.52-.88*(A[2][1]+(B[2][1]-A[2][1])*u);L.updateMatrix()} // the writing stays turned towards you
  const up=v(0,1,0).applyQuaternion(m.quaternion),g=m.position.clone().addScaledVector(up,W.grip)
   // knuckles point away and a little inwards, and the handle lies in the palm
   const G=this.grips[this.item],f=v(-.34,.16,-.93);f.addScaledVector(up,-f.dot(up)).normalize();const n=new V().crossVectors(up,f);across.R=up.clone();fing.R=f;goal.R=g.addScaledVector(f,-G.off[0]).addScaledVector(up,-G.off[1]).addScaledVector(n,-G.off[2]);gripped=G
   // lean in as far as it takes for the arm to get there
   {const S=this.shoulder,L=this.armLen*.97,dx=goal.R.x-S.x,dy=goal.R.y-S.y,room=Math.sqrt(Math.max(.0025,L*L-dx*dx-dy*dy)),z=Math.min(.1,.1+goal.R.z+room-S.z);this.rig.position.z=z;this.root.updateWorldMatrix(true,true)}
  }
  for(const [k,s] of [['L',-1],['R',1]]){
   const h=this.b[k+'_Hand'];reach(this.b[k+'_UpperArm'],this.b[k+'_Forearm'],h,cam(goal[k]),dir(pole[k]))
   aimHand(h,this.b[k+'_Finger1'],this.b[k+'_Finger2'],this.b[k+'_Finger4'],dir(fing[k]),dir(across[k]))
   if(gripped&&k==='R'){for(let n=1;n<5;n++)['','1','2'].forEach((j,i)=>this.b['R_Finger'+n+j].quaternion.multiply(q.setFromAxisAngle(v(0,0,1),gripped.fingers[n][i])));const x=gripped.thumb;this.b.R_Finger0.quaternion.multiply(q.setFromEuler(new T.Euler(x[0],x[1],x[2])));this.b.R_Finger01.quaternion.multiply(q.setFromAxisAngle(v(0,0,1),x[3]));this.b.R_Finger02.quaternion.multiply(q.setFromAxisAngle(v(0,0,1),x[4]));continue}
   for(let n=1;n<5;n++)for(const j of ['','1','2']){const o=this.b[k+'_Finger'+n+j];if(o)o.quaternion.multiply(q.setFromAxisAngle(v(0,0,1),curl[k]*(j?.95:.85)))}
   for(const j of ['','1','2']){const o=this.b[k+'_Finger0'+j];if(o)o.quaternion.multiply(q.setFromAxisAngle(v(0,0,1),curl[k]*.3))}
  }
  return strike
 }
}
