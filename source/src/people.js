import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone as cloneRig} from 'three/addons/utils/SkeletonUtils.js'
import {asset} from './assets.js'

const V=T.Vector3,Qn=T.Quaternion
export const CAST=[
 ['Male_Adult_04','m'],['Female_Adult_05','f'],['Male_Adult_08','m'],['Female_Adult_07','f'],['Male_Adult_06','m'],
 ['Female_Adult_13','f'],['Male_Adult_12','m'],['Female_Adult_08','f'],['Male_Adult_13','m'],['Female_Adult_14','f'],
 ['Male_Adult_16','m'],['Female_Adult_03','f'],['Male_Adult_02','m'],['Male_Adult_17','m']]
const RISES=['back_1','back_2','front_1','front_2','side_1','side_2']
export const HR=['Business_Female_01','f']
export const NAMES={m:['Marcus','Danny','Owen','Theo','Ravi','Callum','Jonah','Miles','Tariq','Lewis','Noel','Idris','Pete','Howard'],f:['Priya','Hannah','Grace','Zoe','Nadia','Ellie','Carmen','Freya','Imani','Robyn','Tess','Maya','Joan','Leila']}

let clipSet
const models={}
function readClips(buf){
 const dv=new DataView(buf),n=dv.getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),ints=new Int16Array(buf.slice(4+n)),out={}
 for(const key in h){
  const e=h[key]
  out[key]=new T.AnimationClip(key,e.d,e.t.map(([node,p,count,scale,off])=>{
   const w=p==='q'?4:3,v=new Float32Array(count*w)
   for(let i=0;i<v.length;i++)v[i]=ints[off+i]/32767*scale
   // Walking clips travel forward. The office moves people itself.
   if(p==='p'&&key.includes('walk'))for(let i=0;i<count;i++){v[i*3]=0;v[i*3+2]=0}
   const times=count===1?[0]:Array.from({length:count},(_,i)=>i*e.d/(count-1)),name=T.PropertyBinding.sanitizeNodeName(node)
   return p==='q'?new T.QuaternionKeyframeTrack(name+'.quaternion',times,v):new T.VectorKeyframeTrack(name+'.position',times,v)
  }))
 }
 return out
}
export async function loadPeople(){clipSet??={...readClips(await asset('clips')),...await asset('getup').then(readClips).catch(e=>(console.warn('No getting up',e),{}))}}
const SKIN_DEPTH=new T.MeshDepthMaterial
export function loadModel(name){
 return models[name]??=asset(name).then(buf=>new GLTFLoader().parseAsync(buf.slice(0),'')).then(g=>{
  g.scene.traverse(o=>{
   if(!o.isMesh)return
   o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;if(o.isSkinnedMesh)o.customDepthMaterial=SKIN_DEPTH
   const m=o.material;m.envMapIntensity=.55
   if(m.name==='opacity'){m.transparent=false;m.alphaTest=.42;m.side=T.DoubleSide;m.depthWrite=true;o.castShadow=false}
   if(m.normalMap)m.normalScale.set(.8,.8)
  })
  return g.scene
 })
}
const nameOf=n=>T.PropertyBinding.sanitizeNodeName('Bip01 '+n)
const a=new V,b=new V,d=new V,e=new V,q=new Qn,q2=new Qn,q3=new Qn,UP=new V(0,1,0)

export function worldTurn(bone,delta){ // rotate a bone by a world-space rotation
 bone.parent.getWorldQuaternion(q2)
 bone.quaternion.premultiply(q3.copy(q2).invert().multiply(delta).multiply(q2))
 bone.updateMatrixWorld(true)
}
const t0=new V,t1=new V,t2=new V,ax=new V,dq=new Qn
export function reach(upper,fore,hand,target,pole,weight=1){ // two-bone arm solve
 upper.getWorldPosition(t0);fore.getWorldPosition(t1);hand.getWorldPosition(t2)
 const goal=d.lerpVectors(t2,target,weight),l1=t0.distanceTo(t1),l2=t1.distanceTo(t2),dir=e.subVectors(goal,t0)
 const dist=T.MathUtils.clamp(dir.length(),.05,l1+l2-.004);dir.normalize()
 const bend=a.copy(pole).addScaledVector(dir,-pole.dot(dir)).normalize()
 const cos=(l1*l1+dist*dist-l2*l2)/(2*l1*dist),h=l1*Math.sqrt(Math.max(0,1-cos*cos))
 const elbow=b.copy(t0).addScaledVector(dir,l1*cos).addScaledVector(bend,h),end=ax.copy(t0).addScaledVector(dir,dist)
 dq.setFromUnitVectors(t1.sub(t0).normalize(),elbow.clone().sub(t0).normalize());worldTurn(upper,dq)
 fore.getWorldPosition(t1);hand.getWorldPosition(t2)
 dq.setFromUnitVectors(t2.sub(t1).normalize(),end.sub(t1).normalize());worldTurn(fore,dq)
}
const f0=new V,f1=new V,f2=new V
export function aimHand(hand,first,middle,last,fingers,across,weight=1){
 middle.getWorldPosition(f0).sub(hand.getWorldPosition(f1)).normalize();worldTurn(hand,dq.setFromUnitVectors(f0,fingers).slerp(q3.identity(),1-weight))
 first.getWorldPosition(f0).sub(last.getWorldPosition(f1));f0.addScaledVector(fingers,-f0.dot(fingers)).normalize()
 f1.copy(across).addScaledVector(fingers,-across.dot(fingers)).normalize();worldTurn(hand,dq.setFromAxisAngle(fingers,Math.atan2(f2.crossVectors(f0,f1).dot(fingers),f0.dot(f1))*weight))
}
const TOUCHED=['Spine','Spine1','Spine2','Neck','Head','L UpperArm','L Forearm','L Hand','R UpperArm','R Forearm','R Hand','L Finger1','L Finger2','L Finger3','L Finger4','R Finger1','R Finger2','R Finger3','R Finger4','L Thigh','L Calf','R Thigh','R Calf']
// Cache surface points for each bone so the floor follows shoes and clothing too.
const floorSamples=new WeakMap
function samples(o){
 const g=o.geometry
 if(floorSamples.has(g))return floorSamples.get(g)
 const {position,skinIndex,skinWeight}=g.attributes,groups=new Map
 for(let i=0;i<position.count;i++){
  let j=0
  for(let k=1;k<4;k++)if(skinWeight.getComponent(i,k)>skinWeight.getComponent(i,j))j=k
  const id=skinIndex.getComponent(i,j)
  if(!groups.has(id))groups.set(id,Array(6).fill(i))
  const ends=groups.get(id)
  for(let k=0;k<6;k++){
   const axis=k>>1,d=position.getComponent(i,axis)-position.getComponent(ends[k],axis)
   if(k%2?d>0:d<0)ends[k]=i
  }
 }
 const all=[],feet=[]
 for(const [id,ends] of groups)for(const i of new Set(ends)){
  all.push(i)
  if(/foot|toe|calf/i.test(o.skeleton.bones[id].name))feet.push(i)
 }
 const result={all,feet};floorSamples.set(g,result);return result
}
function clearFloor(P,floor,whole){
 if(!P.floorMeshes){
  P.floorMeshes=[]
  P.rig.traverse(o=>{if(o.isSkinnedMesh)P.floorMeshes.push({o,...samples(o)})})
 }
 P.root.updateWorldMatrix(true,false)
 P.root.updateMatrixWorld(true) // refresh the skin's inverse matrix before sampling
 const v=new T.Vector3()
 let low=floor
 for(const {o,all,feet} of P.floorMeshes)for(const i of whole?all:feet)
  low=Math.min(low,o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).y)
 if(low>=floor)return
 const node=P.rag?P.base:P.rig
 node.getWorldPosition(v);v.y+=floor-low+.004
 node.position.copy(node.parent.worldToLocal(v))
 node.updateMatrixWorld(true)
}
const RAG=['Pelvis','Spine2','Head','L UpperArm','L Forearm','L Hand','R UpperArm','R Forearm','R Hand','L Thigh','L Calf','L Foot','R Thigh','R Calf','R Foot']
const LINKS=[[0,1],[1,2],[1,3],[1,6],[3,6],[0,9],[0,12],[9,12],[3,9],[6,12],[3,12],[6,9],[3,4],[4,5],[6,7],[7,8],[9,10],[10,11],[12,13],[13,14],[2,3],[2,6]]
const LIMITS=[[2,0,.52],[5,3,.2],[8,6,.2],[11,9,.38],[14,12,.38],[10,13,.12],[11,14,.12],[4,0,.2],[7,0,.2]] // minimum distances

export class Person{
 constructor(model,sex,seed){
  this.sex=sex;this.seed=seed;this.rig=cloneRig(model);this.root=new T.Group;this.root.add(this.rig)
  this.b={};this.rig.traverse(o=>{if(o.isBone||o.name.startsWith('Bip01'))this.b[o.name.replace(/^Bip01_?/,'')]=o})
  this.bone=n=>this.b[n.replace(/ /g,'_')]
  this.base=this.rig.getObjectByName('Bip01');this.root.updateMatrixWorld(true);this.headRest=this.bone('Head').getWorldQuaternion(new Qn).invert();this.mixer=new T.AnimationMixer(this.rig);this.actions={}
  this.saved=TOUCHED.map(n=>[this.bone(n),new Qn]).filter(x=>x[0])
  this.jaw=this.b.MJaw;this.jawRest=this.jaw?.quaternion.clone()
  this.lids=['LEyeBlinkTop','REyeBlinkTop'].map(n=>this.b[n]).filter(Boolean);this.lidRest=this.lids.map(o=>o.position.clone())
  this.time=seed*7.3;this.type=0;this.typeGoal=0;this.look=new V;this.lookWeight=0;this.lookGoal=0;this.talkUntil=0
  this.flinch=new V;this.flinchV=new V;this.rag=null;this.mode='';this.blinkAt=1+seed%3;this.gestureAt=6+(seed*3.7)%12
  this.tt=seed;this.speed=1;this.slouch=0;this.sleep=0;this.sleepGoal=0;this.recover=0;this.heightScale=1;this.tap=0;this.tapGoal=0;this.mouseOK=true;this.fright=null
 }
 clip(n){return clipSet[this.sex+'_'+n]}
 play(name,fade=.35,once=false){
  if(this.current===name&&!once)return
  const c=this.clip(name);if(!c)return
  const next=this.actions[name]??=this.mixer.clipAction(c),prev=this.actions[this.current]
  next.reset();next.enabled=true;next.setEffectiveWeight(1)
  next.setLoop(once?T.LoopOnce:name.includes('walk')?T.LoopRepeat:T.LoopPingPong,once?1:Infinity);next.clampWhenFinished=once
  if(!once)next.time=(this.seed*1.7)%c.duration
  next.play();if(prev&&prev!==next&&fade)prev.crossFadeTo(next,fade,false);else if(prev&&prev!==next)prev.stop()
  this.current=name
 }
 sit(typing){this.mode='sit';this.typeGoal=typing?1:0;this.play(typing||this.atTable?'sit_table_idle_neutral_01':'sit_chair_idle_neutral_01')}
 stand(name='idle_neutral_01'){this.mode='stand';this.typeGoal=0;this.play(name)}
 gesture(name){this.play(name,.3,true);this.gestureEnd=this.time+this.clip(name).duration}
 say(seconds){this.talkUntil=this.time+seconds}
 knock(dir,power){ // dir: world-space, level
  this.flinchV.addScaledVector(dir,power)
 }
 startle(power=1,delay=0){ // hands up, off the seat, then ears covered
  if(this.fright&&(this.fright.t<.4||this.fright.p>power))return;this.fright={t:-delay,p:power,ears:power>.75&&(this.seed*7+Math.floor(this.time*3))%3!==0}
 }
 ragdoll(dir,power,up){
  this.fright=null;this.shock=0;this.lean=0;this.rig.position.set(0,0,0)
  this.root.updateMatrixWorld(true)
  this.rag={t:0,acc:0,pts:RAG.map((n,i)=>{
   const p=this.bone(n).getWorldPosition(new V);if(i===2)p.y+=.09
   const v=dir.clone().multiplyScalar(power*(.55+p.y*.55)*(i===2?1.25:1));v.y+=up*(.6+.4*Math.random());v.x+=(Math.random()-.5)*.8;v.z+=(Math.random()-.5)*.8
   return {p,o:p.clone().addScaledVector(v,-1/90),r:i===2?.11:i<2?.13:.055}})}
  const R=this.rag;R.len=LINKS.map(([i,j])=>R.pts[i].p.distanceTo(R.pts[j].p))
  R.q0={};for(const n of ['Spine2','Head','L UpperArm','L Forearm','R UpperArm','R Forearm','L Thigh','L Calf','R Thigh','R Calf'])R.q0[n]=this.bone(n).getWorldQuaternion(new Qn)
  R.base0=this.base.getWorldQuaternion(new Qn);R.off=this.base.getWorldPosition(new V).sub(R.pts[0].p).applyQuaternion(R.base0.clone().invert())
  R.p0=R.pts.map(x=>x.p.clone());R.hip0=this.frame(R.p0,12,9,0,1);R.chest0=this.frame(R.p0,6,3,1,2)
  this.mixer.stopAllAction();this.current=null;this.typeGoal=this.type=0;this.flinch.set(0,0,0);this.flinchV.set(0,0,0)
 }
 frame(P,r,l,lo,hi){
  const y=P[hi].clone().sub(P[lo]).normalize(),x=P[l].clone().sub(P[r]);const z=x.cross(y).normalize(),x2=new V().crossVectors(y,z)
  return new Qn().setFromRotationMatrix(new T.Matrix4().makeBasis(x2,y,z))
 }
 stepRagdoll(dt,boxes,floor=0){
  const R=this.rag,h=1/90;for(const n of R.pts){ // whatever they start tucked under must not throw them out
   const p=n.p,inside=s=>p.y<s[4]+n.r&&p.x>s[0]-n.r&&p.x<s[1]+n.r&&p.z>s[2]-n.r&&p.z<s[3]+n.r
   if(!n.skip)n.skip=new Set(boxes.filter(inside));else for(const s of n.skip)if(!inside(s))n.skip.delete(s)}
  R.t+=dt;R.acc+=Math.min(dt,.05)
  while(R.acc>=h){
   R.acc-=h
   for(const n of R.pts){a.subVectors(n.p,n.o).multiplyScalar(.992);n.o.copy(n.p);n.p.add(a);n.p.y-=9.81*h*h}
   for(let k=0;k<10;k++){
    LINKS.forEach(([i,j],m)=>{const u=R.pts[i].p,v=R.pts[j].p,l=a.subVectors(v,u).length()||1e-5;a.multiplyScalar(.5*(l-R.len[m])/l);u.add(a);v.sub(a)})
    for(const [i,j,min] of LIMITS){const u=R.pts[i].p,v=R.pts[j].p,l=a.subVectors(v,u).length()||1e-5;if(l<min){a.multiplyScalar(.5*(l-min)/l);u.add(a);v.sub(a)}}
    for(const n of R.pts){
     const p=n.p
     for(const s of boxes){
      if(n.skip.has(s))continue
      if(p.y>s[4]+n.r||p.x<s[0]-n.r||p.x>s[1]+n.r||p.z<s[2]-n.r||p.z>s[3]+n.r)continue
      const o=[p.x-s[0]+n.r,s[1]+n.r-p.x,p.z-s[2]+n.r,s[3]+n.r-p.z,s[4]+n.r-p.y],m=o.indexOf(Math.min(...o))
      if(m<2)n.o.x=p.x=m?s[1]+n.r:s[0]-n.r;else if(m<4)n.o.z=p.z=m===2?s[2]-n.r:s[3]+n.r;else n.o.y=p.y=s[4]+n.r
     }
     if(p.y<n.r+floor){p.y=n.r+floor;if(k===9){n.o.x+=(p.x-n.o.x)*.3;n.o.z+=(p.z-n.o.z)*.3;n.o.y=p.y}}
    }
   }
  }
  const P=R.pts.map(n=>n.p),turn=(bone,world)=>{bone.parent.getWorldQuaternion(q);bone.quaternion.copy(q.invert().multiply(world));bone.updateMatrixWorld(true)}
  const hip=this.frame(P,12,9,0,1).multiply(R.hip0.clone().invert()),chest=this.frame(P,6,3,1,2).multiply(R.chest0.clone().invert())
  const baseQ=hip.clone().multiply(R.base0)
  const parent=this.base.parent;parent.updateMatrixWorld(true)
  this.base.position.copy(parent.worldToLocal(R.off.clone().applyQuaternion(baseQ).add(P[0])));turn(this.base,baseQ)
  turn(this.bone('Spine2'),chest.clone().multiply(R.q0.Spine2))
  turn(this.bone('Head'),q2.setFromUnitVectors(a.subVectors(R.p0[2],R.p0[1]).normalize(),b.subVectors(P[2],P[1]).normalize()).clone().multiply(R.q0.Head))
  for(const [n,i,j] of [['L UpperArm',3,4],['L Forearm',4,5],['R UpperArm',6,7],['R Forearm',7,8],['L Thigh',9,10],['L Calf',10,11],['R Thigh',12,13],['R Calf',13,14]])
   turn(this.bone(n),q2.setFromUnitVectors(a.subVectors(R.p0[j],R.p0[i]).normalize(),b.subVectors(P[j],P[i]).normalize()).clone().multiply(R.q0[n]))
  clearFloor(this,floor,true)
 }
 relocate(fn){ // move the body to a new place without the pose jumping
  const p=this.base.getWorldPosition(new V),w=this.base.getWorldQuaternion(new Qn);fn();this.root.updateMatrixWorld(true)
  this.base.position.copy(this.base.parent.worldToLocal(p));this.base.quaternion.copy(this.base.parent.getWorldQuaternion(new Qn).invert().multiply(w));this.root.updateMatrixWorld(true)
 }
 // Off the floor the way a real person does it, from however they landed. The recordings end standing at the root and facing its front,
 // so turning the root until the first picture lies where the body lies is all it takes. Gives back how many seconds it lasts, or 0 if the recordings are missing
 rise(y=0){
  const world=this.base.getWorldQuaternion(new Qn),hip=this.base.getWorldPosition(new V);let best=null
  for(const k of RISES){const c=this.clip('up_'+k),r=c?.tracks.find(t=>t.name==='Bip01.quaternion');if(!r)continue
   q.fromArray(r.values).invert().premultiply(world);const s=Math.hypot(q.y,q.w)+Math.random()*.05;if(!best||s>best.s)best={s,k:'up_'+k,c,a:2*Math.atan2(q.y,q.w)}}
  if(!best)return 0
  const p=new V().fromArray(best.c.tracks.find(t=>t.name==='Bip01.position').values).applyAxisAngle(UP,best.a)
  this.relocate(()=>{this.root.position.set(hip.x-p.x,y,hip.z-p.z);this.root.rotation.set(0,best.a,0)});this.endRagdoll(best.k,'stand',true);this.blend.d=.9;return best.c.duration
 }
 blendTo(clipName,mode,d=.7){this.endRagdoll(clipName,mode);this.blend.d=d}
 endRagdoll(clipName,mode,once=false){ // blend from the floor back into an animation
  const from=[];this.rig.traverse(o=>{if(o.isBone||o===this.base)from.push([o,o.quaternion.clone(),o.position.clone()])})
  this.blend={from,t:0,d:.95};this.rag=null;this.mode=mode;this.gestureEnd=0;this.hasSaved=false;this.play(clipName,0,once)
 }
 update(dt,cam){
  this.time+=dt
  if(this.rag)return
  for(const [o,s] of this.saved)if(this.hasSaved)o.quaternion.copy(s)
  this.mixer.update(dt)
  for(const [o,s] of this.saved)s.copy(o.quaternion)
  this.hasSaved=true
  if(this.gestureEnd&&this.time>this.gestureEnd-.35){this.gestureEnd=0;const m=this.mode;this.play(m==='sit'?'sit_table_idle_neutral_01':m==='chair'?'sit_chair_idle_neutral_01':'idle_neutral_01')}
  if(this.mode==='sit'&&!this.gestureEnd&&this.time>this.gestureAt){
   this.gestureAt=this.time+12+((this.seed*13.7+this.time)%16)
   if(!this.typeGoal&&!this.sleepGoal)this.gesture(['sit_table_idle_look_around','sit_table_idle_scratch_head','sit_table_idle_yawn','sit_table_gestic_thoughtful'][Math.floor(this.time+this.seed)%4])
  }
  if(this.blend){
   const B=this.blend;B.t+=dt;let u=Math.min(1,B.t/B.d);u=u*u*(3-2*u)
   if(u<1)for(const [o,qq,p] of B.from){o.quaternion.slerpQuaternions(qq,o.quaternion.clone(),u);if(o===this.base)o.position.lerpVectors(p,o.position.clone(),u)}
   else this.blend=null
  }
  this.root.updateMatrixWorld(true)
  // spring that takes a hit
  this.flinchV.addScaledVector(this.flinch,-95*dt).multiplyScalar(Math.exp(-6.5*dt));this.flinch.addScaledVector(this.flinchV,dt)
  const k=this.flinch.length()
  if(k>.002){
   a.copy(this.flinch).normalize();const axis=new V(a.z,0,-a.x)
   for(const [n,w] of [['Spine',.45],['Spine2',.5],['Head',.75]])worldTurn(this.bone(n),q.setFromAxisAngle(axis,Math.min(1.1,k)*w))
  }
  this.type+=(this.typeGoal-this.type)*Math.min(1,dt*4)
  this.tt+=dt*this.speed;this.sleep+=(this.sleepGoal-this.sleep)*Math.min(1,dt*(this.sleepGoal?1.1:7))
  const bend=this.sleep+(this.mode==='sit'?this.slouch*(1-this.sleep):0)
  if(bend>.01){ // tired, or face down on the desk
   const right=new V(1,0,0).applyQuaternion(this.root.getWorldQuaternion(q3)).normalize(),z=this.sleep,k=this.slouch*(1-z),br=.018*Math.sin(this.time*1.5)*z
   for(const [n,w,l] of [['Spine',.4,.06],['Spine2',.42,.16],['Neck',.2,.14],['Head',.3,.1]])worldTurn(this.bone(n),q.setFromAxisAngle(right,w*z+l*k+br))
  }
  // a fright: how far through it are we, and what are the arms doing?
  let up=0,ears=0,jolt=0,hop=0;const Fr=this.fright
  if(Fr){Fr.t+=dt;const t=Fr.t,sm=T.MathUtils.smoothstep,p=Fr.p;if(t>(Fr.ears?3:1.5)){this.fright=null}else if(t>0){up=sm(t,0,.07)*(1-sm(t,Fr.ears?.42:.6,Fr.ears?.62:1.35))*Math.min(1,p*1.15);ears=Fr.ears?sm(t,.42,.66)*(1-sm(t,2.2,2.9)):0;jolt=sm(t,0,.06)*(1-sm(t,.3,1.1))*p;hop=p*(t<.34?.2*Math.sin(t/.34*Math.PI):t<.54?.035*Math.sin((t-.34)/.2*Math.PI):0)}}
  const volts=this.shock||0;if(volts){jolt=Math.max(jolt,.75*volts);up=Math.max(up,.8*volts);hop+=.02*volts*Math.abs(Math.sin(this.time*47))} // electrocuted: rigid, arms up, shaking
  this.rig.position.y=hop;this.lean=(this.lean||0)+((this.mode==='sit'&&this.keyboard&&!this.fright?.07+.075*this.sleep:0)-(this.lean||0))*Math.min(1,dt*5);this.rig.position.z=this.lean;this.wide=jolt
  if(jolt>.01||ears>.01){this.root.updateMatrixWorld(true);const right=new V(1,0,0).applyQuaternion(this.root.getWorldQuaternion(q3)).normalize(),sh=Math.sin(this.time*41)*.022*(jolt+ears*.6)+Math.sin(this.time*67)*.07*volts;for(const [n,w,c] of [['Spine',-.2,.13],['Spine2',-.24,.15],['Neck',-.1,.16],['Head',.02,.12]])worldTurn(this.bone(n),q.setFromAxisAngle(right,w*jolt+c*ears+sh))}
  const arms=Math.max(up,ears)
  this.tap+=(this.tapGoal-this.tap)*Math.min(1,dt*5)
  // Eyes on the boss, or on the monitor. This turns the chest, so it has to happen before the hands are placed.
  this.lookWeight+=(this.lookGoal*(1-this.sleepGoal)-this.lookWeight)*Math.min(1,dt*4.5)
  if(this.lookWeight>.02){
   const head=this.bone('Head');head.getWorldPosition(a);b.copy(this.look).sub(a)
   const fwd=new V(0,0,1).applyQuaternion(head.getWorldQuaternion(q).multiply(this.headRest)),pitch0=Math.asin(T.MathUtils.clamp(fwd.y,-1,1));let yaw=Math.atan2(b.x,b.z)-Math.atan2(fwd.x,fwd.z)
   yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));const back=Math.abs(yaw)>2.5;yaw=T.MathUtils.clamp(yaw,-1.45,1.45)*(back?.6:1);const pitch=T.MathUtils.clamp(Math.atan2(b.y,Math.hypot(b.x,b.z))-pitch0,-.6,.6)
   worldTurn(this.bone('Spine2'),q.setFromAxisAngle(UP,yaw*.3*this.lookWeight));worldTurn(this.bone('Neck'),q.setFromAxisAngle(UP,yaw*.25*this.lookWeight))
   // A short head shake, then a chin-down stare.
   worldTurn(head,q.setFromAxisAngle(UP,(yaw*.45+(this.glare?this.shake*this.glare:0))*this.lookWeight))
   worldTurn(head,q.setFromAxisAngle(ax.set(-Math.cos(Math.atan2(fwd.x,fwd.z)+yaw),0,Math.sin(Math.atan2(fwd.x,fwd.z)+yaw)),(pitch*.85-.15*(this.glare||0))*this.lookWeight))
  }
  const typing=this.throwWeight||this.type*(this.gestureEnd?0:1)*(1-arms)
  if(typing>.02&&this.keyboard){
   this.keyboard.updateWorldMatrix(true,false)
   for(const [i,s] of [['L',1],['R',-1]]){
    // The left hand sits on the keys. The right hand wanders to the mouse.
    const live=this.tap*(1-this.sleep),mouse=s<0&&this.mouseOK?T.MathUtils.smoothstep(Math.sin(this.tt*.37+this.seed),.55,.8)*live:0
    const zz=this.sleep;e.set(-s*(.085+(1-live)*.035-zz*.01+.012*Math.sin(this.tt*2.1+s)*live+mouse*.215),.062-(1-live)*.012+(s>0?.022*zz:0)+.004*Math.sin(this.tt*13+s*2)*live,.085+(1-live)*.075-zz*.03+mouse*.02)
    if(this.throwWeight)e.set(-s*.16,.04+Math.max(0,this.throwTime-.29)*1.3,.02-Math.max(0,this.throwTime-.29)*1.1)
    const goal=this.keyboard.localToWorld(e.clone()),pole=this.keyboard.localToWorld(new V(-s*2.2,-1.6,2)).sub(this.keyboard.getWorldPosition(new V)).normalize()
    const hand=this.bone(i+' Hand');reach(this.bone(i+' UpperArm'),this.bone(i+' Forearm'),hand,goal,pole,typing)
    // point the fingers at the monitor, palm down
    const f=this.bone(i+' Finger2');f.getWorldPosition(a).sub(hand.getWorldPosition(b)).normalize()
    const want=this.keyboard.localToWorld(new V(s*(.05+(1-live)*.35+zz*1.5),-.2+(1-live)*.08,-1)).sub(this.keyboard.localToWorld(new V)).normalize()
    worldTurn(hand,q.setFromUnitVectors(a,want).slerp(q2.identity(),1-typing*.9))
    const other=this.bone(i+' Finger1').getWorldPosition(a).sub(this.bone(i+' Finger4').getWorldPosition(b)).normalize()
    const side=this.keyboard.localToWorld(new V(s,0,0)).sub(this.keyboard.localToWorld(new V)).normalize().multiplyScalar(-1).negate()
    side.addScaledVector(want,-side.dot(want)).normalize();other.addScaledVector(want,-other.dot(want)).normalize()
    let ang=Math.atan2(ax.crossVectors(other,side).dot(want),other.dot(side));worldTurn(hand,q.setFromAxisAngle(want,ang*typing))
    if(mouse<.5)for(let n=1;n<5;n++){const o=this.bone(i+' Finger'+n);if(o)o.quaternion.multiply(q.setFromAxisAngle(ax.set(0,0,1),.1+.22*Math.max(0,Math.sin(this.tt*(9+n*1.7)+n*2.4+s))*typing*live))}
   }
  }
  if(arms>.01){ // hands thrown up beside the head, or clamped over the ears
   this.root.updateMatrixWorld(true);this.root.getWorldQuaternion(q3);const R=new V(1,0,0).applyQuaternion(q3),F=new V(0,0,1).applyQuaternion(q3),U=new V(0,1,0),H=this.bone('Head').getWorldPosition(new V),w=ears/(up+ears||1)
   for(const [i,s] of [['L',1],['R',-1]]){
    const g=H.clone().addScaledVector(R,s*T.MathUtils.lerp(.36,.115,w)).addScaledVector(U,T.MathUtils.lerp(.27,.02,w)+Math.sin(this.time*33+s)*.012*jolt+Math.sin(this.time*59+s*2)*.045*volts).addScaledVector(F,T.MathUtils.lerp(.2,.05,w)),hand=this.bone(i+' Hand')
    reach(this.bone(i+' UpperArm'),this.bone(i+' Forearm'),hand,g,R.clone().multiplyScalar(s*.9).addScaledVector(U,-.7).addScaledVector(F,.15),arms)
    const fing=U.clone().multiplyScalar(T.MathUtils.lerp(1,.75,w)).addScaledVector(R,s*T.MathUtils.lerp(.22,-.25,w)).addScaledVector(F,T.MathUtils.lerp(.1,-.45,w)).normalize(),ac=w>.5?F.clone():R.clone().multiplyScalar(-s)
    aimHand(hand,this.bone(i+' Finger1'),this.bone(i+' Finger2'),this.bone(i+' Finger4'),fing,ac,arms)}
  }
  if(this.jaw){const talk=Math.max(this.wide*1.15,this.time<this.talkUntil?.5+.5*Math.sin(this.time*19)*Math.sin(this.time*7.3+1):0);this.open=(this.open||0)+(talk-(this.open||0))*Math.min(1,dt*22);this.jaw.quaternion.copy(this.jawRest).multiply(q.setFromAxisAngle(ax.set(0,0,1),JAW*this.open))}
  if(this.time>this.blinkAt){this.blinkAt=this.time+2+((this.time*7.7+this.seed)%4);this.blinkT=this.time}
  const bl=this.sleep>.5?1:this.blinkT?Math.max(0,1-Math.abs(this.time-this.blinkT-.07)/.07):0
  this.lids.forEach((o,i)=>{o.position.copy(this.lidRest[i]);if(this.wide>.1)o.position.addScaledVector(LID,-.32*this.wide);else if(bl)o.position.addScaledVector(LID,bl)})
  clearFloor(this,this.root.getWorldPosition(a).y,!!this.blend||!!this.act)
 }
}
export let JAW=.13;export const LID=new V(-.9,0,0)
export const tune=o=>{if('jaw' in o)JAW=o.jaw;if(o.lid)LID.set(...o.lid)}
