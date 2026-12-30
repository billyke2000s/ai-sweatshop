// Everything loose in the office. Rapier does the sums, this file decides what
// a thing is, how it breaks, and how it gets put back.
import {makePuddle} from './things.js'
import * as T from 'three'
import R from '@dimforge/rapier3d-compat'
import {M,canvas,texture} from './kit.js'
const V=T.Vector3,Q=T.Quaternion
const FIXED=1,HEAVY=2,LIGHT=4,PERSON=8,FALLEN=16,PLAYER=32,SHARD=64,grp=(a,b)=>((a<<16)|b)>>>0
const G_TIP=grp(HEAVY,FIXED|HEAVY|LIGHT|SHARD),G_STATIC=grp(FIXED,0xffff),G_CAR=grp(HEAVY,FIXED|HEAVY|LIGHT|SHARD),G_HEAVY=grp(HEAVY,FIXED|HEAVY|LIGHT|PLAYER|SHARD),G_LIGHT=grp(LIGHT,FIXED|HEAVY|LIGHT|PERSON|FALLEN|PLAYER),G_HELD=grp(LIGHT,FIXED|HEAVY|LIGHT|PERSON),G_PERSON=grp(PERSON,LIGHT|PLAYER),G_FALLEN=grp(FALLEN,LIGHT),G_PLAYER=grp(PLAYER,FIXED|HEAVY|LIGHT|PERSON),G_SHARD=grp(SHARD,FIXED|HEAVY)
const EYE=1.62,HALF=.55,RAD=.25
export const loadPhysics=()=>R.init()
// how easily each kind of thing breaks: speed of the knock in metres a second
const BREAK={mug:3.1,pot:2.6,glass:2.6,crt:3.6,pc:4.6,plant:3.3,pane:2.2}
const m1=new T.Matrix4,m2=new T.Matrix4,v1=new V,v2=new V,v3=new V,q1=new Q,q2=new Q,ONE=new V(1,1,1),ZERO=new T.Matrix4().makeScale(0,0,0)
const xyz=v=>({x:v.x,y:v.y,z:v.z}),quat=q=>({x:q.x,y:q.y,z:q.z,w:q.w})

// A material used for both single things and batches makes three.js work out its recipe again at every switch, hundreds of times a frame.
// So batches have their own copy of each. The colours are shared, so changing one changes both.
const copies=new Map,MANY_DEPTH=new T.MeshDepthMaterial,many=k=>{if(/^o_|^glow/.test(k))return M[k];let c=copies.get(M[k]);if(!c){copies.set(M[k],c=M[k].clone());for(const n in M[k])if(M[k][n]?.isColor)c[n]=M[k][n]}return c}
export class Physics{
 constructor(building,scene,hooks){
  this.hooks=hooks;this.scene=scene;this.root=building.group;const W=this.world=new R.World({x:0,y:-9.81,z:0})
  this.props=[];this.byBody=new Map;this.byCol=new Map;this.people=new Map;this.tipping=new Set;this.held=null;this.bill=0;this.tweens=new Set;this.batches=[];this.time=0
  const fix=(x0,x1,y0,y1,z0,z1)=>W.createCollider(R.ColliderDesc.cuboid(Math.max(.01,(x1-x0)/2),Math.max(.01,(y1-y0)/2),Math.max(.01,(z1-z0)/2)).setTranslation((x0+x1)/2,(y0+y1)/2,(z0+z1)/2).setFriction(.8).setCollisionGroups(G_STATIC))
  const west=building.outside?-18.2:-40;fix(west,building.end+20,-1,0,-60,60);fix(west,building.end+20,3,4,-60,60)
  if(building.outside)fix(-62,-18.2,14,15,-60,60) // nothing leaves the sky
  for(const s of building.solid)if(!s[6]){const k=fix(s[0],s[1],0,s[4],s[2],s[3]);if(s[5])(this.clear??=new Set).add(k.handle)}
  for(const e of building.extra)fix(...e)
  this.cars=new Map;for(const c of building.outside?.cars||[]){ // a bonnet and a roof you can stand on. It stays put until somebody drives it
   const b=W.createRigidBody(R.RigidBodyDesc.fixed()),low=.5+c.hi*.18,cols=[[c.W,.05,low,c.L],[c.W*.84,.4,c.h-.02,c.L*.52]].map(([w,y0,y1,l])=>W.createCollider(R.ColliderDesc.cuboid(w,(y1-y0)/2,l).setTranslation(0,(y0+y1)/2,0).setFriction(.8).setMass(600).setRestitution(.22).setCollisionGroups(G_STATIC),b));const o={b,cols,c};this.cars.set(c,o);this.putCar(c)}this.sliding=new Map
  this.leaves=building.doors.flatMap(d=>d.leaves.map(([g])=>{const b=W.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());W.createCollider(R.ColliderDesc.cuboid(d.w/4,1.2,d.swing?.035:.02).setCollisionGroups(G_STATIC),b);return {g,b,d}}))
  for(const [room,list] of building.loose)this.fill(room,list)
  this.moveDoors(true)
  const pb=this.pb=W.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0,1,0));this.pc=W.createCollider(R.ColliderDesc.capsule(HALF,RAD).setCollisionGroups(G_PLAYER),pb)
  const k=this.ctl=W.createCharacterController(.02);k.setApplyImpulsesToDynamicBodies(true);k.setCharacterMass(26);k.enableAutostep(.34,.12,true);k.enableSnapToGround(.2);k.setSlideEnabled(true);k.setMaxSlopeClimbAngle(.9)
  this.vy=0;this.ground=true
  this.makeBits();this.settle()
 }
 settle(){ // let everything come to rest before anybody arrives, and call that home
  const W=this.world;W.timestep=1/60;for(let i=0;i<100;i++)W.step()
  for(const p of this.props){const t=p.body.translation(),r=p.body.rotation();if(Math.hypot(t.x-p.home.p.x,t.y-p.home.p.y,t.z-p.home.p.z)>.12)(this.untidy??=[]).push(p.n);p.home.p.set(t.x,t.y,t.z);p.home.q.set(r.x,r.y,r.z,r.w);this.show(p)}
 }
 // ---- building the loose things of one room
 fill(room,list){
  const home=room.g;home.updateWorldMatrix(true,false);const inv=home.matrixWorld.clone().invert(),sets=new Map
  // Loose things are drawn apart from the room they came from, so they can be carried anywhere and still be seen.
  const g=room.things=new T.Group;home.matrixWorld.decompose(g.position,g.quaternion,g.scale);this.root.add(g);g.updateMatrixWorld(true)
  for(const p of list){
   m1.multiplyMatrices(g.matrixWorld,p.local);const pos=new V,rot=new Q;m1.decompose(pos,rot,v1)
   Object.assign(p,{room,inv,home:{p:pos.clone(),q:rot.clone()},heavy:p.kg>=14,insts:[],vx:0,vy:0,vz:0,quiet:0})
   const d=(p.stuck!==undefined?R.RigidBodyDesc.fixed():R.RigidBodyDesc.dynamic()).setTranslation(pos.x,pos.y,pos.z).setRotation(quat(rot)).setLinearDamping(p.flutter?2.4:.06).setAngularDamping(p.flutter?1.5:.35).setSleeping(false)
   const b=p.body=this.world.createRigidBody(d);b.setAdditionalSolverIterations?.(p.heavy?2:0)
   const shapes=p.cols?p.cols.map(([x,y,z,w,h,e])=>[x-p.c.x,y-p.c.y,z-p.c.z,w,h,e]):[[0,0,0,p.size.x,p.size.y,p.size.z]],vol=shapes.reduce((a,s)=>a+s[3]*s[4]*s[5],0)
   p.colliders=shapes.map(s=>{const k=.0025,c=p.ball?R.ColliderDesc.ball(p.size.x/2):p.round?R.ColliderDesc.cylinder(Math.max(.004,s[4]/2-k),Math.max(.004,Math.min(s[3],s[5])/2-k)):R.ColliderDesc.cuboid(Math.max(.003,s[3]/2-k),Math.max(.003,s[4]/2-k),Math.max(.003,s[5]/2-k))
    const col=this.world.createCollider(c.setTranslation(s[0],s[1],s[2]).setMass(p.kg*s[3]*s[4]*s[5]/vol).setFriction(p.ball?.5:p.slip??.65).setRestitution(p.ball?.72:.1).setCollisionGroups(p.heavy?G_HEAVY:G_LIGHT),b);this.byCol.set(col.handle,p);return col})
   this.byBody.set(b.handle,p);this.props.push(p)
   if(p.attach?.length){p.obj=new T.Group;g.add(p.obj);for(const a of p.attach){a.position.sub(p.c);p.obj.add(a)}}
   for(const {mat,key,geo} of p.parts){const k=mat+key;if(!sets.has(k))sets.set(k,{mat,geo,list:[]});else geo.dispose();sets.get(k).list.push(p)}
  }
  for(const {mat,geo,list:l} of sets.values()){
   const light=mat==='glow'||mat==='glass'||mat==='o_glass',n=new T.InstancedMesh(geo,many(mat),l.length);n.castShadow=!light;n.receiveShadow=!light;n.customDepthMaterial=MANY_DEPTH;if(mat==='glass')n.renderOrder=3;n.instanceMatrix.setUsage(T.DynamicDrawUsage);g.add(n);this.batches.push(n);l.forEach((p,i)=>p.insts.push([n,i]))
  }
  for(const p of list)this.show(p)
 }
 show(p){ // copy the body's position to the picture
  const t=p.body.translation(),r=p.body.rotation();m1.compose(v1.set(t.x,t.y,t.z),q1.set(r.x,r.y,r.z,r.w),ONE);m2.multiplyMatrices(p.inv,m1)
  if(p.obj){m2.decompose(p.obj.position,p.obj.quaternion,v2);p.obj.visible=!p.gone}
  for(const [n,i] of p.insts){n.setMatrixAt(i,p.gone?ZERO:m2);n.instanceMatrix.needsUpdate=true;n.boundingSphere=null}
 }
 // ---- a frame
 step(dt){
  const n=dt>1/45?2:1,h=Math.max(1/240,dt/n);this.world.timestep=h;this.time+=dt
  this.moveDoors();this.movePeople();this.flatten()
  for(let i=0;i<n;i++){if(this.held)this.carry(h);this.world.step();this.impacts(h)}
  for(const p of this.tipping)if(this.held?.prop!==p){const w=this.where(p),t=this.pb.translation();if(Math.hypot(w.x-t.x,w.z-t.z)>p.size.length()/2+.35||(p.body.isSleeping()&&!this.touching(p))){p.colliders.forEach(c=>c.setCollisionGroups(G_HEAVY));this.tipping.delete(p)}}
  this.runTweens(dt);this.stepBits(dt)
 }
 flatten(){ // Heavy furniture passes through staff as far as Rapier knows, or their own desks would shove them about. So look for flying furniture here.
  const shape=this.bodyShape??=new R.Capsule(.5,.26),none={x:0,y:0,z:0,w:1}
  for(const p of this.props){
   if(!p.heavy||p.gone||p.tween||p.sitting||p===this.held?.prop||!p.warm||p.body.isSleeping())continue
   const s=Math.hypot(p.vx,p.vy,p.vz);if(s<2.4)continue
   for(const [P,f] of this.people){
    if(P.rag||p.desk&&p.desk===P.desk&&!p.thrown)continue
    const t=f.b.translation(),at={x:t.x-p.vx*.04,y:t.y-.2-p.vy*.04,z:t.z-p.vz*.04} // a moment ahead, so it lands before the chair stops it
    if(p.colliders.some(c=>c.intersectsShape(shape,at,none))){p.speed=s;this.hooks.struck(P,p,s,new V(p.vx,p.vy,p.vz))}
   }
  }
 }
 covering(x,z,r=.3){ // thrown furniture lying on this spot
  return this.props.filter(p=>p.heavy&&p.thrown&&!p.tween&&this.moved(p)>.3).filter(p=>this.lying([p]).some(b=>x>b[0]-r&&x<b[1]+r&&z>b[2]-r&&z<b[3]+r))
 }
 impacts(h){
  const hits=[]
  this.world.forEachActiveRigidBody(b=>{
   const s=this.shardOf.get(b.handle);if(s){this.showShard(s);return}
   const p=this.byBody.get(b.handle);if(!p||p.tween)return
   const H=p===this.held?.prop?this.held:null,v=b.linvel(),dx=v.x-p.vx,dy=v.y-p.vy+9.81*h*(H?0:1),dz=v.z-p.vz;let k=Math.hypot(dx,dy,dz);p.speed=Math.hypot(p.vx,p.vy,p.vz)
   if(H){k=Math.min(k,H.real||0);p.speed=Math.min(p.speed,H.real||0);H.real=Math.hypot(v.x,v.y,v.z)} // your hand pulls hard, so go by how fast it was really moving. Leaning it on a wall is not a knock
   if(!H&&p.warm&&v.x*v.x+v.z*v.z>12){
    const at=b.translation()
    for(const [P,f] of this.people){
     if(P.rag||f.fresh)continue
     const t=f.b.translation()
     if(Math.hypot(at.x-t.x,at.z-t.z)<1.15&&Math.abs(at.y-t.y-.22)<.73)this.hooks.flyBy(P,p,at)
    }
   }
   if(k>.8&&p.warm)hits.push([p,k,p.vx,p.vy,p.vz]);p.vx=v.x;p.vy=v.y;p.vz=v.z;p.warm=true;p.quiet=this.time;this.show(p)
   if(b.translation().y<-3)this.tidy(p,true)
  })
  for(const [p,k,x,y,z] of hits)this.impact(p,k,x,y,z)
 }
 // Nothing breaks in your hand. It breaks when it is thrown, dropped, or hit by something.
 impact(p,k,x,y,z){
  if(p.gone)return
  if(this.time-(p.noise||0)>.09){p.noise=this.time;this.hooks.sound(p,k,x,y,z)}
  if(k>1.5&&(p.speed>1.6)){
   const F=p===this.held?.prop?2:1 // brushing past something with your hands full is not enough to break it
   const seen=new Set;for(const c of p.colliders)this.world.contactPairsWith(c,o=>{
    const who=this.colPerson?.get(o.handle);if(who&&!seen.has(who)){seen.add(who);this.hooks.struck(who,p,k,v3.set(x,y,z));return}
    const q=this.byCol.get(o.handle);if(!q||q===p||seen.has(q))return;seen.add(q);const e=Math.min(k,8)*p.kg
    if(q.stuck!==undefined&&!q.loose){if(q.smash==='pane'){if(k>2.2*F&&e>.9)this.smash(q,v3.set(x,y,z))}else{if(q.smash&&k>BREAK[q.smash]*F&&e>1.4)this.smash(q,v3.set(x,y,z));if(e>q.stuck)this.free(q,v3.set(x,y,z).multiplyScalar(.35))}}
    else if(q.smash&&k>BREAK[q.smash]*F&&e>1.4&&!(this.time<q.safe))this.smash(q,v3.set(x,y,z))})
  }
  if(p.smash&&k>BREAK[p.smash]&&!(this.time<p.safe)&&p!==this.held?.prop)this.smash(p,v3.set(x,y,z))
 }
 free(p,vel){if(p.stuck===undefined||p.loose)return;p.loose=true;p.body.setBodyType(R.RigidBodyType.Dynamic,true);if(vel)p.body.setLinvel(xyz(vel),true);this.hooks.loosened?.(p)}
 fix(p){if(p.stuck===undefined||!p.loose)return;p.loose=false;p.body.setBodyType(R.RigidBodyType.Fixed,false)}
 seat(p,on){ // somebody sits down on it, or gets up
  if(!!p.sitting===on||p.tween)return;if(on&&this.moved(p)>.04)this.tidy(p,true);p.sitting=on;p.body.setBodyType(on?R.RigidBodyType.Fixed:R.RigidBodyType.Dynamic,!on);if(!on)p.warm=false
 }
 put(p,m){m.decompose(v1,q1,v2);p.body.setTranslation(xyz(v1),false);p.body.setRotation(quat(q1),false);this.show(p)}
 push(p,imp,at){if(p.gone||p.tween||p.sitting)return;if(p.stuck!==undefined&&!p.loose){if(p.smash==='pane'){if(imp.length()>4)this.smash(p,v3.copy(imp).normalize().multiplyScalar(3));return}if(imp.length()<p.stuck)return;this.free(p)}p.warm=true;p.body.applyImpulseAtPoint(xyz(imp),xyz(at),true);p.quiet=this.time}
 smash(p,vel){
  if(p.broken)return;p.broken=true;p.brokeAt=this.time;const at=this.where(p).clone(),keep=p.smash==='crt'||p.smash==='pc'
  if(!keep){p.gone=true;if(this.held?.prop===p)this.held=null;p.body.setEnabled(false);this.show(p)}
  this.bill+=p.price||4;this.hooks.smashed(p,at,vel)
 }
 where(p){const t=p.body.translation();return v2.set(t.x,t.y,t.z)}
 moved(p){if(p.gone||p.broken)return 9;if(p.stuck!==undefined&&!p.loose)return 0;const t=p.body.translation(),r=p.body.rotation(),h=p.home;return Math.hypot(t.x-h.p.x,t.y-h.p.y,t.z-h.p.z)+h.q.angleTo(q1.set(r.x,r.y,r.z,r.w))*.35}
 // ---- hitting and holding
 ray(o,d,max,people=false,skip=this.held?.prop){
  const r=new R.Ray(xyz(o),xyz(d)),h=this.world.castRay(r,max,true,undefined,grp(PLAYER,FIXED|HEAVY|LIGHT|(people?PERSON:0)),this.pc,skip?.body);if(!h)return null
  const t=h.timeOfImpact;return {t,at:new V(o.x+d.x*t,o.y+d.y*t,o.z+d.z*t),prop:this.byCol.get(h.collider.handle),person:this.colPerson?.get(h.collider.handle)}
 }
 sweep(o,d,right,w){ // a swing: everything in the arc gets a shove
  const c=v1.copy(o).addScaledVector(d,w.reach*.6),seen=new Set,out=[]
  this.world.intersectionsWithShape(xyz(c),{x:0,y:0,z:0,w:1},new R.Ball(w.wide),k=>{const p=this.byCol.get(k.handle);if(p&&!seen.has(p)&&p!==this.held?.prop){seen.add(p);const t=k.translation();out.push([p,Math.hypot(t.x-c.x,t.y-c.y,t.z-c.z)])}return true},undefined,grp(PLAYER,HEAVY|LIGHT))
  const mid=c.clone();out.sort((a,b)=>a[1]-b[1]);const list=out.slice(0,w.many)
  for(const [p] of list){
   const at=this.where(p).clone(),dv=w.power/(1+p.kg/w.soft),dir=new V().copy(d).setY(d.y*.4).normalize().addScaledVector(right,w.side*(.6+Math.random()*.6)).normalize();dir.y+=w.lift
   if(p.heavy)at.lerp(mid,.75);else at.add(new V((Math.random()-.5)*p.size.x*.5,p.size.y*.2,(Math.random()-.5)*p.size.z*.5))
   const imp=dir.multiplyScalar(dv*p.kg);this.push(p,imp,at)
   if(p.smash&&!p.gone&&w.smash*Math.min(1,.55+Math.random())>BREAK[p.smash])this.smash(p,imp.clone().normalize().multiplyScalar(2.5))
  }
  return list.map(x=>x[0])
 }
 grab(o,d){
  const h=this.ray(o,d,2.7);let p=h?.prop;if(!p||p.gone||p.smash==='pane')return null
  if(p.stuck!==undefined&&!p.loose){if(p.stuck>30)return null;this.free(p)}
  if(p.tween)return null;if(p.sitting){this.hooks.pulled(p);this.seat(p,false)}
  p.body.wakeUp();this.held={prop:p,local:h.at.clone().sub(this.where(p)).applyQuaternion(q1.copy(p.body.rotation()).invert()),far:T.MathUtils.clamp(h.t,.75+p.size.length()*.3,1.75),goal:new V,dir:d.clone(),from:d.clone().setY(0).normalize(),at:h.at.clone()}
  // tall furniture against a wall can only come one way: towards you
  if(p.heavy&&p.size.y>1.05){const w=this.where(p).clone(),f=v1.set(d.x,0,d.z).normalize(),r=this.world.castRay(new R.Ray(xyz(w),xyz(f)),1.1,true,undefined,grp(PLAYER,FIXED),undefined,p.body);this.held.pull=!!r;if(r){p.colliders.forEach(c=>c.setCollisionGroups(G_TIP));this.tipping.add(p)}}
  if(!p.heavy){p.colliders.forEach(c=>c.setCollisionGroups(G_HELD));p.body.enableCcd(true)}return p
 }
 aim(o,d,right){const h=this.held;if(!h)return;h.goal.copy(o).addScaledVector(d,h.pull?.35:h.prop.heavy?Math.max(1.2,h.far):h.far).addScaledVector(right,h.prop.heavy?0:.12);if(!h.prop.heavy)h.goal.y-=.1;if(h.pull)h.goal.y=Math.max(h.goal.y,1.3);h.dir.copy(d);if(this.where(h.prop).distanceTo(h.goal)>(h.prop.heavy?h.prop.size.length()/2+1.9:2.2))this.drop()}
 carry(dt){
  const {prop:p,goal,local}=this.held,b=p.body
  if(this.held.pull){ // haul the top of it over
   const t=this.where(p),top=v3.set(0,p.size.y*.46,0).applyQuaternion(q1.copy(b.rotation())).add(t),f=v1.copy(this.held.from).multiplyScalar(-p.kg*7.5);b.applyImpulseAtPoint({x:f.x*dt,y:0,z:f.z*dt},xyz(top),true)
  }else if(p.heavy){ // too heavy to lift clean off the floor, so haul one edge of it
   const at=v3.copy(local).applyQuaternion(q1.copy(b.rotation())).add(this.where(p)),f=v1.subVectors(goal,at).multiplyScalar(p.kg*60);f.y+=p.kg*4;f.clampLength(0,p.kg*17);b.applyImpulseAtPoint({x:f.x*dt,y:f.y*dt,z:f.z*dt},xyz(at),true);const v=b.linvel();b.setLinvel({x:v.x*.97,y:v.y*.97,z:v.z*.97},true)
  }else{const t=this.where(p),v=v1.subVectors(goal,t).multiplyScalar(15).clampLength(0,Math.min(9,2.5+(this.held.age=(this.held.age||0)+dt)*13));b.setLinvel(xyz(v),true);const w=b.angvel();b.setAngvel({x:w.x*.86,y:w.y*.86,z:w.z*.86},true);p.vx=v.x;p.vy=v.y;p.vz=v.z}
  p.quiet=this.time
 }
 touching(p){let hit=false;this.world.intersectionsWithShape(this.pb.translation(),{x:0,y:0,z:0,w:1},new R.Capsule(HALF,RAD+.05),k=>{if(this.byCol.get(k.handle)===p){hit=true;return false}return true});return hit}
 drop(){const h=this.held;if(!h)return;this.held=null;if(!h.prop.heavy)h.prop.colliders.forEach(c=>c.setCollisionGroups(G_LIGHT));return h.prop}
 toss(){
  const h=this.held;if(!h)return;const p=this.drop(),d=h.dir
  // still facing the wall it came from: pull it over. Turned round to face somebody: throw it at them.
  if(h.pull&&d.x*h.from.x+d.z*h.from.z>.2){const f=v1.copy(d).setY(0).normalize().multiplyScalar(-1),H=p.size.y,w=Math.min(2.6,3.4/Math.sqrt(H));p.body.setAngvel({x:f.z*w,y:0,z:-f.x*w},true);p.body.setLinvel({x:f.x*w*H*.5,y:.35,z:f.z*w*H*.5},true)}
  else if(p.heavy){const at=v3.copy(h.local).applyQuaternion(q1.copy(p.body.rotation())).add(this.where(p)).clone(),s=Math.min(7,300/p.kg)*.8;p.body.applyImpulseAtPoint({x:d.x*p.kg*s*.75,y:p.kg*s*.8,z:d.z*p.kg*s*.75},xyz(at),true)}
  else{const s=p.kg<1.5?12.5:Math.max(5,12.5*Math.sqrt(1.5/p.kg));p.body.setLinvel({x:d.x*s,y:d.y*s+1.2,z:d.z*s},true);p.body.setAngvel({x:(Math.random()-.5)*14,y:(Math.random()-.5)*10,z:(Math.random()-.5)*14},true);p.vx=d.x*s;p.vy=d.y*s+1.2;p.vz=d.z*s}
  p.thrown=this.time;return p
 }
 // ---- the player
 hole(x,z,dx,dz){let best=null,bd=1.15;for(const p of this.props)if(p.smash==='pane'&&p.gone){const h=p.home.p,ax=h.x-x,az=h.z-z,d=Math.abs(az);if(Math.abs(ax)<.62&&d<bd&&d>.12&&Math.sign(az)*dz>.45){best=p;bd=d}}return best?best.home.p:null}
 floorAt(x,z){const h=this.world.castRay(new R.Ray({x,y:1.9,z},{x:0,y:-1,z:0}),2.5,true,undefined,grp(PLAYER,FIXED|HEAVY),this.pc);return h?Math.max(0,1.9-(h.timeOfImpact??h.toi)):0}
 place(x,z,y=0){this.pb.setTranslation({x,y:y+HALF+RAD+.03,z},true);this.vy=0;this.eye=undefined}
 walk(dx,dz,dt,jump){
  if(jump&&this.ground){this.vy=4.5;this.ground=false}
  this.vy=Math.max(-12,this.vy-12.5*dt);const t=this.pb.translation()
  this.ctl.computeColliderMovement(this.pc,{x:dx,y:this.vy*dt,z:dz},undefined,G_PLAYER,c=>c.handle!==this.pc.handle&&!(this.held&&this.byCol.get(c.handle)===this.held.prop))
  const m=this.ctl.computedMovement(),was=this.ground;this.ground=this.ctl.computedGrounded();if(this.ground&&this.vy<0){if(!was&&this.vy<-3.5)this.hooks.landed(-this.vy);this.vy=0}else if(this.vy>0&&m.y<this.vy*dt*.5)this.vy=0
  const p={x:t.x+m.x,y:Math.max(HALF+RAD-(t.x<-18?.3:0),t.y+m.y),z:t.z+m.z};this.pb.setNextKinematicTranslation(p);this.pb.setTranslation(p,true)
  const e=p.y-HALF-RAD+EYE;this.eye=this.eye===undefined?e:this.eye+(e-this.eye)*Math.min(1,dt*(this.ground?14:40));return {x:p.x,y:this.eye,z:p.z}
 }
 // ---- doors and staff push things about
 moveDoors(now){for(const {g,b,d} of this.leaves){if(!now&&d.open===d.was)continue;g.updateWorldMatrix(true,false);g.matrixWorld.decompose(v1,q1,v2);v1.y=1.22;b.setNextKinematicTranslation(xyz(v1));b.setNextKinematicRotation(quat(q1));if(now){b.setTranslation(xyz(v1),true);b.setRotation(quat(q1),true)}}for(const {d} of this.leaves)d.was=d.open}
 addPerson(P){
  this.colPerson??=new Map;const b=this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()),c=this.world.createCollider(R.ColliderDesc.capsule(.24,.2).setCollisionGroups(G_PERSON),b);this.colPerson.set(c.handle,P);P.phys={b,c,balls:null,fresh:true};this.people.set(P,P.phys)
 }
 dropPerson(P){const f=P.phys;if(!f)return;this.colPerson.delete(f.c.handle);this.world.removeRigidBody(f.b);f.balls?.forEach(x=>this.world.removeRigidBody(x));this.people.delete(P);P.phys=null}
 movePeople(){
  for(const [P,f] of this.people){
   const down=!!P.rag;f.b.setEnabled(!down)
   if(!down){if(f.balls){f.balls.forEach(b=>this.world.removeRigidBody(b));f.balls=null;f.fresh=true}if(P.act||P===this.boss){P.bone('Spine2').getWorldPosition(v1);v1.y-=.06}else{v1.set(0,1.0,-.06);P.root.localToWorld(v1)} // seated: upright in the chair, however far they slump
    if(f.fresh){f.fresh=false;f.b.setTranslation(xyz(v1),true)}f.b.setNextKinematicTranslation(xyz(v1))}
   else{const at=[0,1,2].map(i=>P.rag.pts[i].p);if(!f.balls)f.balls=at.map(p=>{const b=this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x,p.y,p.z));this.world.createCollider(R.ColliderDesc.ball(.15).setCollisionGroups(G_FALLEN),b);return b});f.balls.forEach((b,i)=>b.setNextKinematicTranslation(xyz(at[i])))}
  }
 }
 // ---- putting things back
 tidy(p,now){
  if(this.held?.prop===p)this.drop();if(p.tween)return;const b=p.body
  if(this.tipping.delete(p))p.colliders.forEach(c=>c.setCollisionGroups(G_HEAVY));p.safe=this.time+3.5;const back=p.gone;if(p.coffee&&!p.tween){if(now)p.coffee.reset();else{p.broken=p.gone=false;p.warm=false;p.vx=p.vy=p.vz=0;this.hooks.restored?.(p);b.setEnabled(false);b.setTranslation(xyz(p.home.p),false);b.setRotation(quat(p.home.q),false);this.show(p);p.coffee.deliver(k=>this.hooks.landing?.(p,k));p.tween={fn:dt=>p.coffee.fall(dt)};this.tweens.add(p);return}}p.broken=p.gone=false;p.warm=false;p.vx=p.vy=p.vz=0;this.hooks.restored?.(p)
  if(back&&!now){b.setEnabled(false);p.tween={p:p.home.p.clone().add(v1.set(0,.45,0)),q:p.home.q.clone(),t:-.3,d:.75};this.tweens.add(p);return} // a new one is brought in
  if(now){b.setEnabled(true);b.setTranslation(xyz(p.home.p),false);b.setRotation(quat(p.home.q),false);b.setLinvel({x:0,y:0,z:0},false);b.setAngvel({x:0,y:0,z:0},false);if(p.stuck!==undefined)this.fix(p);this.show(p);return}
  const t=b.translation(),r=b.rotation();p.tween={p:new V(t.x,t.y,t.z),q:new Q(r.x,r.y,r.z,r.w),t:-Math.random()*.35,d:.75};b.setEnabled(false);this.tweens.add(p)
 }
 runTweens(dt){ // things from the same desk arrive together, or the monitor lands before the desk does
  const late=new Set;for(const p of [...this.tweens])if(p.tween.fn&&p.tween.fn(dt)){this.tweens.delete(p);p.tween=null;this.tidy(p,true)}
  for(const p of this.tweens){const w=p.tween;if(w.fn)continue;w.t+=dt;if(w.t<w.d)late.add(p.desk||p.room)}
  for(const p of this.tweens){const w=p.tween;if(w.fn)continue;let u=T.MathUtils.clamp(w.t/w.d,0,1);u=u*u*(3-2*u);if(w.done)u=1;v1.lerpVectors(w.p,p.home.p,u);v1.y+=Math.sin(u*Math.PI)*.28;q1.slerpQuaternions(w.q,p.home.q,u);p.body.setTranslation(xyz(v1),false);p.body.setRotation(quat(q1),false);this.show(p)
   if(u>=1&&!late.has(p.desk||p.room)){p.tween=null;this.tweens.delete(p);this.tidy(p,true)}}
 }
 mess(){let n=0;for(const p of this.props)if(this.moved(p)>.12)n++;return n}
 mend(p){return (this.moved(p)>.02||p.loose||p.gone||p.broken)&&!p.tween&&p!==this.held?.prop}
 // ---- cars
 clearCar(c,{x,z,a}){
  const b=this.cars.get(c).b
  return !this.world.intersectionWithShape({x,y:c.h/2+.09,z},{x:0,y:Math.sin(a/2),z:0,w:Math.cos(a/2)},
   new R.Cuboid(c.W+.06,c.h/2,c.L+.06),R.QueryFilterFlags.EXCLUDE_SENSORS,G_CAR,undefined,b,k=>k.parent()?.userData!==c)
 }
 putCar(c){const o=this.cars.get(c),a=c.c.rotation.y/2;this.fitCar(c);o.b.setTranslation({x:c.x,y:0,z:c.z},true);o.b.setRotation({x:0,y:Math.sin(a),z:0,w:Math.cos(a)},true)}
 take(c){const o=this.cars.get(c);this.sliding.delete(c);o.b.setLinearDamping(0);o.b.setAngularDamping(0);this.drop();this.putCar(c);o.b.setBodyType(R.RigidBodyType.Dynamic,true);o.b.setGravityScale(0,true);o.b.setEnabledTranslations(true,false,true,true);o.b.setEnabledRotations(false,true,false,true);o.b.enableCcd(true);o.b.setLinvel({x:0,y:0,z:0},true);o.b.setAngvel({x:0,y:0,z:0},true);for(const k of o.cols){k.setFriction(.12);k.setCollisionGroups(G_CAR)}this.pc.setEnabled(false)}
 fitCar(c){ // a bent car is a different shape. Whole again, it gets its old one back
  const o=this.cars.get(c),W=c.wreck?.on?c.wreck.boxes3():null;if(!W){if(!o.bent)return;for(const k of o.bent)this.world.removeCollider(k,false);o.cols=o.cols.filter(k=>!o.bent.includes(k));o.bent=null;o.cols[0].setEnabled(true);return}
  const low=.5+c.hi*.18,first=o.cols[0];if(!o.bent){o.bent=W.map(()=>this.world.createCollider(R.ColliderDesc.cuboid(.3,(low-.05)/2,1).setFriction(first.friction()).setMass(200).setRestitution(.1).setCollisionGroups(first.collisionGroups()),o.b));o.cols.push(...o.bent);first.setEnabled(false)}
  W.forEach(([x0,x1,z0,z1],i)=>{o.bent[i].setHalfExtents({x:Math.max(.05,(x1-x0)/2),y:(low-.05)/2,z:(z1-z0)/2});o.bent[i].setTranslationWrtParent({x:(x0+x1)/2,y:(.05+low)/2,z:(z0+z1)/2})})
 }
 // the solid things a car is up against: walls, posts and other cars, as boxes
 facing(c){const o=this.cars.get(c),out=[],seen=new Set;for(const k of o.cols)if(k.isEnabled())this.world.contactPairsWith(k,q=>{if(seen.has(q.handle))return;seen.add(q.handle);const b=q.parent();if(b?.isDynamic()&&![...this.cars.values()].some(u=>u.b.handle===b.handle)||q.isSensor())return;let h;try{h=q.halfExtents()}catch{}if(!h)return;const t=q.translation(),r=q.rotation();if(t.y+h.y<.25||t.y-h.y>1.4)return;let car=null;for(const u of this.cars.values())if(b&&u!==o&&u.b.handle===b.handle)car=u.c;out.push({half:{x:h.x,y:h.y,z:h.z},m:new T.Matrix4().compose(v1.copy(t),q1.copy(r),ONE).invert(),car})});return out}
 boxesOf(c){return this.cars.get(c).cols.filter(k=>k.isEnabled()).map(q=>{const h=q.halfExtents();return {half:{x:h.x,y:h.y,z:h.z},m:new T.Matrix4().compose(v1.copy(q.translation()),q1.copy(q.rotation()),ONE).invert()}})}
 shove(c,vx,vz,w){const o=this.cars.get(c);if(!this.sliding.has(c)){o.b.setBodyType(R.RigidBodyType.Dynamic,true);o.b.setGravityScale(0,true);o.b.setEnabledTranslations(true,false,true,true);o.b.setEnabledRotations(false,true,false,true);o.b.setLinearDamping(2.6);o.b.setAngularDamping(3.2);for(const k of o.cols){k.setFriction(.2);k.setCollisionGroups(G_CAR)}}this.sliding.set(c,0);const l=o.b.linvel();o.b.setLinvel({x:l.x+vx,y:0,z:l.z+vz},true);o.b.setAngvel({x:0,y:w,z:0},true)}
 slide(dt,moved,still){for(const [c,t] of this.sliding){const o=this.cars.get(c),p=o.b.translation(),q=o.b.rotation(),l=o.b.linvel();c.x=p.x;c.z=p.z;c.c.position.x=p.x;c.c.position.z=p.z;c.c.rotation.y=2*Math.atan2(q.y,q.w);this.sliding.set(c,t+dt);moved(c);if(t>3||t>.4&&Math.hypot(l.x,l.z)<.06&&!c.wreck?.busy){this.sliding.delete(c);o.b.setLinearDamping(0);o.b.setAngularDamping(0);o.b.setBodyType(R.RigidBodyType.Fixed,true);for(const k of o.cols){k.setFriction(.8);k.setCollisionGroups(G_STATIC)}this.putCar(c);still(c)}}}
 leave(c){const o=this.cars.get(c);o.b.setBodyType(R.RigidBodyType.Fixed,true);for(const k of o.cols){k.setFriction(.8);k.setCollisionGroups(G_STATIC)}this.putCar(c);this.pc.setEnabled(true)}
 against(c){let hit=null;const o=this.cars.get(c);for(const k of o.cols)this.world.contactPairsWith(k,q=>{for(const u of this.cars.values())if(u!==o&&u.cols.some(x=>x.handle===q.handle))hit=u.c});return hit}
 clearance(p,d,max,c){const h=this.world.castRay(new R.Ray(xyz(p),xyz(d)),max,true,undefined,grp(PLAYER,FIXED),undefined,this.cars.get(c).b,k=>!this.clear?.has(k.handle));return h?h.timeOfImpact:max}
 lying(list=this.props){ // what is on the floor and in the way, for anybody walking about
  const out=[];for(const p of list){if(p.gone||p===this.held?.prop||p.kg<.7)continue;const t=p.body.translation(),r=p.body.rotation(),e=m1.makeRotationFromQuaternion(q1.set(r.x,r.y,r.z,r.w)).elements,s=p.size,x=(Math.abs(e[0])*s.x+Math.abs(e[4])*s.y+Math.abs(e[8])*s.z)/2,y=(Math.abs(e[1])*s.x+Math.abs(e[5])*s.y+Math.abs(e[9])*s.z)/2,z=(Math.abs(e[2])*s.x+Math.abs(e[6])*s.y+Math.abs(e[10])*s.z)/2;if(t.y-y>1.5||t.y+y<.1||Math.max(x,z)<.07)continue;out.push([t.x-x,t.x+x,t.z-z,t.z+z])}return out
 }
 tidyAll(near){for(const p of this.props)if(this.moved(p)>.02||p.loose)this.tidy(p,!near(p));for(const s of this.shards)this.hideShard(s);for(const s of this.spills){s.m.visible=false}this.bill=0}
 // ---- broken bits, sparks and spills
 makeBits(){
  const g=new T.BufferGeometry;const a=[[-.5,-.4],[.55,-.3],[.05,.6]],pos=[];const tri=(p,q,r)=>pos.push(...p,...q,...r),top=a.map(([x,z])=>[x,.08,z]),bot=a.map(([x,z])=>[x,-.08,z]);tri(top[0],top[2],top[1]);tri(...bot);for(let i=0;i<3;i++){const j=(i+1)%3;tri(top[i],top[j],bot[j]);tri(top[i],bot[j],bot[i])}
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals()
  const N=170;this.shardMesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({roughness:.16,metalness:.05,side:T.DoubleSide}),N);this.shardMesh.frustumCulled=false;this.shardMesh.castShadow=true;this.scene.add(this.shardMesh);this.shards=[];this.shardOf=new Map;this.nextShard=0
  const col=new T.Color(1,1,1);for(let i=0;i<N;i++){this.shards.push({i,b:null,s:1});this.shardMesh.setMatrixAt(i,ZERO);this.shardMesh.setColorAt(i,col)}
  this.sparkMesh=new T.InstancedMesh(new T.BoxGeometry(.006,.006,.034),new T.MeshBasicMaterial({color:0xffd27a}),60);this.sparkMesh.frustumCulled=false;this.scene.add(this.sparkMesh);this.sparks=Array.from({length:60},(_,i)=>{this.sparkMesh.setMatrixAt(i,ZERO);return {p:new V,v:new V,t:9}});this.nextSpark=0
  const c=canvas(128,128),im=c.createRadialGradient(64,64,4,64,64,60);im.addColorStop(0,'rgba(255,255,255,.95)');im.addColorStop(.72,'rgba(255,255,255,.85)');im.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=im;for(let i=0;i<9;i++){const a=i*.7,d=i?18+((i*37)%17):0;c.save();c.translate(64+Math.cos(a)*d,64+Math.sin(a)*d);c.scale(i?.42:.72,i?.36:.66);c.translate(-64,-64);c.fillRect(0,0,128,128);c.restore()}
  this.spillTex=texture(c);this.spills=Array.from({length:22},()=>{const m=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:this.spillTex,transparent:true,depthWrite:false,roughness:.12,polygonOffset:true,polygonOffsetFactor:-3}));m.visible=false;m.renderOrder=2;this.scene.add(m);return {m,s:0}});this.nextSpill=0
 }
 shatter(at,color,n,size,vel,flat=[.1,.1,.1],thin=.9){
  const col=new T.Color(color);for(let k=0;k<n;k++){const s=this.shards[this.nextShard++%this.shards.length];if(s.b){this.shardOf.delete(s.b.handle);this.world.removeRigidBody(s.b)}
   s.s=size*(.45+Math.random()*1.15);s.thin=thin;const j=()=>(Math.random()-.5);const b=s.b=this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(at.x+j()*flat[0],Math.max(.03,at.y+j()*flat[1]),at.z+j()*flat[2]).setLinvel((vel?.x||0)*.45+j()*2.2,(vel?.y||0)*.2+Math.random()*1.7,(vel?.z||0)*.45+j()*2.2).setAngvel({x:j()*22,y:j()*22,z:j()*22}).setAngularDamping(.9).setLinearDamping(.15))
   this.world.createCollider(R.ColliderDesc.cuboid(s.s*.4,Math.max(.004,s.s*.08),s.s*.4).setMass(.02).setFriction(.8).setRestitution(.25).setCollisionGroups(G_SHARD),b);this.shardOf.set(b.handle,s);this.shardMesh.setColorAt(s.i,col);this.showShard(s)}
  this.shardMesh.instanceColor.needsUpdate=true
 }
 showShard(s){const t=s.b.translation(),r=s.b.rotation();m1.compose(v1.set(t.x,t.y,t.z),q1.set(r.x,r.y,r.z,r.w),v2.set(s.s,s.s*s.thin,s.s));this.shardMesh.setMatrixAt(s.i,m1);this.shardMesh.instanceMatrix.needsUpdate=true}
 hideShard(s){if(!s.b)return;this.shardOf.delete(s.b.handle);this.world.removeRigidBody(s.b);s.b=null;this.shardMesh.setMatrixAt(s.i,ZERO);this.shardMesh.instanceMatrix.needsUpdate=true}
 spark(at,n=14){for(let i=0;i<n;i++){const s=this.sparks[this.nextSpark++%60];s.p.copy(at);s.v.set((Math.random()-.5)*4.5,Math.random()*3.4,(Math.random()-.5)*4.5);s.t=0}}
 spill(at,color,size,alpha=.8,water=false){const s=this.spills[this.nextSpill++%this.spills.length];s.dry??=s.m.material;s.m.visible=true;s.water=water;s.a=alpha;s.goal=size;s.s=water?size*.2:.05;s.age=0
  if(water){s.wet??=makePuddle(this.spillTex);s.m.material=s.wet;s.wet.uniforms.fade.value=1;s.wet.uniforms.at.value.set(at.x,at.z);s.wet.uniforms.hit.value=this.time}else{s.m.material=s.dry;s.dry.color.set(color);s.dry.opacity=alpha}
  s.m.position.set(at.x,.007+(this.nextSpill%9)*.0006,at.z);s.m.rotation.y=Math.random()*6}
 ripple(s,x,z){s.wet.uniforms.at.value.set(x,z);s.wet.uniforms.hit.value=this.time}
 puddleAt(x,z){return this.spills.find(s=>s.m.visible&&s.water&&Math.hypot(s.m.position.x-x,s.m.position.z-z)<s.s*.4)}
 stepBits(dt){
  for(let i=0;i<60;i++){const s=this.sparks[i];if(s.t>.7){if(s.t<9){s.t=9;this.sparkMesh.setMatrixAt(i,ZERO);this.sparkMesh.instanceMatrix.needsUpdate=true}continue}s.t+=dt;s.v.y-=9*dt;s.p.addScaledVector(s.v,dt);if(s.p.y<.02){s.p.y=.02;s.v.y*=-.4}m1.compose(s.p,q1.setFromUnitVectors(v1.set(0,0,1),v2.copy(s.v).normalize()),v3.setScalar(1-s.t/.7));this.sparkMesh.setMatrixAt(i,m1);this.sparkMesh.instanceMatrix.needsUpdate=true}
  for(const s of this.spills)if(s.m.visible){s.age+=dt;if(s.water)s.wet.uniforms.t.value=this.time;if(s.age>45){const k=Math.max(0,1-(s.age-45)/12);if(s.water)s.wet.uniforms.fade.value=k;else s.m.material.opacity=s.a*k;if(s.age>57)s.m.visible=false}}
  for(const s of this.spills)if(s.m.visible&&s.s<s.goal){s.s+=(s.goal-s.s)*Math.min(1,dt*3.2)+.001;s.m.scale.setScalar(Math.min(s.s,s.goal))}
 }
 dispose(){
  for(const P of [...this.people.keys()])this.dropPerson(P);for(const b of this.batches){b.geometry.dispose();b.dispose();b.removeFromParent()}
  for(const m of [this.shardMesh,this.sparkMesh]){m.geometry.dispose();m.material.dispose();m.dispose();m.removeFromParent()}for(const s of this.spills){s.m.geometry.dispose();s.dry?.dispose();s.wet?.dispose();s.m.material.dispose();s.m.removeFromParent()}this.spillTex.dispose()
  this.world.free();this.world=null
 }
}
