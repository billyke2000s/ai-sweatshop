// Driving a borrowed car. It slides about on the flat as a real body in the physics, so it stops at walls and other cars and sends bins flying.
// The bobbing, leaning and the climb up a kerb are only for show.
import * as T from 'three'
import {crushOf,CRUSH} from './crash.js'
const V=T.Vector3,PI=Math.PI,clamp=T.MathUtils.clamp,m1=new T.Vector3,m2=new T.Vector3
const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
export const TOP=14.5
export class Drive{
 constructor(c,phys,outside,hooks){
  this.c=c;this.phys=phys;this.out=outside;this.hooks=hooks;this.a=c.c.rotation.y+(c.front<0?PI:0);this.w=0;this.steer=0;this.v=0;this.t=0;this.orbit=0;this.tilt=0;this.lookAt=-9;this.high=.2;this.far=5;this.view=this.a;this.spin=0;this.accel=0;this.fov=0;this.mode=hooks.mode||'chase';this.back=0;this.ey=null;this.seat=bonnet(c)
  this.trail=[{x:c.x,z:c.z,a:c.c.rotation.y,t:-1}];outside.wheels(c);outside.block(c,false);phys.take(c)
 }
 // gas, brake (also reverse), steer to the right -1..1, hand: handbrake
 sample(path,t){
  let i=path.length-1
  while(i>0&&path[i].t>t)i--
  const a=path[i],b=path[i+1]
  if(!b||t<=a.t)return a
  const f=(t-a.t)/(b.t-a.t)
  return {t,x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,a:turn(a.a,b.a,f)}
 }
 step(dt,{gas=0,brake=0,steer=0,hand=0},near){
  const c=this.c,b=this.phys.cars.get(c).b,p=b.translation(),q=b.rotation(),lv=b.linvel(),h=Math.max(.004,dt);this.t+=dt
  const ry=2*Math.atan2(q.y,q.w);this.a=ry+(c.front<0?PI:0);let f=m1.set(Math.sin(this.a),0,Math.cos(this.a)).clone(),r=new V(-f.z,0,f.x)
  if(dt>0){
   this.trail.push({x:p.x,z:p.z,a:ry,t:this.t})
   // Keep the route after impact too, compressing stationary stretches.
   if(this.rewind){
    const path=this.rewind,p=this.trail.at(-1),a=path.at(-1)
    if(path.length>2&&path.at(-2).t>this.impact&&Math.hypot(p.x-a.x,p.z-a.z,p.a-a.a)<.0001&&Math.hypot(p.x-path.at(-2).x,p.z-path.at(-2).z,p.a-path.at(-2).a)<.0001)path.pop()
    path.push(p)
   }
   while(this.trail.length>2&&this.trail[1].t<this.t-12)this.trail.shift()
  }
  // did something stop us?
  if(this.crush){this.crush.t+=dt;const u=1-this.crush.t/CRUSH;if(u<=0){const d=this.crush.d,k=this.crush.k;b.setLinvel({x:this.crush.x-d.x*k*.05,y:0,z:this.crush.z-d.z*k*.05},true);this.crush=null;this.want=null;Object.assign(lv,b.linvel())}}
  if(this.want&&!this.crush){const k=Math.hypot(lv.x-this.want.x,lv.z-this.want.z);if(k>1.3&&this.t-(this.bang||-9)>.3&&!(this.t<this.calm)){this.bang=this.t;this.hooks.crash(k,this.phys.against(c),new V(this.want.x-lv.x,0,this.want.z-lv.z).normalize());if(this.crush)this.w+=this.crush.spin}}
  let fwd=lv.x*f.x+lv.z*f.z,side=lv.x*r.x+lv.z*r.z;const was=fwd,go=this.crush?0:gas-brake,harm=Math.min(1,c.wreck?.harm||0),dead=!!c.wreck?.dead,top=TOP*(1-.5*harm)
  // a hurt engine misses beats: the worse it is, the more often it cuts out
  if(harm>.3&&!dead){this.miss=(this.miss??1)-dt;if(this.miss<0){this.cut=(.07+Math.random()*.2)*(harm+.3);this.miss=(.25+Math.random()*1.3)*(1.35-harm)}}this.cut=Math.max(0,(this.cut||0)-dt);const pull=dead?0:this.cut>0?0:1-.5*harm;this.pull=pull
  if(go>.02)fwd+=(fwd<-.2?15:7.4*pull*Math.max(0,1-fwd/top))*go*dt
  else if(go<-.02){if(fwd>.25)fwd=Math.max(0,fwd+17*go*dt);else fwd=Math.max(-5.5,fwd+5*pull*go*dt)}
  fwd-=Math.sign(fwd)*Math.min(Math.abs(fwd),(dead?2.6:Math.abs(go)<.03||this.cut>0?1.6:.25)*dt)
  if(hand)fwd-=Math.sign(fwd)*Math.min(Math.abs(fwd),7.5*dt)
  side*=Math.exp(-(hand?1.5:Math.abs(fwd)>9&&Math.abs(this.steer)>.3?4.5:10)*dt);this.slip=Math.abs(side)
  this.steer+=clamp(steer*.62/(1+Math.abs(fwd)*.075)-this.steer,-2.9*dt,2.9*dt)
  const yaw=-fwd*Math.tan(this.steer+clamp((c.wreck?.toe||0)*-.3,-.11,.11))/2.65*(hand&&Math.abs(fwd)>3?1.7:1);this.w+=(yaw-this.w)*Math.min(1,dt*(hand?5:11))
  this.accel+=((fwd-was)/h-this.accel)*Math.min(1,dt*12);this.v=fwd
  if(this.crush){const q=this.crush,s=q.depth*2/CRUSH*Math.max(0,1-q.t/CRUSH);this.want={x:q.x+q.d.x*s,z:q.z+q.d.z*s}}else this.want={x:f.x*fwd+r.x*side,z:f.z*fwd+r.z*side};b.setLinvel({x:this.want.x,y:0,z:this.want.z},true);b.setAngvel({x:0,y:this.w,z:0},true)
  // the picture of it
  const F=c.L*.62,y1=this.out.floor(p.x+f.x*F,p.z+f.z*F),y2=this.out.floor(p.x-f.x*F,p.z-f.z*F),k=Math.min(1,dt*16);this.y1=(this.y1??y1)+(y1-(this.y1??y1))*k;this.y2=(this.y2??y2)+(y2-(this.y2??y2))*k
  c.x=p.x;c.z=p.z;c.c.position.set(p.x,(this.y1+this.y2)/2,p.z);c.c.rotation.set(-Math.atan2(this.y1-this.y2,2*F)*c.front,ry,0,'YXZ')
  c.vx-=clamp(this.accel,-14,14)*.62*dt*c.front;const lat=clamp(fwd*this.w,-12,12),lx=m2.set(Math.cos(ry),0,-Math.sin(ry)); // it leans out of a bend
  c.vz+=lat*(f.z*lx.x-f.x*lx.z)*.6*dt;c.vz+=Math.sin(this.t*31)*.0016*(1+gas*2)
  this.spin+=fwd*dt/(c.wheelR||.3);for(const w of c.wheel||[]){w.hub.rotation.y=(w.steers?-this.steer:0)+(w.bend||0);w.roll.rotation.x=this.spin*c.front}
  // ---- cameras
  if(this.t-this.lookAt>1.5&&(Math.abs(fwd)>.8||this.mode==='hood')){this.orbit*=Math.exp(-2.6*dt);this.tilt*=Math.exp(-2.6*dt)}
  const fast=clamp(Math.abs(fwd)/TOP,0,1);this.fov+=((this.mode==='hood'?6:9)*fast*fast-this.fov)*Math.min(1,dt*3)
  if(this.mode==='hood'){ // bolted to the bonnet, so it leans, dips and gets shoved back when the front caves in
   c.c.updateMatrixWorld(true);const s=m1.copy(this.seat);if(c.wreck?.on)s.add(c.wreck.shift(s.x,s.y-.2,s.z,m2).multiplyScalar(.8));c.body.localToWorld(s);this.ey=(this.ey??s.y)+(s.y-(this.ey??s.y))*Math.min(1,dt*22)
   this.view=this.a;this.yaw=this.a+PI+clamp(this.orbit,-2.2,2.2)-this.steer*.1*Math.min(1,fast*3);this.pitch=-.075-this.tilt+clamp(c.body.rotation.x*c.front*.55-(this.y1-this.y2)*-.12,-.12,.12);return this.cam=new V(s.x,this.ey,s.z)
  }
  // from behind: it swings round after the car, looks a little into the bend, drops back as you speed up, and turns to face backwards when you reverse for a while
  this.back=fwd<-1.2?this.back+dt:fwd>.3?0:this.back;const slide=Math.abs(fwd)>3?clamp(Math.atan2(side,Math.abs(fwd))*-.45,-.4,.4):0,goal=this.a+(this.back>.7?PI:slide-this.steer*.16*fast)
  this.view=turn(this.view,goal,1-Math.exp(-dt*(this.back>.7?2.6:3.2+fast*2.4)));const cy=c.c.position.y+1.12+Math.max(0,c.hi-1.4)*.55;this.ey=(this.ey??cy)+(cy-(this.ey??cy))*(1-Math.exp(-dt*7))
  const at=new V(p.x,this.ey,p.z),want=3.25+c.L+fast*1.15,back=this.view+PI+this.orbit;let best=null
  for(const e of [.17,.34,.56,.82,1.1]){const n=clamp(e+this.tilt,.04,1.35),d=new V(Math.sin(back)*Math.cos(n),Math.sin(n),Math.cos(back)*Math.cos(n)),l=Math.min(want,this.phys.clearance(at,d,want+.35,c)-.35);if(!best||l>best.l+.05)best={n,l};if(l>want*.8)break}
  this.high+=(best.n-this.high)*(1-Math.exp(-dt*5));const d=new V(Math.sin(back)*Math.cos(this.high),Math.sin(this.high),Math.cos(back)*Math.cos(this.high)),l=Math.max(1.6,Math.min(want,this.phys.clearance(at,d,want+.35,c)-.35));this.far+=(l-this.far)*(1-Math.exp(-dt*(l<this.far-.02?16:2.4)))
  this.cam=at.clone().addScaledVector(d,this.far);this.yaw=back;this.pitch=-this.high+.035;return this.cam
 }
 swap(){this.mode=this.mode==='hood'?'chase':'hood';this.ey=null;this.orbit=this.tilt=0;this.view=this.a;this.far=3.25+this.c.L;return this.mode}
 smash(d,k,depth,spin){
  // Keep the component along the wall, allowing for friction during contact.
  const along=this.want.x*d.z-this.want.z*d.x
  const slide=Math.sign(along)*Math.max(0,Math.abs(along)-.18*k)
  this.crush={t:0,d,k,depth,spin,x:slide*d.z,z:-slide*d.x}
 }
 look(x,y){this.orbit-=x;this.tilt=clamp(this.tilt+y,-.3,1);this.lookAt=this.t}
 park(){const c=this.c;this.phys.leave(c);c.c.position.y=(this.y1+this.y2)/2||c.c.position.y;for(const w of c.wheel||[])w.hub.rotation.y=(w.steers?-this.steer:0)+(w.bend||0);this.out.block(c,true);c.away=!!c.wreck?.on||Math.hypot(c.x-c.home[0],c.z-c.home[1])>.25||Math.abs(Math.sin(c.c.rotation.y-c.home[2]))>.06}
}
// where the bonnet meets the windscreen, found from the model itself
function bonnet(c){
 if(c.seat)return c.seat;const g=(c.body.children[0]).geometry,P=g.attributes.position,ix=g.index,n=36,h=new Float32Array(n).fill(0),L=c.L+.06
 for(let i=0;i<ix.count;i+=3){let z0=9,z1=-9,y=9,x=9;for(let k=0;k<3;k++){const a=ix.getX(i+k),z=P.getZ(a)*c.front;z0=Math.min(z0,z);z1=Math.max(z1,z);y=Math.min(y,P.getY(a));x=Math.min(x,Math.abs(P.getX(a)))}if(x>.45)continue;for(let q=Math.max(0,Math.floor((L-z1)/L*n));q<=Math.min(n-1,(L-z0)/L*n);q++)h[q]=Math.max(h[q],y)}
 let q=5,base=h[4];while(q<n-1&&h[q]<base+.1){base=Math.max(base,Math.min(h[q],base+.028));q++}return c.seat=new V(0,base+.24,Math.min(L*.72,L-q/n*L+.3)*c.front)
}
