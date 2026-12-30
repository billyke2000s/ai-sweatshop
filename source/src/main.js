import {Splash,Arcs,WATER} from './things.js'
import {loadProps} from './props.js'
import {loadBoss,setOffice,officeName,readPhoto,winnerName,hasAward,portrait,cameWithPhoto,office} from './boss.js'
export {officeName,readPhoto,winnerName,hasAward,portrait,cameWithPhoto,office}
import {asset} from './assets.js'
import {loadOutside,Outside,X0 as WX,FX} from './outside.js'
import {postersUp,loadPosters} from './posters.js'
import {loadGear,loadClubs} from './gear.js'
import {Nav} from './nav.js'
import {Bubble} from './bubble.js'
import {Floor,guess} from './hush.js'
import {Drive,TOP} from './drive.js'
import {Wreck,Bits,crushOf} from './crash.js'
import {Smoke,loadSmoke} from './smoke.js'
import {Bells,loadBells} from './bells.js'
import {pad,readPad} from './pad.js'
import {GO,AWAY,DRIVING,BLIND,CRASH,DEAD,COUGH,OUT as GOTOUT,TAKEN,HRSTOLEN,RUNOVER,QUESTION,START,COVER,RINGING,BACK,HAS_SEEN,HRCAR,HRSOFT,HRDOWN,WORN} from './nick.js'
import {SHOCKED,MUTTER,TUMBLED,WOKEN,EARS,RATTLED,ONIT,BUSY,QUEUED,LINES,FREE,UPPERCUT,DESKLINE,HITLINE,BIGLINE,SHOUTS,NOCHAIR,TIDY,HRL,HRNONE,HRCOUNT,HRPOST,HRDESK} from './lines.js'
import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {Shade} from './shade.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {Building} from './building.js'
import {makeMaterials,setAniso,fit,HEAD,BODY,GRIM,M as MATS} from './kit.js'
import {CAST,HR,NAMES,Person,loadPeople,loadModel} from './people.js'
import {Arms,WEAPONS} from './player.js'
import {TOUR,api,LABEL,TINT,ago} from './data.js'
import {wake,sfx,speak,sound,setVolume,loadClips,loadVoices,liveVoice,warm,ready4,voiceOf,heard,hush} from './audio.js'
import {easy} from './easy.js'
import {makeUI} from './ui.js'
import {paintWall,nowOf,turnPages,jobName,covering,TEAL} from './wall.js'
import {Physics,loadPhysics} from './physics.js'

const V=T.Vector3,PI=Math.PI,$=id=>document.getElementById(id),touch=matchMedia('(pointer:coarse)').matches
export const store={get(k,d){try{return JSON.parse(localStorage.getItem('obskyra.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('obskyra.'+k,JSON.stringify(v))}catch{}}}
sound.volume=store.get('volume',.7);sound.voice=store.get('voice',true)
const view=$('view'),renderer=new T.WebGLRenderer({canvas:view,preserveDrawingBuffer:!!window.OFFICE_TEST,antialias:true,powerPreference:'high-performance'})
renderer.toneMapping=T.LinearToneMapping;renderer.toneMappingExposure=.93;renderer.shadowMap.type=T.PCFShadowMap
const scene=new T.Scene;scene.background=new T.Color(0xcfdcf0)
const cam=new T.PerspectiveCamera(touch?72:70,1,.03,180);cam.rotation.order='YXZ';scene.add(cam)
const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment,.04).texture;scene.environmentIntensity=.42
const sky=new T.HemisphereLight(0xeef3fb,0xaeb6c4,1.5);scene.add(sky)
const sun=new T.DirectionalLight(0xfff4e6,1.0);sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:.5,far:16});sun.shadow.bias=-.0006;sun.shadow.normalBias=.025;scene.add(sun,sun.target)
const fill=new T.DirectionalLight(0xe6edff,.14);fill.position.set(-4,3,6);scene.add(fill)
const lamps=[]
if(GRIM){ // mostly dark, with bare bulbs over the desks
 scene.background.set(0x2a2823);scene.fog=new T.FogExp2(0x3a362c,.03);scene.environmentIntensity=.17;sky.color.set(0xd6cda6);sky.groundColor.set(0x4a4436);sky.intensity=1.02;sun.color.set(0xe6dca8);sun.intensity=.42;fill.intensity=.08
 for(let i=0;i<(touch?2:4);i++){const l=new T.PointLight(0xffc477,0,5.2,1.5);scene.add(l);lamps.push(l)}
}
// Stepping outside: the light changes over as you go through the door, the way your eyes would.
let outside=null;const IN={sky:sky.color.clone(),ground:sky.groundColor.clone(),sun:sun.color.clone(),si:sky.intensity,su:sun.intensity,env:scene.environmentIntensity,fog:scene.fog?.density||0},OUT=GRIM?{sky:new T.Color(0xdfe5ea),ground:new T.Color(0x67645c),sun:new T.Color(0xfff1dc),si:1.75,su:1.15,env:.3}:{sky:new T.Color(0xdfeaff),ground:new T.Color(0x9a958a),sun:new T.Color(0xfff0d8),si:1.5,su:2.1,env:.5};let air=0,wide=false
function weather(dt){
 if(!outside)return;const x=cam.position.x,goal=1-T.MathUtils.smoothstep(x,FX-.9,WX+1.9);air+=(goal-air)*Math.min(1,dt*3.2);if(Math.abs(goal-air)<.002)air=goal;const k=air
 sky.color.lerpColors(IN.sky,OUT.sky,k);sky.groundColor.lerpColors(IN.ground,OUT.ground,k);sun.color.lerpColors(IN.sun,OUT.sun,k);sky.intensity=(GRIM?sky.intensity:IN.si)*(1-k)+OUT.si*k;sun.intensity=IN.su+(OUT.su-IN.su)*k;scene.environmentIntensity=IN.env+(OUT.env-IN.env)*k;if(scene.fog)scene.fog.density=IN.fog*(1-k)
 const w=x<FX+.1;if(w!==wide){wide=w;const c=sun.shadow.camera,r=w?21:11;Object.assign(c,{left:-r,right:r,top:r,bottom:-r,near:.5,far:w?64:16});c.updateProjectionMatrix();sun.shadow.normalBias=w?.05:.025}
 const way=G.building.doors.find(d=>d.way);outside.light(k);sfx.outdoors(G.front&&cam.position.x<7||cam.position.x<-9?Math.max(k,.12+.3*(way?.open||0)):0);outside.step(dt,clock,cam.position,sfx,Math.max(k,(way?.open||0)*.6))
}
const drops=new Splash(scene),arcs=new Arcs(scene)
// Where does the water really go? Forty drops leave the bucket, and only the computers and screens they land on get wet.
function soak(p,at,d,run){
 const X=G.phys,wet=new Map,o=new V,v=new V,to=new V;for(let i=0;i<40;i++){const a=(Math.random()-.5)*1.1,k=(.5+Math.random()*1.1)*2,c=Math.cos(a),s=Math.sin(a);o.set(at.x+(Math.random()-.5)*.24,at.y+(Math.random()-.5)*.26,at.z+(Math.random()-.5)*.24);v.set((d.x*c-d.z*s)*k+run.x,run.y+Math.random()*1.1-.1,(d.x*s+d.z*c)*k+run.z)
  for(let n=0;n<34;n++){v.y-=9.81*.03;const l=v.length()*.03,h=X.ray(o,to.copy(v).normalize(),l,false,p);if(h){const q=h.prop;if(q&&(q.n==='Computer'||q.n==='Monitor'))wet.set(q,(wet.get(q)||0)+1);break}o.addScaledVector(to,l);if(o.y<.02)break}}
 for(const [q,n] of wet)if(n>1)fry(q)
}
function fry(p){ // water has got into a computer: it goes bang, and so does whoever is sitting at it
 const X=G.phys,D=p.desk,o=D||p;if(clock-(o.fried??-99)<4||p.gone||p.tween||p.broken&&X.time-(p.brokeAt??-9)>1.5)return;o.fried=clock
 const at=X.where(p).clone(),P=D&&G.people.get(D.worker?.id),HRs=!D&&p.room.kind==='hr'&&hr.state==='desk'&&hr.P,who=HRs||(P&&P.placeKey==='d'&&(!P.act||P.act.k==='sat')&&!P.rag&&P.root.getWorldPosition(new V).setY(at.y).distanceTo(at)<1.8?P:null),loud=Math.max(0,1-at.distanceTo(cam.position)/12)
 if(who){who.shock=1;who.fright=null;who.sleep=who.sleepGoal=0;who.gestureEnd=0;who.typeGoal=0;if(HRs){hr.state='shock';hr.t=0}else{P.awake=clock+50;P.act={k:'shock',t:0,text:pick(SHOCKED,G.hits)}}}
 for(const q of D?[D.props.find(q=>q.n==='Computer'),D.screenProp]:[p])if(q&&!q.gone&&!q.tween)X.smash(q,new V);X.spark(at,30);sfx.zap();if(loud)sfx.shock(loud);shake=Math.max(shake,.02*loud)
 const near=()=>at.clone().add(new V((Math.random()-.5)*.8,Math.random()*.45,(Math.random()-.5)*.8)),bone=n=>who.bone(n).getWorldPosition(new V);arcs.add(who?1.5:1,who?()=>{const l=bone('L Hand'),r=bone('R Hand'),h=bone('Head'),b=bone('Spine2');return [[at,l],[at,r],[l,h],[r,h],[h,b],[b,near()],[at,near()]]}:()=>[[at,near()],[at,near()],[at,near()]])
}
function pour(p,rush){ // the whole bucket goes over. rush: how fast it was going when it hit something
 const X=G.phys,at=X.where(p).clone(),r=p.body.rotation(),d=new V(0,1,0).applyQuaternion(cq.set(r.x,r.y,r.z,r.w)).setY(0),lv=rush||p.body.linvel(),run=new V(lv.x,lv.y,lv.z).clampLength(0,7);if(rush&&Math.hypot(run.x,run.z)>1)d.set(run.x,0,run.z);if(d.lengthSq()>.01)d.normalize();p.water.visible=false;soak(p,at,d,run);const mouth=at.clone().addScaledVector(d,.18).setY(Math.max(.06,at.y));drops.burst(mouth,46,1.7,d.clone().multiplyScalar(2.3).setY(.7),.017)
 X.spill(at.clone().addScaledVector(d,.55),WATER.puddle,1.75,.62,true);X.spill(at.clone().addScaledVector(d,1.25).add(cv.set(d.z*.25,0,-d.x*.25)),WATER.puddle,1.0,.52,true);X.spill(at.clone().addScaledVector(d,.2).add(cv.set(-d.z*.45,0,d.x*.45)),WATER.puddle,.7,.5,true);for(let i=0;i<4;i++)drops.ring(at.x+d.x*(.3+i*.28)+(Math.random()-.5)*.6,.014,at.z+d.z*(.3+i*.28)+(Math.random()-.5)*.6,.2+Math.random()*.3);sfx.splash(1.5)}
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches
function misery(dt){ // lights, leaks and cameras
 const B=G.building,d=calm?1:1-.55*Math.max(0,Math.sin(clock*.9)*Math.sin(clock*2.3+1)*Math.sin(clock*.31))**1.5
 MATS.glowB.color.setRGB(1.0*d,.9*d,.66*d);sky.intensity=.98+.06*d
 if(frames%12===0){const near=B.bulbs.filter(o=>o.lit).map(o=>{let v=o.g,on=true;while(v){if(!v.visible)on=false;v=v.parent}return [o,on?o.l.getWorldPosition(new V).distanceTo(cam.position):99]}).sort((a,b)=>a[1]-b[1]);lamps.forEach((l,i)=>l.from=near[i]?.[1]<15?near[i][0]:null)}
 lamps.forEach((l,i)=>{const o=l.from;if(o?.lit){o.l.getWorldPosition(l.position);l.intensity=i===1?4.6*(.72+.28*d):4.6}else l.intensity=0})
 for(const o of B.bulbs){o.vx+=(-11.5*o.ax-.32*o.vx)*dt;o.vz+=(-11.5*o.az-.32*o.vz)*dt;o.ax+=o.vx*dt;o.az+=o.vz*dt;o.g.rotation.set(o.ax,0,o.az)}
 if(G.phys)for(const p of B.cctv){if(p.loose||p.gone||p.tween||!p.body)continue;const at=G.phys.where(p);wp.copy(at);if(wp.distanceTo(cam.position)>13)continue;cv.copy(cam.position).sub(wp);const y=Math.atan2(cv.x,cv.z),q=Math.atan2(-cv.y,Math.hypot(cv.x,cv.z));p.yaw??=0;p.tilt??=0;let k=y-p.yaw;k=Math.atan2(Math.sin(k),Math.cos(k));p.yaw+=k*Math.min(1,dt*2.2);p.tilt+=(q-p.tilt)*Math.min(1,dt*2.2);cq.setFromEuler(new T.Euler(p.tilt,p.yaw,0,'YXZ'));p.body.setRotation({x:cq.x,y:cq.y,z:cq.z,w:cq.w},false);G.phys.show(p)}
 for(const r of B.drips){r.t+=dt;if(r.t>1.9)r.t=0;const f=Math.min(1,r.t/.68),p=r.p,W=p.water,u=W.material.uniforms,far=r.m.getWorldPosition(wp).distanceTo(cam.position)>12;r.m.visible=f<1&&!far;r.m.position.y=2.97-2.7*f*f;u.t.value=clock
  if(p.speed>.4)u.slosh.value=Math.min(1,u.slosh.value+dt*p.speed*3);u.slosh.value*=Math.exp(-1.6*dt)
  if(f>=1&&!r.hit){r.hit=true;const q=Math.hypot(wp.x-cam.position.x,wp.z-cam.position.z);if(!far){if(q<6)sfx.drip(1-q/6);const home=!G.phys||(G.phys.moved(p)<.12&&!p.gone);if(home){u.hit.value=clock;if(!W.visible){W.visible=true;W.fill=.1}if(q<8)drops.burst(wp.setY(.27),4,1.15,null,.0075)}else{drops.burst(wp.setY(.02),5,1.2,null,.008);const w=G.phys.puddleAt(wp.x,wp.z);if(w)G.phys.ripple(w,wp.x,wp.z);else drops.ring(wp.x,.013,wp.z,.22);if((r.n=(r.n||0)+1)%3===1&&!w)G.phys.spill(wp.setY(0),WATER.puddle,.4+Math.random()*.3,.5,true)}}}
  if(f<1)r.hit=false}
 if(clock>mutterAt){mutterAt=clock+90+Math.random()*80;if(!ui.open()&&!G.meeting&&!$('sub').textContent){const c=[...G.people.values()].filter(P=>!P.act&&!P.rag&&!P.sleepGoal&&P.placeKey&&P.bone('Head').getWorldPosition(wp).distanceTo(cam.position)<3.6&&sees(cam.position,wp));if(c.length&&may('mutter'))say(pick(c,Math.floor(clock)).worker.id,next(MUTTER))}}
}
const wm=new T.Matrix4,wt=new T.Matrix4,cq=new T.Quaternion,cv=new V;let mutterAt=60;const may=k=>floor.may(k)
function blast(){ // air horn: arms up, out of the seat, ears covered, and nobody is asleep any more
 sfx.horn();shake=.02;const z=zone(cam.position),near=[];let fell=0;cam.getWorldDirection(f1)
 for(const P of G.people.values()){if(P.act||P.rag)continue;P.root.getWorldPosition(wp);const d=wp.distanceTo(cam.position);if(d>15)continue;const here=zone(wp)===z;if(!here&&d>9.5&&z!=='hall')continue
  const slept=P.sleep>.4,power=(here?1.08:.72)*(1-d/40),wait=.02+d*.022,away=new V(wp.x-cam.position.x,0,wp.z-cam.position.z).normalize();P.awake=clock+55;P.sleepGoal=0;P.gestureEnd=0;P.lookUntil=clock+7
  if(here&&slept&&fell<2&&d<6&&P.placeKey==='d'&&(P.seed*5+(G.horns||0))%3===0){fell++;P.sleep=0;const c=P.seatProp;P.ragdoll(away,.9,2.5);P.act={k:'down',t:0,text:next(TUMBLED)};if(c&&G.phys){G.phys.seat(c,false);c.body.applyImpulse({x:away.x*c.kg*1.5,y:c.kg*1.1,z:away.z*c.kg*1.5},true)}continue}
  P.startle(power,wait);P.sleep=Math.min(P.sleep,.35);if(here&&P.placeKey==='d')setTimeout(()=>{if(!P.act&&!P.rag)rollChair(P,away,.2)},wait*1e3+90);near.push([d,P,slept])
  if(here&&d<7){const D=P.desk;if(P.placeKey==='d'){papers(D.top?G.phys?G.phys.where(D.top).clone().setY(.95):wp.clone().setY(1):wp,5);if(G.phys)for(const p of D.props)if(p.kg<.8&&!p.gone&&!p.tween&&!p.sitting)p.body.applyImpulse({x:0,y:p.kg*(.7+Math.random()*.5),z:0},true)}}
 }
 if(hr.P&&hr.P.root.visible&&hr.P.root.getWorldPosition(wp).distanceTo(cam.position)<7)hr.P.startle(.6,.2)
 for(const o of G.building.bulbs)if(o.l.getWorldPosition(wp).distanceTo(cam.position)<7){o.vx+=(Math.random()-.5)*2.6;o.vz+=(Math.random()-.5)*2.6}
 near.sort((a,b)=>a[0]-b[0]);G.horns=(G.horns||0)+1;const a=near[0] // one of them speaks up, never two
 if(a)setTimeout(()=>!a[1].act&&react(a[1],next(a[2]?WOKEN:Math.random()<.5?EARS:RATTLED),2),900)
}
setAniso(Math.min(8,renderer.capabilities.getMaxAnisotropy()))

export const G={mode:'tour',projects:[],tools:{},building:null,people:new Map,item:'fists',hits:store.get('hits',0),meeting:null,quality:store.get('quality',touch?'low':'auto'),level:touch?0:2}
let composer,ao
function setLevel(l){ // 2: contact shading and shadows, 1: shadows, 0: plain
 G.level=l;const n=l>=1;if(renderer.shadowMap.enabled!==n){renderer.shadowMap.enabled=n;sun.castShadow=n;scene.traverse(o=>{if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.needsUpdate=true)});G.recipes=true}
 resize();if(G.recipes&&G.booted){G.recipes=false;recipes()}
}
function resize(){
 const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio,G.level===2?1.5:G.level===1?1.25:1.2));renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=G.fov=w<h?86:touch?72:70;cam.updateProjectionMatrix()
 composer?.passes.forEach(p=>p.dispose?.());composer?.dispose();composer=null
 if(G.level===2){
  const s=renderer.getDrawingBufferSize(new T.Vector2),rt=new T.WebGLRenderTarget(s.x,s.y,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(s.x,s.y)});composer=new EffectComposer(renderer,rt);composer.setPixelRatio(1);composer.setSize(s.x,s.y)
  composer.addPass(new RenderPass(scene,cam));ao=new Shade(scene,cam,s.x,s.y);ao.updateGtaoMaterial({radius:.38,distanceExponent:1.4,thickness:1.2,scale:1.15,samples:10});ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:5,rings:2,samples:10});ao.blendIntensity=.9
  composer.addPass(ao);composer.addPass(new OutputPass)
 }
}
addEventListener('resize',resize)

// ---------- staff ----------
const hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
const usedNames=new Map
function dress(p){ // give every worker a stable face and name, without repeats inside a room
 const taken=new Set
 for(const w of p.workers){let k=w.sex?CAST.findIndex((c,i)=>c[1]===w.sex&&!taken.has(i)&&(i+hash(w.id))%3>-1):hash(w.id)%CAST.length;for(let n=0;n<CAST.length&&(taken.has(k)||(w.sex&&CAST[k][1]!==w.sex));n++)k=(k+1)%CAST.length;taken.add(k);w.model=CAST[k][0];w.sex=CAST[k][1];w.seed=hash(w.id)%97
  w.projectName=p.name
 }
}
function nameStaff(projects){
 const key=n=>n.trim().replace(/\s+/g,' ').toLowerCase(),busy=new Set
 const staff=projects.flatMap(p=>p.workers)
 // Reserve hired names before chat nicknames and automatically assigned names.
 const priority=w=>!w.name?.trim()?2:w.kind==='seen'?1:0
 staff.sort((a,b)=>priority(a)-priority(b))
 for(const w of staff){
  const pool=NAMES[w.sex],prior=usedNames.get(w.id)
  let name=w.name?.trim()||(prior&&!busy.has(key(prior))?prior:null)
  for(let i=0;!name&&i<pool.length;i++){
   const n=pool[(w.seed+i)%pool.length]
   if(!busy.has(key(n)))name=n
  }
  const base=name||pool[w.seed%pool.length]
  name=base
  for(let i=2;busy.has(key(name));i++)name=base+' '+i
  busy.add(key(name));usedNames.set(w.id,name);w.name=name
 }
}
const signature=ps=>JSON.stringify(ps.map(p=>[p.id,p.name,p.workers.map(w=>w.id)]))
let sig=''
// Close gaps in the previous seating order. New hires fill the single spare.
function seat(p){
 const all=store.get('desks',{}),key=G.mode+' '+p.name.toLowerCase(),was=all[key]||{}
 const S=p.seating=[...p.workers].sort((a,b)=>(was[a.id]??Infinity)-(was[b.id]??Infinity))
 S.push(null)
 all[key]=Object.fromEntries(S.flatMap((w,i)=>w?[[w.id,i]]:[]));store.set('desks',all)
}
const plain=t=>String(t).replace(/\*\*([^*]+)\*\*/g,'$1').replace(/`([^`\n]+)`/g,'$1').replace(/^#{1,4} +/gm,'').replace(/\[([^\]]+)\]\((?:[^)]+)\)/g,'$1')
let wakeVoice=0;export const wanted=()=>{if(sound.voice)loadVoices([...new Set([voiceOf('boss'),voiceOf('hr'),...G.projects.flatMap(p=>p.workers.map(w=>voiceOf(w.id,w.sex,w.seed||3)))])],asset).then(()=>{ // the voice on this PC takes a few seconds to wake and dozes off when nobody talks, so nudge it now and while anybody works
  if(performance.now()>wakeVoice&&(!wakeVoice||G.projects.some(p=>p.workers.some(w=>w.state==='working')))){wakeVoice=performance.now()+6e5;warm()}})}
let updateNoticeAt=0
export function setData(d){
 const newBuild=d.build&&d.build!==BUILD
 const updateKey=String(d.build||'')+String(d.restartRequired||false)
 if((newBuild||d.restartRequired)&&(!updateNoticeAt||Date.now()-updateNoticeAt>30000||G.updateKey!==updateKey)){
  G.updateKey=updateKey;updateNoticeAt=Date.now();note(d.restartRequired?'Studio server update ready. Restart when workers are idle.':'New Studio build ready. Press Ctrl+R to refresh.')
 }
 for(const p of d.projects)for(const w of p.workers){w.notes=(w.notes||[]).map(plain);if(w.answer)w.answer.text=plain(w.answer.text)}
 G.paused=!!d.paused;G.models=d.models;G.tools=d.tools||{};G.found=d.found||{};G.link=d.link||{};G.out=d.out;G.kept=d.kept;G.home=d.home;G.mouse=d.mouse;G.ears=!!d.ears;G.projects=d.projects;G.phone=d.phone;if(d.trouble&&d.trouble!==G.trouble)note(d.trouble);G.trouble=d.trouble;for(const p of G.projects)dress(p);nameStaff(G.projects)
 liveVoice(d.voice?async(text,voice)=>Uint8Array.from(atob((await api.act({op:'voice',text,voice})).sound),c=>c.charCodeAt(0)).buffer:null);if(G.calm)wanted()
 if(d.setup)G.setup=d.setup
 const next=G.mode+signature(G.projects)+JSON.stringify(office)
 if(next!==sig){
  sig=next;const first=!G.building;for(const [id] of G.people)dismiss(id);if(hr.P)G.phys?.dropPerson(hr.P);G.phys?.dispose();G.phys=null;G.building?.dispose();G.meeting=null
  for(const p of G.projects)seat(p);G.building=new Building(scene,outside);G.building.build(G.mode==='live'?[...G.projects,{id:'vacancy',name:'Open office',workers:[],vacancy:true}]:G.projects);if(G.canSmash)G.phys=new Physics(G.building,scene,hooks);bill();hrReset();loading3.clear();cam.updateMatrixWorld(true);G.allNow=true;cullRooms();G.allNow=false
  if(drive){if(G.phys){drive.phys=G.phys;drive.want=null;G.phys.take(drive.c)}else getOut(true)}
  // A shorter row or a shallower replacement room can leave the old spot beyond a wall.
  const {x,z}=cam.position,B=G.building
  const offFloor=x>=B.start&&Math.abs(z)>1.6&&!B.rooms.some(r=>Math.abs(x-r.x)<=r.w/2&&Math.sign(z)===Math.sign(r.z)&&Math.abs(z-r.z)<=r.d)
  if(first)pose(-13.5,.6,-PI/2,0);else if(!drive){
   if(offFloor||!free(x,z)||x>B.end)pose(-10.5,0,-PI/2,0)
   else G.phys?.place(x,z)
  }
  outside?.sign.set(officeName().toUpperCase(),'')
 }
 for(const D of G.building.desks){const w=findWorker(D.worker.id);if(w)D.worker=w;deskColour(D)}
 for(const r of G.building.rooms)if(r.project)r.project=G.projects.find(p=>p.id===r.project.id)||r.project // the board must show today's news, not what was true when the room was built
 for(const [id,P] of G.people){const w=findWorker(id);if(w)P.worker=w}
 jobsStarted()
 paint();ui.refresh()
 if(!G.nudged&&d.link&&!ui.open()&&performance.now()>14e3){const k=['claude','codex'].find(k=>/missing|signed-out/.test(d.link[k]?.state));if(k){G.nudged=true;note((k==='claude'?'Claude':'ChatGPT')+' is not connected yet. '+(touch?'Open the menu':'Press M')+' to set it up.')}}
}
// ---------- "On it, boss" ----------
// When a real job starts they say so, look up at you, and only then put their hands on the keys. Press somebody whose job is running and they tell you they are working.
const acks=new Map,bubbles=new Map;let known=null,knownMode=''
function jobsStarted(){
 const now=new Map(G.projects.flatMap(p=>p.workers).map(w=>[w.id,w.state]));if(knownMode!==G.mode){known=null;acks.clear()}
 if(known&&G.mode==='live')for(const p of G.projects)for(const w of p.workers)if(known.get(w.id)==='working'&&w.state!=='working'&&w.state!=='queued'){if(w.state!=='stopped')rung.set(w.id,0);announce(w)} // wherever they sit, not only the ones near you
 if(known&&G.mode==='live')for(const p of G.projects)for(const w of p.workers)if(w.state==='working'&&known.get(w.id)!=='working'&&(known.has(w.id)||w.kind!=='seen'))acks.set(w.id,{at:clock+.35,quiet:w.kind==='seen'})
 bellsNow(now);known=now;knownMode=G.mode
}
// ---------- the bells ----------
// Who has finished and not been seen yet, longest wait first. The number is when a bell goes quiet after you jump to it; 0 means it keeps ringing.
// Remembered in this browser, with who was busy, so a job that ends while the office is shut still rings when you come back.
const rung=new Map;let bells=null
function bellsNow(now){
 if(knownMode!==G.mode){rung.clear();if(G.mode==='live'){for(const id of store.get('bells',[]))rung.set(id,0);for(const id of store.get('busy',[]))if(/ready|done|stuck/.test(now.get(id)))rung.set(id,0)}else for(const [id,s] of now)if(s==='ready')rung.set(id,0)} // on the tour, the one who is ready shows how it looks
 for(const id of rung.keys())if(!now.has(id)||/working|queued/.test(now.get(id)))rung.delete(id)
 if(G.mode==='live')store.set('busy',[...now].filter(q=>/working|queued/.test(q[1])).map(q=>q[0]));bellPill()
}
const bellText=w=>w.name+' in '+w.projectName+(w.state==='stuck'?' needs you':' is done')
function bellPill(){
 if(G.mode==='live')store.set('bells',[...rung.keys()]);const L=[...rung].filter(q=>!q[1]).map(q=>findWorker(q[0])).filter(Boolean),b=$('bell');b.hidden=!L.length;if(!L.length)return
 const w=L[0],t=bellText(w);b.title=t;b.querySelector('span').textContent=t;b.querySelector('em').textContent=L.length>1?'+'+(L.length-1):'';b.setAttribute('aria-label',t+(L.length>1?', and '+(L.length-1)+' more':'')+'. Go to them')
}
export function seenBell(id){if(rung.delete(id))bellPill()}
export function answerBell(){const q=[...rung].find(q=>!q[1]);if(!q)return;if(ui.open()==='launch')ui.close();if(ui.open())ui.close();rung.set(q[0],clock+4);visitWorker(q[0]);bellPill()}
const hasBell=D=>D.room.sees&&rung.has(D.worker.id)&&!['working','queued'].includes(D.worker.state)
function ringBells(dt){for(const [id,t] of rung)if(t&&clock>t)seenBell(id);(bells??=new Bells(scene)).step(dt,G.building.desks.filter(hasBell),id=>rung.has(id))}
const starting=id=>{const A=acks.get(id);return !!A&&!(A.asked&&!A.until&&clock-A.asked>10)} // hands wait for "On it", but not for ever if others are talking
function bubble(id,text,busy,secs){let b=bubbles.get(id);if(!b)bubbles.set(id,b=new Bubble(over));b.say(text,busy);b.until=clock+secs}
function tellBusy(w){ // you pressed somebody
 const P=G.people.get(w.id);if(!P||P.act||P.rag)return;P.lookUntil=clock+8;if(acks.has(w.id))return
 if(w.state==='working'){const t=next(BUSY),s=floor.fresh(w.id)&&say(w.id,t,{wait:15})||1.5;P.lookUntil=clock+s+.4;bubble(w.id,t.replace(/!$/,''),true,s+4)}
 else if(w.state==='queued'&&floor.fresh(w.id))say(w.id,next(QUEUED),{wait:15})
}
function answering(dt){
 for(const [id,A] of acks){const w=findWorker(id);if(w?.state!=='working'){acks.delete(id);continue}
  const P=G.people.get(id);if(P)P.awake=clock+4
  if(!A.asked){if(clock<A.at||P&&(P.act||P.rag))continue;A.asked=clock;const t=next(ONIT),on=d=>{A.until=clock+d;bubble(id,t,false,d+.3);if(P)P.lookUntil=clock+d};if(A.quiet)on(1.8);else say(id,t,{wait:Infinity,still:()=>acks.get(id)===A&&findWorker(id)?.state==='working',began:on})} // it may have to wait for somebody else to finish talking
  else if(A.until&&clock>A.until){acks.delete(id);bubble(id,"I'm working",true,5)}}
 for(const [id,b] of bubbles){const w=findWorker(id),P=G.people.get(id);if(!w||!P||P.act||P.rag){b.dispose();bubbles.delete(id);continue}
  if(b.busy&&ui.showing(id))b.until=Math.max(b.until,clock+.5) // it stays for as long as you have them open
  const at=P.bone('Head').getWorldPosition(new V),pan=$('panel'),right=pan.hidden||pan.classList.contains('desk')?1:Math.max(.3,1-pan.offsetWidth/innerWidth),on=clock<b.until&&w.state==='working'&&at.distanceTo(cam.position)<12&&sees(cam.position,at)
  if(!b.place(at,cam,dt,on,right)&&clock>b.until){b.dispose();bubbles.delete(id)}}
}
export const findWorker=id=>{for(const p of G.projects)for(const w of p.workers)if(w.id===id)return w}
export const projectOf=id=>G.projects.find(p=>p.workers.some(w=>w.id===id))
function announce(w){sfx.bell();const t=bellText(w);note(t+' · '+w.title);if(w.say)say(w.id,w.say,{own:true,wait:Infinity})}

const images=new Map
function shotOf(w){ // a real picture from the job, if there is one
 if(!w.shot)return null;const key=w.id+':'+w.shot;let im=images.get(key)
 if(!im){im=new Image;im.onload=()=>{im.ok=true;paint()};im.src='shot/'+encodeURIComponent(w.id)+'?v='+encodeURIComponent(w.shot);images.set(key,im);for(const k of images.keys())if(k.startsWith(w.id+':')&&k!==key)images.delete(k)}
 return im.ok?im:null
}
function wrap(c,text,x,y,max,lh,lines){
 const words=String(text).replace(/\s+/g,' ').trim().split(' ');let l='',n=0
 for(let i=0;i<words.length;i++){const t=l?l+' '+words[i]:words[i];if(c.measureText(t).width>max&&l){if(++n===lines){while(l&&c.measureText(l+'…').width>max)l=l.slice(0,-1);c.fillText(l+'…',x,y);return y+lh}c.fillText(l,x,y);y+=lh;l=words[i]}else l=t}
 if(l){while(c.measureText(l).width>max)l=l.slice(0,-1);c.fillText(l,x,y);y+=lh}return y
}
function crack(s){ // a dead screen
 const c=s.c,W=c.canvas.width,H=c.canvas.height,x=W*(.3+Math.random()*.4),y=H*(.3+Math.random()*.4);c.fillStyle='#07090d';c.fillRect(0,0,W,H);c.strokeStyle='#cfd9e6';for(let i=0;i<17;i++){let a=i/17*6.283+Math.random()*.25,px=x,py=y;c.lineWidth=H*.007*(.4+Math.random());c.beginPath();c.moveTo(x,y);for(let k=0;k<6;k++){a+=(Math.random()-.5)*.5;px+=Math.cos(a)*H*.17;py+=Math.sin(a)*H*.17;c.lineTo(px,py)}c.stroke()}c.lineWidth=H*.004;for(const q of [.07,.15,.26]){c.beginPath();for(let i=0;i<=17;i++){const a=i/17*6.283,d=H*q*(.8+Math.random()*.4);c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d)}c.stroke()}c.fillStyle='#ffffff30';c.beginPath();c.arc(x,y,H*.05,0,7);c.fill();s.t.needsUpdate=true;s.key='smashed'
}
function paintScreen(s,w,r){
 if(s.smashed)return
 const im=shotOf(w),note=w.state==='working'?nowOf(w):w.say||w.notes?.at(-1)||'',key=[w.id,w.name,w.title,w.state,w.stamp,!!im,note.slice(0,200),r.css,covering(w),Math.floor(Date.now()/60000)].join('|');if(s.key===key)return;s.key=key
 const c=s.c,W=c.canvas.width,H=c.canvas.height,f=H/348;c.fillStyle='#0d1320';c.fillRect(0,0,W,H);c.textAlign='left';c.textBaseline='alphabetic'
 const bar=74*f
 if(im){const k=Math.min(W/im.width,(H-bar)/im.height),a=im.width*k,b=im.height*k;c.drawImage(im,(W-a)/2,(H-bar-b)/2,a,b)}
 else{
  c.fillStyle='#182133';c.fillRect(0,0,W,38*f);['#ff8a5c','#ffcf70','#5fd19a'].forEach((q,i)=>{c.fillStyle=q;c.beginPath();c.arc((20+i*20)*f,19*f,5.5*f,0,7);c.fill()})
  c.fillStyle='#93a1b6';c.font=`600 ${17*f}px ${BODY}`;c.fillText(G.mode==='tour'?'Tour: not a real job':({codex:'Codex',claude:'Claude'})[w.tool]||'',86*f,25*f)
  c.fillStyle='#e8edf5';c.font=`400 ${25*f}px ${BODY}`;wrap(c,note||(w.state==='idle'?'Waiting for a job.':'No update yet.'),24*f,82*f,W-48*f,33*f,5)
 }
 if(covering(w)){const t=covering(w);c.font=`600 ${20*f}px ${BODY}`;const tw=c.measureText(t).width+28*f;c.fillStyle=TEAL;c.fillRect(W-tw,0,tw,38*f);c.fillStyle='#0d1320';c.fillText(t,W-tw+14*f,26*f)}
 c.fillStyle='#f4f1ea';c.fillRect(0,H-bar,W,bar);c.fillStyle=r.css;c.fillRect(0,H-bar,8*f,bar);c.fillStyle='#18202f';c.fillText(fit(c,w.title||'No job',W*.62,34*f,HEAD,20),24*f,H-bar+34*f);c.fillStyle='#5b6679';c.font=`400 ${18*f}px ${BODY}`;c.fillText(w.state==='working'?fit(c,note,W*.62,20*f,BODY,16):ago(w.stamp),24*f,H-13*f)
 const lab=LABEL[w.state]||w.state;c.font=`600 ${19*f}px ${BODY}`;const tw=c.measureText(lab).width;c.fillStyle='#18202f';c.beginPath();c.roundRect(W-tw-52*f,H-bar+20*f,tw+38*f,35*f,17*f);c.fill();c.fillStyle=TINT[w.state];c.beginPath();c.arc(W-tw-37*f,H-bar+37.5*f,5*f,0,7);c.fill();c.fillStyle='#fff';c.fillText(lab,W-tw-26*f,H-bar+44*f);s.t.needsUpdate=true
}
// The same picture as on their monitor, for the window you get when you press them.
export function screenOf(w){const v=document.createElement('canvas');v.width=1280;v.height=720;paintScreen({c:v.getContext('2d'),t:{}},w,{css:G.building?.rooms?.find(r=>r.project?.id===projectOf(w.id)?.id)?.css||'#ffb454'});return v}
// What the people in a room are doing, newest first. Every line comes from the job itself.
export const feedOf=p=>p.workers.flatMap(w=>(w.steps||[]).map(s=>({...s,w}))).sort((a,b)=>b.at-a.at)
export function teamLine(t){
 if(!t)return '';const n=(k,a,b)=>k+' '+(k===1?a:b)
 return t.phase==='plan'?'Team: splitting up the job':t.phase==='build'?(t.round?'Team: fixing what the checkers found':'Team: '+n(t.parts.length||t.builders.length,'person','people')+' building'):t.phase==='check'?'Team: '+n(t.left.length,'person','people')+' still checking':t.phase==='stopped'?'Team stopped':t.verdict==='passed'?'Team finished. Checks passed':t.verdict==='failed'?'Team finished. Checkers still not happy':'Team finished. Nobody checked it'
}
const TEAMTINT=t=>t.phase==='stopped'||t.verdict==='failed'?TINT.stuck:t.phase==='done'&&t.verdict==='passed'?TINT.ready:t.phase==='done'?TINT.queued:TINT.working
const drawWall=r=>G.mode==='live'&&!r.project.workers.length?r.screen.set(r.project.vacancy?'Open office':'Shut project down',r.project.vacancy?'Click to name this office':'Click to review',r.css):paintWall(r.screen,r,{tour:G.mode==='tour',feed:feedOf(r.project).slice(0,8),teamLine:teamLine(r.project.team),teamTint:r.project.team&&TEAMTINT(r.project.team),outLine:outLine(r.project)})
// Who has run out, for a room where it matters
export const outLine=p=>['claude','codex'].filter(k=>G.out?.[k]&&p.workers.some(w=>w.tool===k||w.cover&&k==='codex')).map(k=>G.out[k].words).join(' ')
function paint(){
 const B=G.building;if(!B)return
 for(const r of B.rooms){r.title.set(r.name,'',r.css);for(const s of r.blades)s.set(r.kind==='hr'?'HR':r.name.split(' ')[0],'',r.css);if(r.screen&&r.kind==='team')drawWall(r);if(r.kind==='meeting'&&!r.screen.smashed)r.screen.set(G.meeting?G.meeting.project.name:'Call a meeting',G.meeting?G.meeting.line||'Pick a question for the team':'Bring in up to four people',r.css);if(r.kind==='hr')GRIM?r.tally.set('0 complaints',G.hits+' shredded today',r.css):r.tally.set(G.hits+(G.hits===1?' complaint':' complaints'),'about you, so far',r.css)}
 for(const D of B.desks){const w=D.worker,P=G.people.get(w.id);D.sign.set(w.name+(jobName(w)?' · '+jobName(w):''),w.state==='idle'?'Free':covering(w)||w.title,D.room.css);D.sign.key&&0;paintScreen(D.monitor,w,D.room)}
 for(const D of B.vacant){D.sign.set('Free desk',D.room.project?.vacancy?'Open office':G.mode==='live'?'Hire someone':'',D.room.css);const m=D.monitor;if(m.key!=='off'&&!m.smashed){m.key='off';m.c.fillStyle='#0b0f17';m.c.fillRect(0,0,m.c.canvas.width,m.c.canvas.height);m.t.needsUpdate=true}}
 B.logo.set(officeName().toUpperCase(),G.mode==='tour'?'Tour mode':`${G.projects.reduce((a,p)=>a+p.workers.length,0)} staff, ${G.projects.length} ${G.projects.length===1?'project':'projects'}`)
 B.boardSign.set('Directory',touch?'Tap to open':'Press Tab')
 const east=B.rooms.filter(r=>r.kind==='team').map(r=>r.name);B.way?.forEach((s,i)=>s.set(i%2?'Lobby   →':(B.rooms.filter(r=>r.x>-9+7+10*(i>>1)).slice(0,2).map(r=>r.name).join('  ·  ')||'Way out')+'   →'))
}

// who sits where
const loading=new Set
function dismiss(id){const P=G.people.get(id);if(!P)return;G.phys?.dropPerson(P);P.zzz?.removeFromParent();P.zzz?.material.dispose();P.root.removeFromParent();P.mixer.stopAllAction();P.root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose()});G.people.delete(id)}
function placeFor(w,D){
 if(G.meeting?.ids.includes(w.id)){const s=G.building.rooms.find(r=>r.kind==='meeting').seats[G.meeting.ids.indexOf(w.id)];return {key:'m'+G.meeting.ids.indexOf(w.id),parent:s.g,prop:s.prop,mode:'table',room:'meeting'}}
 if(w.state==='idle'){const free=G.projects.flatMap(p=>p.workers).filter(q=>q.state==='idle').findIndex(q=>q.id===w.id),L=G.building.rooms.find(r=>r.kind==='lounge');if(L.seats[free])return {key:'l'+free,parent:L.seats[free].g,prop:L.seats[free].prop,mode:'chair'}}
 return {key:'d',parent:D.seat,mode:'desk'}
}
const wp=new V
function staff(){
 const B=G.building,max=G.level===2?16:G.level===1?12:7,want=[];let fresh=G.booted?2:99
 for(const D of B.desks){const w=D.worker,pl=placeFor(w,D);pl.parent.getWorldPosition(wp);const d=wp.distanceTo(cam.position),z=zone(cam.position),r=zone(wp);const seen=r===z||r.ready&&(r.sees||G.people.has(w.id));want.push([w,D,pl,d-(r===z?6:0)-(r.sees?3:0),seen&&d<(z==='hall'?26:17)])}
 want.sort((a,b)=>a[3]-b[3]);const keep=new Set(want.filter(q=>q[4]).slice(0,max).map(q=>q[0].id))
 for(const [id,P] of G.people)if(!keep.has(id)&&!P.rag&&!P.act)dismiss(id)
 for(const [w,D,pl] of want){
  if(!keep.has(w.id))continue;let P=G.people.get(w.id)
  if(!P){
   if(loading.has(w.model))continue;const m=ready[w.model];if(!m){loading.add(w.model);loadModel(w.model).then(g=>G.booted?meet(g):g).then(g=>{ready[w.model]=g;loading.delete(w.model)});continue}if(!m.sent){m.sent=true;skins(m)}if(G.booted&&skinQueue.length)continue;if(fresh--<=0)continue
   P=new Person(m,w.sex,w.seed);P.worker=w;P.desk=D;G.people.set(w.id,P);G.phys?.addPerson(P)
  }
  P.worker=w;P.desk=D
  if(!P.act&&!P.rag&&P.placeKey!==pl.key){P.placeKey=pl.key;pl.parent.add(P.root);P.root.position.set(0,0,0);P.root.rotation.set(0,0,0);P.keyboard=pl.mode==='desk'?D.keyboard:null;P.seatProp=pl.mode==='desk'?D.chairProp:pl.prop;settle(P)}
  else if(!P.act&&!P.rag&&!P.gestureEnd)settle(P)
 }
}
const ready={},skinQueue=[]
// Clothes and faces go to the graphics card ahead of time, one picture a frame, so nobody freezes the office by walking into view.
function skins(g){(g.scene||g).traverse(o=>{for(const m of [].concat(o.material||[]))for(const k in m)if(m[k]?.isTexture&&!skinQueue.includes(m[k]))skinQueue.push(m[k])})}
function warmSkins(all){do{const t=skinQueue.shift();if(!t)return;renderer.initTexture(t)}while(all)}
function settle(P){const k=P.placeKey,busy=P.worker.state==='working';P.atTable=k!=='d'?k[0]==='m':true;if(k==='d')P.sit(busy);else if(k[0]==='m'){P.typeGoal=0;P.mode='sit';P.play('sit_table_idle_neutral_01')}else{P.typeGoal=0;P.mode='chair';P.play('sit_chair_idle_neutral_01')}
 if(GRIM){const doze=k==='d'&&['done','idle','stopped'].includes(P.worker.state);P.slouch=1;P.dozer=doze;if(doze)P.typeGoal=1}}

// ---------- moving about ----------
const keys={},joy=[0,0];let yaw=-PI/2,pitch=0,stepDist=0,running=false,shake=0
export function pose(x,z,y,p=0){if(drive)getOut(true);if(nick){nick=null;arms.job=null;ui.thought('');keyhole(null)}cam.position.set(x,1.62,z);yaw=y;pitch=p;since=1;G.phys?.drop();G.phys?.place(x,z)}
function free(x,z,r=.26){return !G.building.solid.some(s=>x>s[0]-r&&x<s[1]+r&&z>s[2]-r&&z<s[3]+r)}
function zone(p){if(outside&&p.x<WX-.15)return 'out';if(p.x<-9.1)return 'lobby';if(Math.abs(p.z)<1.6)return 'hall';for(const r of G.building.rooms)if(Math.abs(p.x-r.x)<r.w/2&&(p.z-r.z)*(r.flip?1:-1)>0)return r;return 'hall'}
export function visit(r){const s=r.flip?1:-1;$('fade').style.opacity=1;setTimeout(()=>{pose(r.x,r.z+s*1.1,r.flip?PI:0,-.03);$('fade').style.opacity=0},180)}
export const hasOutside=()=>!!outside
export function visitOutside(){$('fade').style.opacity=1;setTimeout(()=>{pose(FX-1.7,0,PI/2,0);$('fade').style.opacity=0},180)}
export function visitWorker(id){const D=G.building.desks.find(q=>q.worker.id===id),P=G.people.get(id);if(!D)return;const at=D.frame.localToWorld(new V(-.75,0,1.7)),to=D.frame.localToWorld(new V(0,0,.2));$('fade').style.opacity=1;setTimeout(()=>{pose(at.x,at.z,Math.atan2(at.x-to.x,at.z-to.z),-.1);$('fade').style.opacity=0},180)}
const typing=()=>/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)
const locked=()=>document.pointerLockElement===view
// A hidden test browser must not ask: it would take hold of the real mouse on this PC. Dragging looks round there instead
export const lock=sure=>{if(!touch&&!navigator.webdriver&&!ui.open()&&(sure||!nick?.reply||nick.answer))try{const p=view.requestPointerLock();p?.catch?.(()=>{})}catch{}}
// the browser can grant the mouse a moment late. If a panel has opened since, hand it straight back.
document.addEventListener('pointerlockchange',()=>{if(locked()&&ui.open())document.exitPointerLock()})
export const unlock=()=>{if(locked())document.exitPointerLock();for(const k in keys)keys[k]=false}
addEventListener('keydown',e=>{
 if(typing()){if(e.key==='Escape')document.activeElement.blur();return}
 const k=e.key.toLowerCase()
 if(k==='tab'){e.preventDefault();if(nick)return;return ui.open()==='directory'?ui.close():ui.directory()}
 if(k==='escape'&&ui.open())return ui.close()
 if(ui.open())return
 if(nick){if(nick.reply)if(k==='e'||k==='enter'||k==='y')nick.reply('go');else if(k==='q'||k==='n'||k==='escape')nick.reply('no');return}
 if(k==='b'){if(!e.repeat){wake();answerBell()}return}
 if(drive){wake();if(k==='e'||k==='enter')return use();if(k==='m')return ui.menu();if(k==='h'&&!e.repeat)return toot();if(k==='c'&&!e.repeat)return swapCam();if(k==='f'&&!e.repeat)return fixCar();if(k===' '||k.startsWith('arrow'))e.preventDefault();keys[k]=true;return}
 wake();if(k==='e'||k==='enter')return use();if(k==='m')return ui.menu();if(k===' '){e.preventDefault();jump=clock+.13;return}if(k==='f'){if(!e.repeat)swing();return}if(k==='g'&&!e.repeat)return grab(true);if(k==='t'&&!e.repeat)return tidyUp()
 if(k==='q')return hold('fists');if('12345'.includes(k)&&G.owned.has(Object.keys(WEAPONS)[k-1]))return hold(Object.keys(WEAPONS)[k-1]);keys[k]=true
})
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;if(e.key.toLowerCase()==='f')release()});addEventListener('blur',()=>{release();for(const k in inp)inp[k]=0;for(const k in keys)keys[k]=false;joy[0]=joy[1]=0})
G.owned=new Set(['fists'])
export function hold(k,quiet){if(nick||drive)return;G.item=k;G.owned.add(k);if(!quiet){arms.hold(k);sfx.pick()}$('held').innerHTML='';const b=document.createElement('b');b.textContent=WEAPONS[k].name;$('held').append(b,k==='fists'?'Click to punch, hold for a flurry':(k==='horn'?'Click to blast':'Click to swing')+', Q to put away')}
const look=(x,y)=>{if(nick)return;if(drive)return drive.look(x,-y);yaw-=x;pitch=T.MathUtils.clamp(pitch-y,-1.4,1.35)}
let drag=null,jump=0,vault=null
// mousedown, not pointerdown: a second button pressed while the first is down never sends a pointerdown
view.addEventListener('mousedown',e=>{
 if(touching)return;wake();if(ui.open()){ui.close();return}
 if(e.button===2){grab();return}if(e.button)return
 if(locked()||G.phys?.held)swing();if(!locked()){drag={x:e.clientX,y:e.clientY,m:0,mouse:true};lock()}
})
let touching=false
view.addEventListener('pointerdown',e=>{
 touching=e.pointerType!=='mouse';if(!touching)return
 wake();if(ui.open()){ui.close();return}
 if(!drag){drag={x:e.clientX,y:e.clientY,id:e.pointerId,m:0};view.setPointerCapture(e.pointerId)}
})
const mine=e=>drag&&(drag.mouse?e.pointerType==='mouse':drag.id===e.pointerId)
view.addEventListener('pointermove',e=>{if(locked()){if(Math.abs(e.movementX)<400)look(e.movementX*.0021,e.movementY*.0021);return}if(mine(e)){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.m+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;const k=drag.mouse?.0042:.0062;look(dx*k,dy*k)}})
addEventListener('mouseup',e=>{if(e.button===0&&!touching)release();if(e.button===2&&!touching)letGo()})
const drop=e=>{if(mine(e)){if(!drag.mouse&&drag.m<9&&!drive){pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);const h=aim(pointer);if(h)use(h)}drag=null}};view.addEventListener('pointerup',drop);view.addEventListener('pointercancel',()=>drag=null);view.addEventListener('contextmenu',e=>e.preventDefault())
const stick=$('stick'),knob=stick.firstElementChild,setStick=e=>{const b=stick.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2,l=Math.max(42,Math.hypot(x,y));joy[0]=x/l;joy[1]=y/l;knob.style.transform=`translate(${joy[0]*34}px,${joy[1]*34}px)`}
stick.addEventListener('pointerdown',e=>{wake();stick.setPointerCapture(e.pointerId);setStick(e)});stick.addEventListener('pointermove',e=>{if(stick.hasPointerCapture(e.pointerId))setStick(e)});stick.addEventListener('lostpointercapture',()=>{joy[0]=joy[1]=0;knob.style.transform=''})
$('grab').addEventListener('pointerdown',e=>{e.preventDefault();wake();grab(true)});$('jump').addEventListener('pointerdown',e=>{e.preventDefault();wake();jump=clock+.13})
$('act').addEventListener('pointerdown',e=>{e.preventDefault();wake();use()});$('hit').addEventListener('pointerdown',e=>{e.preventDefault();wake();swing()});for(const n of ['pointerup','pointercancel','pointerleave'])$('hit').addEventListener(n,release)

// ---------- using things ----------
const ray=new T.Raycaster,pointer=new T.Vector2
function sees(a,b,low=1.2){ // walls and glass stop you, desks do not
 const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.08);for(let i=1;i<n;i++){const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n;for(const s of G.building.solid)if(s[4]>2.5&&!(s[5]&&s[1]-s[0]<2.4&&s[3]-s[2]>1)&&x>s[0]&&x<s[1]&&z>s[2]&&z<s[3])return false}return true
}
function aim(p){ray.setFromCamera(p||pointer.set(0,0),cam);ray.far=3.6;const h=ray.intersectObjects(G.building.hot,false)[0];if(!h||!sees(cam.position,h.point))return null;return h.object.userData}
const ownerOf=c=>{const i=outside.cars.indexOf(c),all=G.projects.flatMap(p=>p.workers);if(all[i])return {w:all[i],name:all[i].name};const busy=new Set(all.map(w=>w.name)),rest=[...NAMES.f,...NAMES.m].filter(n=>!busy.has(n));return {name:rest[(i*5)%rest.length]}}
function carHere(){if(!outside||nick||drive||G.phys?.held||cam.position.x>FX||cam.position.y>1.9)return null;cam.getWorldDirection(f1);return outside.beside(cam.position,f1.setY(0).normalize())}
function tipFor(u){if(!u)return '';if(u.act==='desk'){const w=u.desk.worker;return [w.name,LABEL[w.state],w.state!=='idle'&&w.title,w.state==='working'&&nowOf(w)].filter(Boolean).join(' \u00b7 ')}return u.tip}
function use(u=aim()){
 if(drive){drive.leaving=true;return}if(nick)return;if(!u){const c=carHere();if(c)return nickCar(c);return grab(true)}
 if(u.act==='desk'){const P=G.people.get(u.desk.worker.id);ui.worker(u.desk.worker.id);return tellBusy(u.desk.worker)}

 if(u.room?.project?.vacancy)return ui.openRoom()
 if(u.act==='hire')return G.mode==='live'?ui.hire(u.room.project):note('On your real projects, this is where you hire someone')
 if(u.act==='launch')return ui.board(u.room.project);if(u.act==='meeting')return ui.meeting();if(u.act==='directory')return ui.directory()
 if(u.act==='take')return hold(G.item===u.item?'fists':u.item)
 if(u.act==='coffee'){const c=G.building.coffee?.prop;if(G.phys&&c&&(c.tween||G.phys.moved(c)>.12))return note('No coffee until the machine is back');sfx.pour();G.coffee=clock+45;return note(GRIM?'Coffee for the boss. Theirs is £6 a cup, out of their wages.':'Coffee. You walk a bit quicker for a while.')}
 if(u.act==='hr')return hrTalk()
}
// ---------- borrowing a car ----------
let nick=null;const said=new Map,fresh=(k,a)=>{let b=said.get(k);if(!b?.length){const was=b?.last;said.set(k,b=a.map((_,i)=>i).sort(()=>Math.random()-.5));if(a.length>1&&b.at(-1)===was)b.unshift(b.pop())}return a[b.last=b.pop()]} // every line gets a turn before any comes round again
export const next=a=>fresh(a,a)
const lines=(a,o)=>{let t=next(a);while(!o?.name&&t.includes('{n}'))t=next(a);return t.replaceAll('{n}',o?.name)}
function boss(t,wait=0){floor.forget('boss');return say('boss',t,{wait})} // your own voice. Only the last thing you meant to say waits
function ask(N){ // it is his call
  const go=k=>{if(nick!==N||N.answer)return;N.answer=k;if(!touch)lock(true)};N.reply=go;if(locked())document.exitPointerLock();for(const k in keys)keys[k]=false
  const q=next(QUESTION);ui.thought(q,[[pad.used?'A':'E','Go for it',()=>go('go')],[pad.used?'B':'Q','No, I have morals',()=>go('no')]]);boss(q,8)
}
// ---------- driving it ----------
let drive=null;const inp={left:0,right:0,gas:0,brake:0}
function getIn(c,o){
 nick=null;arms.job=null;keyhole(null);ui.thought('');vault=null;release();drive=new Drive(c,G.phys,outside,{crash:bump,mode:camMode});drive.o=o;drive.since=clock;frameOf(c);bits??=new Bits(scene,(x,z)=>outside.floor(x,z));smoke??=new Smoke(scene);smoke.puff(new V(c.x,.9,c.z),new V,.02,0,.02,.4);bits.warm(new V(c.x,.9,c.z));for(const q of c.lights)q.material=outside.flash;setTimeout(()=>{if(!(c.alarm>0))for(const q of c.lights)q.material=MATS.o_optics},220);drive.next=clock+13;G.map=null;arms.root.visible=false;for(const k in inp)inp[k]=0;document.body.classList.add('driving');sfx.clunk();if(c.wreck?.dead){document.body.classList.add('dead');sfx.starter()}else sfx.engine(true)
 setTimeout(()=>$('fade').style.opacity=0,60);if(c.cover)boss(lines(BLIND,o),3);else setTimeout(()=>drive&&boss(lines(AWAY,o),3),900)
 if(Math.random()<.35)outside.ring(c,sfx);if(o.w)setTimeout(()=>drive&&say(o.w.id,lines(TAKEN,o),{wait:20}),4600);setTimeout(()=>hrCome('stolen'),6500);G.stolen=(G.stolen||0)+1
}
let bits=null,smoke=null,camMode='chase';try{camMode=localStorage.getItem('obskyra.cam')==='hood'?'hood':'chase'}catch{}
function swapCam(){if(!drive)return;camMode=drive.swap();try{localStorage.setItem('obskyra.cam',camMode)}catch{}}
const frameOf=c=>c.wreck??=new Wreck(c),mc=new T.Matrix4
function crumple(c,d,k,depth,boxes){ // d: which way it was going, in the world
 const w=frameOf(c);c.c.updateMatrixWorld(true);mc.makeRotationY(c.c.rotation.y).setPosition(c.x,0,c.z);const y=c.c.rotation.y,l=new V(d.x*Math.cos(y)-d.z*Math.sin(y),0,d.x*Math.sin(y)+d.z*Math.cos(y));w.hit(l,k,depth,boxes.map(b=>({half:b.half,m:b.m.clone().multiply(mc)})));w.busy=true;c.away=true
 if(drive?.c===c){
  const D=drive
  if(!D.rewind||D.t-D.lastCrash>1.2){D.rewind=D.trail.slice();D.impact=D.t}
  D.lastCrash=D.t
 }
 const f=Math.max(0,l.z*c.front);w.harm+=depth*(.24+.96*f) // the engine is at the front
}
function die(c){const w=c.wreck;w.dead=true;w.deadAt=clock;w.smoke=0;if(drive?.c===c){sfx.engine(false);sfx.stall();document.body.classList.add('dead');drive.next=clock+14;setTimeout(()=>drive?.c===c&&boss(lines(DEAD,drive.o),6),900)}}
function recoverySpot(c,path,exact,trail){
 const [x,z,a]=c.home
 // Prefer earlier points on the same route. Keep the original parking
 // place and recent clear positions as last resorts if the route is blocked.
 return [exact,...path.filter(p=>p.t<exact.t).reverse(),{x,z,a,t:exact.t},...trail].find(p=>G.phys.clearCar(c,p))
}
function fixCar(){
 const D=drive,c=D?.c;if(!c||D.replay)return
 const path=D.rewind||D.trail,end=D.rewind?D.impact:D.t
 const exact=D.sample(path,end-1)
 const target=recoverySpot(c,path,exact,D.trail)
 if(!target)return note('No clear spot to recover the car')
 D.replay={path,end:path.at(-1).t,target,time:0}
 c.wreck?.mend();frameOf(c);c.ax=c.az=c.vx=c.vz=0
 c.body.rotation.set(0,0,0);D.want=D.crush=null;D.v=D.w=0
 G.phys.cars.get(c).b.setEnabled(false)
 bits?.clear();smoke?.clear();sfx.engine(false)
}
function rewindCar(D,dt){
 const c=D.c,r=D.replay
 r.time=1-r.time-dt<1e-9?1:r.time+dt
 let target=D.sample(r.path,r.end+(r.target.t-r.end)*r.time)
 if(r.time===1){
  target=r.target
  if(!G.phys.clearCar(c,target)){
   const older=recoverySpot(c,r.path,target,D.trail)
   if(!older){
    note('Waiting for a clear recovery spot')
    return cam.position.y
   }
   target=older
  }
 }
 c.x=target.x;c.z=target.z
 const y=outside.floor(c.x,c.z)
 c.c.position.set(c.x,y,c.z);c.c.rotation.set(0,target.a,0,'YXZ');c.body.rotation.set(0,0,0)
 for(const w of c.wheel||[])w.hub.rotation.set(0,0,0)
 const heading=target.a+(c.front<0?PI:0)
 yaw=heading+PI;pitch=-.18
 cam.position.x=c.x+Math.sin(yaw)*5;cam.position.z=c.z+Math.cos(yaw)*5
 if(r.time<1)return y+2
 D.replay=null;G.phys.cars.get(c).b.setEnabled(true)
 G.phys.take(c);outside.block(c,false);G.map=null
 Object.assign(D,{a:heading,view:heading,v:0,w:0,steer:0,accel:0,y1:y,y2:y,ey:null,rewind:null,trail:[{...target,t:D.t-1},{...target,t:D.t}],leaving:false})
 drive.want=null;drive.crush=null;drive.calm=drive.t+.8;drive.cut=0;document.body.classList.remove('dead');bits?.clear();smoke?.clear();sfx.ding();sfx.engine(true);c.c.updateMatrixWorld(true);return y+2
}
let getReady=0
function wrecks(dt){ // every bent car: the bending, the bits and the smoke
 if(!outside||!G.phys)return;bits??=new Bits(scene,(x,z)=>outside.floor(x,z));smoke??=new Smoke(scene)
 G.phys.slide(dt,c=>outside.block(c,false),c=>{outside.block(c,true);c.away=true;G.map=null})
 for(const c of outside.cars){const w=c.wreck;if(!w?.on)continue
  if(w.busy){w.busy=w.step(dt);G.phys.fitCar(c);c.c.updateMatrixWorld(true);const o=w.breaks(),b=drive?.c===c?drive.want||{x:0,z:0}:G.phys.cars.get(c).b.linvel(),col=new T.Color
   const go=(p,s)=>{const q=c.body.localToWorld(p.clone()),out=q.clone().sub(m3.set(c.x,q.y-.5,c.z)).normalize();return [q,new V(b.x*.6+out.x*s*(.4+Math.random())+(Math.random()-.5)*1.4,.6+Math.random()*2.2,b.z*.6+out.z*s*(.4+Math.random())+(Math.random()-.5)*1.4)]}
   if(o.glass.length){sfx.smash(o.glass.length>50);for(const p of o.glass){const [q,u]=go(p,1.5);bits.throw(q,u,.012+Math.random()*.028,col.setHSL(.5,.18,.62+Math.random()*.25),.5)}}
   for(const p of o.parts){const [q,u]=go(p.at,2.4);p.g.computeBoundingBox();bits.part(p.g,w.shell.mesh.material,q,c.c.getWorldQuaternion(new T.Quaternion),u)}
   if(w.fresh&&w.t>.05){w.fresh=false;const n=Math.min(26,w.k*2.4|0);for(let i=0;i<n;i++){const [q,u]=go(new V(w.d.x*c.W+(Math.random()-.5)*c.W*1.2*Math.abs(w.d.z),.3+Math.random()*.5,w.d.z*c.L*.94+(Math.random()-.5)*c.L*Math.abs(w.d.x)),2);bits.throw(q,u,.02+Math.random()*.045,col.setHSL(0,0,Math.random()<.6?.05:.35),1.2)}}
  }
  // the engine: steam first, then dark smoke, then it gives up. Driving it hurt cooks it
  const mine=drive?.c===c;if(!w.dead&&w.harm>.55&&mine)w.harm+=dt*(.007+.02*Math.abs(drive.v)/TOP);if(!w.dead&&!w.busy&&w.harm>=1)die(c)
  if(w.harm>.22){const age=w.dead?clock-w.deadAt:0,far=Math.hypot(cam.position.x-c.x,cam.position.z-c.z),heavy=w.dead?Math.max(.22,1-age/26):T.MathUtils.clamp((w.harm-.22)/.78,0,1),dark=w.dead?.16+.62*Math.max(0,1-age/24):Math.max(0,w.harm-.5)*.5;w.smoke=(w.smoke||0)-dt
   if(w.smoke<=0&&far<55){w.smoke=(w.dead?.034+.05*Math.min(1,age/26):.15-.1*heavy)*(.8+Math.random()*.4);const q=new V((Math.random()-.5)*c.W*(.5+.7*heavy),c.hi*.56,c.L*(.56+Math.random()*.32)*c.front);q.add(w.shift(q.x,q.y,q.z));c.body.localToWorld(q);const b=mine?drive.want||{x:0,z:0}:{x:0,z:0};smoke.puff(q,new V(b.x*.45+(Math.random()-.5)*.35,.7+Math.random()*.55+heavy*.35,b.z*.45+(Math.random()-.5)*.35),.2+.16*heavy,dark,.3+.42*heavy,1.6+1.5*heavy)}}
 }
 if(drive&&!G.skipDraw&&clock>getReady){const c=outside.cars.filter(c=>!c.wreck).sort((a,b)=>Math.hypot(a.x-drive.c.x,a.z-drive.c.z)-Math.hypot(b.x-drive.c.x,b.z-drive.c.z))[0];if(c){frameOf(c);getReady=clock+(clock-drive.since<.9||Math.abs(drive.v)<.3?0:.6)}}
 bits.step(dt);smoke.step(dt,cam.position)
}
const m3=new V
function bump(k,other,d){ // into a wall, a fence or somebody else's car
 {const c=drive.c,all=G.phys.facing(c),depth=crushOf(k);if(depth>.01&&all.length){const hitCar=all.find(b=>b.car)?.car,part=hitCar?.65:1
   if(hitCar){const mine=G.phys.boxesOf(c);crumple(hitCar,d.clone().negate(),k,depth*.75,mine);const y=(hitCar.x-c.x)*d.z-(hitCar.z-c.z)*d.x;G.phys.shove(hitCar,d.x*k*.42,d.z*k*.42,T.MathUtils.clamp(-y*k*.12,-1.6,1.6))}
   crumple(c,d,k,depth*part,all);const arm=c.wreck.arm,inertia=(c.L*c.L+c.W*c.W)/3
   drive.smash(d,k,depth*part,T.MathUtils.clamp(.45*k*arm/(inertia+arm*arm),-1.9,1.9));kick=-Math.min(.09,k*.007)}}
 sfx.crash(k);shake=Math.max(shake,Math.min(.045,k*.0045));const c=drive.c;c.vx+=(Math.random()-.5)*k*.12;c.vz+=(Math.random()-.5)*k*.12;if(G.phys){G.phys.bill+=Math.round(k*k*7);bill()}
 if(other){other.vz+=(Math.random()<.5?-1:1)*k*.14;other.vx+=(Math.random()-.5)*k*.1;if(k>3)outside.ring(other,sfx)}if(k>5)outside.ring(c,sfx);if(k>2.6&&clock>(drive.hush||0)){drive.hush=clock+5.5;drive.next=Math.max(drive.next,clock+9);boss(lines(CRASH,drive.o),1.5)}
}
function getOut(force){ // on his own side if there is room, otherwise wherever there is
 if(drive.replay){if(!force)return false;rewindCar(drive,1);if(drive.replay)return false}
 const D=drive,c=D.c,a=c.c.rotation.y,C=Math.cos(a),S=Math.sin(a),spots=[];for(const [u,v] of [[c.front*-1*(c.W+.6),0],[c.front*(c.W+.6),0],[c.front*-1*(c.W+.45),-c.L*.6*c.front],[c.front*(c.W+.45),-c.L*.6*c.front],[0,-c.front*(c.L+.55)],[0,c.front*(c.L+.55)]])spots.push([c.x+u*C+v*S,c.z-u*S+v*C])
 const ok=spots.find(([x,z])=>free(x,z,.24)&&x>-51&&x<FX-.3&&Math.abs(z)<25.6);if(!ok&&!force){D.leaving=false;note('No room to open the doors here');return false}
 D.park();drive=null;G.map=null;arms.root.visible=true;document.body.classList.remove('driving','dead');ui.dash('');sfx.engine(false);sfx.clunk();hold(G.item,true);if(!force){const [x,z]=ok;G.phys.place(x,z,ground(x,z));cam.position.set(x,ground(x,z)+1.62,z);yaw=Math.atan2(x-c.x,z-c.z);pitch=-.15;boss(lines(GOTOUT,D.o),3)}return true
}
function stepDrive(dt){
 const D=drive,c=D.c,busy=ui.open(),K=k=>keys[k]?1:0;if(pad.hit.y||pad.hit.b)D.leaving=true;if(pad.hit.x)toot();if(pad.hit.rb||pad.hit.view)swapCam();if(pad.hit.lb)fixCar()
 if(D.replay)return rewindCar(D,dt)
 const gas=Math.max(K('w'),K('arrowup'),inp.gas,pad.rt),brake=Math.max(K('s'),K('arrowdown'),inp.brake,pad.lt),steer=T.MathUtils.clamp(K('d')+K('arrowright')+inp.right-K('a')-K('arrowleft')-inp.left+(pad.lx||0)+(pad.down.right?1:0)-(pad.down.left?1:0),-1,1),hand=K(' ')||pad.down.a?1:0
 if(pad.rx||pad.ry)D.look(pad.rx*dt*2.6,pad.ry*dt*1.6);const stop=busy||D.leaving,p=D.step(dt,stop?{hand:1,steer:0,gas:Math.abs(D.v)<.4?0:D.v<0?.6:0,brake:D.v>.4?1:0}:{gas,brake,steer,hand});yaw=D.yaw;pitch=D.pitch;cam.position.x=p.x;cam.position.z=p.z
 const wr=c.wreck,dead=!!wr?.dead;if(dead&&!stop){if(gas>.3&&!D.tried){D.tried=true;sfx.starter();c.vx+=.12;shake=Math.max(shake,.004)}else if(gas<.1)D.tried=false}
 if(!dead&&D.cut>0&&!D.coughed){D.coughed=true;if(gas>.1)sfx.cough();c.vx+=.1*c.front;if(!wr.told&&wr.harm>.45){wr.told=true;if(clock>(D.hush||0)-3)boss(lines(COUGH,D.o))}}else if(!(D.cut>0))D.coughed=false
 const f=Math.abs(D.v)/TOP;if(!dead)sfx.engine(true,stop?0:Math.min(1,(f*3.2)%1*.55+f*.45+gas*.12)*(D.cut>0?.25:1),stop||D.cut>0?0:gas,D.slip);if(frames%6===0)ui.dash(dead?'Engine dead':Math.round(Math.abs(D.v)*2.237)+' mph',dead?pad.used?'LB fix it, Y get out':'F to fix it, E to get out':pad.used?'RT gas, LT brake, A handbrake, X horn, RB camera, Y get out':'WASD to drive, Space handbrake, H horn, C camera, E get out')
 if(!stop&&clock>D.next){D.next=clock+15+Math.random()*12;if(!$('sub').textContent)boss(lines(c.cover?BLIND:DRIVING,D.o))}
 // HR in the road
 if(hr.P&&!hr.P.rag&&hr.state!=='desk'&&hr.state!=='down'&&hr.state!=='rise'&&hr.state!=='up'&&hr.P.root.parent===scene){const R=hr.P.root.position;if(outside.near(c,R).d<.28&&Math.abs(D.v)>.7){const s=Math.sign(D.v),v=new V(Math.sin(D.a)*s,0,Math.cos(D.a)*s);sfx.thud();sfx.crash(2);hr.ran=true;hrDown(v,Math.min(4.6,1.6+Math.abs(D.v)*.3),2.2+Math.min(2,Math.abs(D.v)*.16));addHit()}}
 if(D.leaving&&Math.abs(D.v)<.35){if(getOut())return cam.position.y}
 return p.y
}
const toot=()=>{sfx.toot();if(hr.P?.root.visible&&hr.state!=='desk'&&hr.P.root.position.distanceTo(cam.position)<12)hr.P.startle(.9)}
for(const b of document.querySelectorAll('#wheel button,#pedals button,#extras button')){const k=b.dataset.k,off=()=>{b.classList.remove('on');if(k in inp)inp[k]=0};b.addEventListener('pointerdown',e=>{e.preventDefault();wake();b.classList.add('on');if(k in inp)inp[k]=1;else if(drive){if(k==='out')drive.leaving=true;else if(k==='cam')swapCam();else if(k==='fix')fixCar();else toot()}});for(const n of ['pointerup','pointercancel','pointerleave'])b.addEventListener(n,off);b.addEventListener('contextmenu',e=>e.preventDefault())}
function nickCar(c){
 if(!G.phys)return note('The cars need the physics, and that did not start');if(c.open){const o=ownerOf(c);$('fade').style.opacity=1;return getIn(c,o)}
 const L=outside.lock(c,cam.position,(x,z)=>free(x,z,.2));if(!L)return note('There is no room to get at the door')
 release();const o=ownerOf(c),f=nav().find(cam.position,L);keyhole(c.cover?null:L);nick={c,L,o,path:f.path,stage:'walk',t:0,y0:cam.position.y};if(arms.combo)arms.combo=null;G.nicked=(G.nicked||0)+1
}
let hole;function keyhole(L){ // a plain round lock with a slot in it, on the handle he is working on
 if(!hole){hole=new T.Group;const add=(g,c,z,m)=>{const q=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.3,metalness:m,fog:false,envMap:outside.env}));q.position.z=z;hole.add(q)};add(new T.CylinderGeometry(.0125,.0135,.005,28).rotateX(PI/2),0xb9bdc2,.0015,.9);add(new T.CylinderGeometry(.0085,.0085,.001,24).rotateX(PI/2),0x777b80,.0046,.8);add(new T.BoxGeometry(.0028,.011,.001),0x08090a,.0052,0);scene.add(hole)}
 hole.visible=!!L;if(L){hole.position.copy(L.at);hole.lookAt(wp.copy(L.at).add(L.n))}
}
const swerve=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
function stepNick(dt){ // moves you, and gives back how high your eyes are
 const N=nick,p=cam.position,{at}=N.L,ss=T.MathUtils.smoothstep,line=a=>lines(a,N.o),face=k=>{yaw=swerve(yaw,Math.atan2(p.x-at.x,p.z-at.z),k);pitch+=(Math.atan2(at.y-p.y,Math.hypot(at.x-p.x,at.z-p.z))-pitch)*k},low=ground(N.L.x,N.L.z)+.98,tall=ground(p.x,p.z)+1.62;N.t+=dt;let eye=tall
 if(N.stage==='walk'){let go=2.9*dt;while(go>0&&N.path.length){const n=N.path[0],d=Math.hypot(n.x-p.x,n.z-p.z);if(d<=go){p.x=n.x;p.z=n.z;go-=d;N.path.shift()}else{p.x+=(n.x-p.x)/d*go;p.z+=(n.z-p.z)/d*go;go=0}}
  stepDist+=2.9*dt;if(stepDist>.82){stepDist=0;sfx.step()}yaw=swerve(yaw,Math.atan2(p.x-at.x,p.z-at.z),Math.min(1,dt*6));eye=N.y0+=(tall-N.y0)*Math.min(1,dt*8);if(!N.path.length||N.t>6){N.stage='down';N.t=0;N.from=[p.x,p.z];N.y0=eye;N.says=boss(line(N.c.cover?COVER:N.c.alarm>0?RINGING:START),4)}
 }else if(N.stage==='down'){const u=ss(N.t,0,.75);p.x=N.from[0]+(N.L.x-N.from[0])*u;p.z=N.from[1]+(N.L.z-N.from[1])*u;eye=N.y0+(low-N.y0)*u;p.y=eye;face(Math.min(1,dt*7+u*.2));if(N.t>.7){N.stage='pick';N.t=0;arms.job={t:0};N.pins=[1.95,2.35,2.6,3.05,3.4];sfx.pick()}}
 else if(N.stage==='pick'){const J=arms.job;J.t=N.t;p.y=eye=low+Math.sin(clock*1.7)*.004;face(Math.min(1,dt*9));if(N.pins[0]<N.t){N.pins.shift();sfx.pin(N.pins.length?1:1.5)}
  if(!J.still&&N.t>Math.max(3.7,N.says-.2)){J.still=true;ask(N)}
  if(J.still&&!J.off&&N.answer){ui.thought('');J.off=N.t;sfx.pick();if(N.answer==='go'){N.c.open=true;sfx.clunk();N.says=boss(line(GO),3)}else N.says=boss(line(BACK),4)}
  if(J.off&&N.answer==='go'){if(N.t>J.off+.55)$('fade').style.opacity=1;if(N.t>J.off+.85){getIn(N.c,N.o);return cam.position.y}}
  else if(J.off&&N.t>J.off+.5){arms.job=null;N.stage='up';N.t=0;const {x,z}=N.L.n;N.from=[p.x,p.z];N.to=[[x*.55,z*.55],[x*.3,z*.3],[x*.12-z*.7,z*.12+x*.7],[x*.12+z*.7,z*.12-x*.7]].map(q=>[p.x+q[0],p.z+q[1]]).find(q=>free(q[0],q[1],.21))||N.from;N.y0=low;sfx.step()}}
 else{const u=ss(N.t,0,.7),k=ss(N.t,.25,1.0);p.x=N.from[0]+(N.to[0]-N.from[0])*k;p.z=N.from[1]+(N.to[1]-N.from[1])*k;eye=N.y0+(tall-N.y0)*u;pitch+=(-.12-pitch)*Math.min(1,dt*4)
  if(N.t>1.05){nick=null;keyhole(null);G.phys?.place(p.x,p.z,ground(p.x,p.z));const n=G.nicked,w=N.o.w;setTimeout(()=>{if(nick)return;if(n%3===0)hrCome('car');if(w&&Math.random()<.55)say(w.id,line(HAS_SEEN),{wait:20})},Math.max(300,(N.says-1.2)*1e3));return eye}}
 G.phys?.place(p.x,p.z,ground(p.x,p.z));return eye
}
const pick=(a,k)=>a[k%a.length]
const voiceFor=(id,P,w)=>voiceOf(id,w?.sex||P?.sex||'f',w?.seed||3)
// Everybody talks through the floor, so nobody talks over anybody. more: own (their own words, left as they are), wait, still, began. See hush.js
export function say(id,text,more={}){return floor.ask({id,text:more.own?text:easy(text),wait:0,...more})}
// Somebody answers what you just did. They wait their turn, then look at you and say it. many: for bystanders, how many may be waiting already
function react(P,text,many){const id=P===hr.P?'hr':P.worker.id;return floor.room(id,many)?say(id,text,{wait:30,chat:true,still:()=>P===hr.P||G.people.get(id)===P&&!P.act&&!P.rag}):0}
const floor=new Floor((q,ways)=>{
 const me=q.id==='boss',P=me?null:q.id==='hr'?hr.P:G.people.get(q.id),w=P?.worker||findWorker(q.id),n=me?'You':w?.name||'',on=ways.begin
 const show=d=>{P?.say(d);subtitle(n,q.text,Math.max(1.4,d));if(P)P.lookUntil=Math.max(P.lookUntil||0,clock+d+1)}
 const d=speak(q.text,me?voiceOf('boss'):voiceFor(q.id,P,w),{...ways,begin:d=>{show(d);on(d)}});show(d||guess(q.text));return d // shown again when the sound really starts, so the mouth fits it
},hush);setInterval(()=>floor.step(),80);export const shush=on=>floor.shush(on) // nobody talks while the boss is using Say it
let subT;function subtitle(n,t,s){const e=$('sub');e.textContent='';const b=document.createElement('b');b.textContent=n;e.append(b,t);clearTimeout(subT);subT=setTimeout(()=>e.textContent='',s*1000+500)}
let noteT;export function note(t){$('note').textContent=t;clearTimeout(noteT);noteT=setTimeout(()=>$('note').textContent='',4200)}
let kick=0
let press=0 // when the hit button went down, while it is still down
function swing(){if(nick||drive)return;if(G.phys?.held){toss();return}if(G.item==='fists'){press=clock;if(arms.jab())sfx.swing();return}if(arms.swing()&&G.item!=='horn'){sfx.swing();if(G.item==='chicken'){arms.squeeze(.55);sfx.squeak(.5)}}}
function release(){press=0;arms.flurry(false)}
const f1=new V,f2=new V,f3=new V
const ZT=(()=>{const c=document.createElement('canvas');c.width=128;c.height=128;const x=c.getContext('2d');x.font='600 58px Barlow,sans-serif';x.fillStyle='#fff';x.strokeStyle='#17140f';x.lineWidth=7;for(const [t,a,b,z] of [['z',18,112,40],['z',46,78,52],['Z',74,44,60]]){x.font=`600 ${z}px Barlow,sans-serif`;x.strokeText(t,a,b);x.fillText(t,a,b)}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})()
const over=new T.Scene // drawn last, so shading does not touch it
function snooze(P,close){const on=P.sleep>.75&&close<9&&sees(cam.position,P.bone('Head').getWorldPosition(wp));if(on&&!P.zzz){P.zzz=new T.Sprite(new T.SpriteMaterial({map:ZT,transparent:true,depthWrite:false,depthTest:false}));over.add(P.zzz)}if(!P.zzz)return;P.zzz.visible=on;if(on){P.bone('Head').getWorldPosition(P.zzz.position);const u=(clock*.4+P.seed*.13)%1;P.zzz.position.y+=.2+u*.16;P.zzz.scale.setScalar(.2+u*.06);P.zzz.material.opacity=Math.sin(u*PI)}}
const ARC={fists:{reach:1.55,wide:.42,many:3,power:3.4,soft:4,side:0,lift:.22,smash:2.9},flurry:{reach:1.5,wide:.36,many:2,power:2.1,soft:3,side:0,lift:.12,smash:3.4},upper:{reach:1.6,wide:.5,many:5,power:8,soft:9,side:0,lift:1.1,smash:6},bat:{reach:2.05,wide:.68,many:9,power:8.5,soft:9,side:-.7,lift:.25,smash:7},mallet:{reach:1.9,wide:.62,many:8,power:8,soft:24,side:-.15,lift:.42,smash:9},chicken:{reach:1.7,wide:.5,many:4,power:2,soft:2,side:-.6,lift:.3,smash:1.6}}
function strike(blow){ // blow: which punch it was, if it was a punch
 if(G.item==='horn')return blast()
 const W=WEAPONS[G.item];cam.getWorldDirection(f1);let best=null,bd=9
 const all=[...G.people.values()];if(hr.P)all.push(hr.P)
 for(const P of all){if(P.rag)continue;P.bone('Spine2').getWorldPosition(f2);const to=f2.clone().sub(cam.position),d=Math.hypot(to.x,to.z),dot=(to.x*f1.x+to.z*f1.z)/(d*Math.hypot(f1.x,f1.z)||1);if(d<W.reach&&(dot>.7||d<.75&&dot>.2)&&d<bd&&f1.y>-.95&&sees(cam.position,f2)){best=P;bd=d}}
 const kind=blow?.k,A=ARC[kind==='flurry'||kind==='upper'?kind:G.item];if(blow&&(kind!=='jab'||blow.side==='R'))sfx.swing();let got=[];if(G.phys){f3.set(-Math.cos(yaw),0,Math.sin(yaw)).negate();got=G.phys.sweep(cam.position,f1,f3,A);disturb(got,!!best)
  f2.copy(cam.position).addScaledVector(f1,1.25);for(const o of G.building.bulbs)if(o.lit&&o.l.getWorldPosition(wp).distanceTo(f2)<.85){if(A.smash>5)popBulb(o);else swingBulb(o,f1,2.6)}}
 if(!best&&!got.length&&outside&&zone(cam.position)==='out'){const c=outside.hit(cam.position,f1,A.reach,A.smash,sfx);if(c){shake=Math.max(shake,A.smash>5?.022:.008);if(G.item==='chicken'){arms.squeeze(1.25);sfx.squeak()}return}}
 if(!best){if(got.length){shake=Math.max(shake,A.smash>5?.018:.007);if(G.item==='chicken'){arms.squeeze(1.25);sfx.squeak()}else if(A.smash>5)sfx.thud()}return}
 const dir=new V(f1.x,0,f1.z).normalize(),down=kind==='finish'||kind==='upper',soft=!down&&(G.item==='fists'||G.item==='chicken');if(kind==='upper')kick=.16;shake=kind==='upper'?.045:kind==='flurry'?Math.max(shake,.009):soft?.012:.03
 if(kind==='flurry'&&!blow.first){ // the middle of a flurry: rattled from side to side, one line and one complaint for the lot
  const sd=blow.side==='L'?1:-1;dir.add(new V(-dir.z*sd*.8,0,dir.x*sd*.8)).normalize();sfx.jab();if(returning(best))return hurt(best,dir,0,1.9,1.5,next(WORN),true);if(best.act)return;if(daze(best,1)){sfx.jab(true);shake=.035;return hurt(best,new V(f1.x,0,f1.z).normalize(),0,1.9,1.5,next(WORN),true)}best.knock(dir,2.2+best.woozy*.28);best.awake=clock+50;best.sleepGoal=0;best.lookUntil=clock+5;best.startle(.5);if(Math.random()<.4){best.bone('Spine2').getWorldPosition(f2);papers(f2,2)}return}
 best.bone('Spine2').getWorldPosition(f2);papers(f2,soft?4:10);if(G.item==='chicken'){arms.squeeze(1.25);sfx.squeak()}else if(G.item==='mallet')sfx.bonk();else if(G.item==='bat')sfx.crack();else sfx.jab(down)
 const text=best.worker.state==='idle'&&Math.random()<.6?next(FREE):next(LINES[G.item])
 if(G.item==='fists'&&!best.act){if(!soft)best.woozy=0;else if(daze(best,kind==='flurry'?1:2.5))return hurt(best,dir,0,1.9,1.5,next(WORN))}
 hurt(best,dir,soft?(G.item==='fists'?4.6:3.4):0,kind==='upper'?1.7:kind==='finish'?2.1:G.item==='bat'?2.9:2.3,kind==='upper'?4.6:G.item==='bat'?1.6:2.4,kind==='upper'?next(UPPERCUT):text)
}
// Punches add up. Enough of them close together and down they go.
function daze(P,k){P.woozy=(clock-(P.woozyAt??-9)<2.2?P.woozy||0:0)+k;P.woozyAt=clock;if(P.woozy<8)return false;P.woozy=0;return true}
function returning(P){return P===hr.P?['rise','up'].includes(hr.state):['rise','angry','back','sat'].includes(P.act?.k)}
function hurt(P,dir,soft,power,up,text,counted){ // soft: a knock in the seat. Otherwise they go down.
 const again=returning(P)
 if(again){soft=0;P.blend=null;P.woozy=0;P.lookGoal=0;P.mixer.timeScale=1}
 if(P===hr.P){if(hr.state==='down')return;P.lookUntil=clock+5;if(soft){P.knock(dir,Math.max(3,soft));react(P,pick(HRSOFT,G.hits))}else hrDown(dir,power,up);if(!counted)addHit();return}
 P.lookUntil=clock+7;P.awake=clock+50;P.sleepGoal=0;if(text&&floor.room(P.worker.id))ready4(easy(text),voiceFor(P.worker.id,P,P.worker)) // have it ready by the time they are back on their feet
 if(soft){P.knock(dir,soft);if(P.placeKey==='d')rollChair(P,dir,.22);if(text)setTimeout(()=>react(P,text),260)}
 else if(!P.act||again){const v=dir.clone().add(new V(-dir.z,0,dir.x).multiplyScalar(-.5)).normalize(),c=P.act?null:P.seatProp,seated=!P.act;P.gestureEnd=0
  if(c&&G.phys){G.phys.seat(c,false);const at=G.phys.where(c).clone();at.y+=.25;c.warm=true;c.body.applyImpulseAtPoint({x:v.x*c.kg*2.2,y:c.kg*1.1,z:v.z*c.kg*2.2},{x:at.x,y:at.y,z:at.z},true)}else if(seated&&P.placeKey==='d')rollChair(P,v,.75)
  P.ragdoll(v,power,up);P.act={k:'down',t:0,text}}
 if(!counted)addHit()
}

// ---------- making a mess ----------
let grumbleAt=0
const near=(p,d=9)=>{const k=G.phys.where(p).distanceTo(cam.position);return Math.max(0,1-k/d)}
function disturb(list,mum){ // whose things are these? mum: somebody was hit too, so leave the talking to them
 sweepUntil=0; for(const p of list){const D=p.desk;if(p.papers&&clock-(p.flew||-9)>1.6){p.flew=clock;papers(G.phys.where(p).clone(),p.papers);sfx.rip()}if(!D)continue;const P=G.people.get(D.worker?.id);if(!P||P.act||P.rag||P.placeKey!=='d')continue;P.awake=clock+50;P.sleepGoal=0;P.lookUntil=clock+5;if(!mum&&clock>grumbleAt&&DESKLINE[p.n]&&floor.room(P.worker.id,2)){grumbleAt=clock+3.2;const t=next(DESKLINE[p.n]);setTimeout(()=>{if(!P.act)react(P,t,2)},350)}}
}
function bill(){const b=$('bill'),n=G.phys?.bill||0;b.hidden=!n;if(n&&b.dataset.n!==String(n)){b.dataset.n=n;b.textContent='£'+n.toLocaleString('en-GB');const s=document.createElement('small');s.textContent=GRIM?'damage, coming out of their wages':'damage';b.append(s)}}
function popBulb(o){if(!o.lit)return;o.lit=false;if(o.glow)o.glow.visible=false;o.l.getWorldPosition(wp);const at=wp.clone();G.phys.shatter(at,0xf4ecd2,9,.04,null,[.06,.06,.06]);G.phys.spark(at,16);G.phys.bill+=3;bill();sfx.smash();sfx.zap();swingBulb(o,cam.getWorldDirection(new V),4)}
function swingBulb(o,d,k){cq.copy(o.g.parent.getWorldQuaternion(cq)).invert();cv.set(d.x,0,d.z).applyQuaternion(cq);o.vx-=cv.z*k;o.vz+=cv.x*k;sfx.hit('metal',.25)}
const X0=p=>G.phys.where(p).clone().add(new V(0,.13,0))
const hooks={
 flyBy(P,p,at){
  if(P===hr.P||P.act||P.sleepGoal||clock-(P.struckAt??-9)<1.5||clock<(P.missUntil||0))return
  const head=P.bone('Head').getWorldPosition(new V)
  if(zone(head)!==zone(at)||head.distanceTo(at)>1.22)return
  P.miss={p,start:clock,target:head.copy(at)}
  P.missUntil=clock+2.6
 },
 sound(p,k,x=0,y=0,z=0){const n=near(p);if(p.water?.visible&&!p.tipped&&k>1.8&&p!==G.phys.held?.prop&&Math.hypot(x,y,z)>3){p.tipped=true;pour(p,new V(x,y,z))}if(p.water?.visible&&!p.tipped&&k>.9&&p.warm&&n){p.water.material.uniforms.slosh.value=1;drops.burst(X0(p),Math.min(14,4+k*3|0),1.5,null,.011);sfx.splash(.35*n)}if(n&&k>1)sfx.hit(p.snd,Math.min(1,(k-.8)/6)*(.35+Math.min(1,p.kg/12)*.65)*n);if(k>2.4&&p.papers&&clock-(p.flew||-9)>1.6&&n){p.flew=clock;papers(G.phys.where(p).clone(),Math.min(12,p.papers))}if(p.n==='Football'&&k>2&&n)sfx.hit('rubber',.4*n)
  if(p.desk&&k>1.8&&p!==G.phys.held?.prop)if(p.heavy&&k>1.6&&n>.4){shake=Math.max(shake,Math.min(.02,k*.003)*n);if(clock>grumbleAt&&k>2.5)startle(p)}},
 struck(P,p,k,v){if(p===G.phys.held?.prop||clock-(P.struckAt||-9)<1.3||p.speed<2.4||P.rag)return;if(P===hr.P&&!(G.phys.time-(p.thrown??-9)<4))return; // bumping into her own chair does not count
  P.miss=null;P.glare=0;P.struckAt=clock;const d=new V(v.x,0,v.z).normalize(),hard=p.kg*p.speed,name=p.n.toLowerCase(),t=next(p.heavy?BIGLINE:HITLINE).replace(/\b([Aa]) \{x\}/g,(m,a)=>a+(/^[aeiou]/.test(name)?'n ':' ')+name).replaceAll('{x}',name);sfx.thud();if(p.heavy){sfx.jab(true);shake=Math.max(shake,.03*near(p));p.body.wakeUp();return hurt(P,d,0,3.4,2.2,t)}if(hard<8)hurt(P,d,Math.min(5,1.6+hard*.4),0,0,t);else hurt(P,d,0,Math.min(3.2,1.4+hard*.05),1.5,t)},
 smashed(p,at,vel){
  const n=near(p),P=G.phys,k=p.smash
  if(k==='pane'){P.shatter(at,0xb9d2d0,38,.12,vel,[p.size.x*.9,1.3,.18],.22);sfx.smash(true);shake=Math.max(shake,.015*n);startle(p)}
  else if(k==='crt'){p.screen&&(p.screen.smashed=true,crack(p.screen));P.shatter(at.clone().add(new V(0,.05,0)),0x9fb0bd,p.size.x>2?22:9,p.size.x>2?.1:.05,vel,[p.size.x*.6,p.size.y*.6,.2],.25);P.spark(at,20);sfx.smash(p.size.x>2);sfx.zap()}
  else if(k==='pc'){P.spark(at,26);sfx.zap()}
  else{if(p.noodles)P.shatter(at,0xf1d58a,12,.028,vel,[.1,.06,.1],.5);P.shatter(at,p.color??0xdfeaf4,k==='plant'?13:8,k==='plant'?.075:.032,vel,[.08,.08,.08]);if(n)k==='pot'?sfx.hit('plastic',n):sfx.smash()}
  if(p.spill){f2.copy(at);const down=P.ray(f2,new V(0,-1,0),3);if(!down||down.at.y<.05)P.spill(f2.setY(0),...p.spill);if(n)sfx.splash()}
  if(p.desk){disturb([p])}bill()},
 loosened(p){if(p.wires){G.phys.spark(G.phys.where(p).clone(),18);sfx.zap()}else if(p.n==='Poster')sfx.rip();G.phys.bill+=p.price||0;bill()},
 restored(p){if(p.screen?.smashed){p.screen.smashed=false;p.screen.key=null;clearTimeout(repaint);repaint=setTimeout(paint,30)}p.tipped=false;if(p.water){p.water.visible=true;p.water.material.uniforms.slosh.value=.8}},
 pulled(p){for(const P of G.people.values())if(P.seatProp===p&&!P.act&&!P.rag){cam.getWorldDirection(f1);P.awake=clock+50;P.sleepGoal=0;P.gestureEnd=0;P.ragdoll(new V(-f1.x,0,-f1.z).normalize(),.7,.4);P.act={k:'down',t:0,text:next(NOCHAIR)};P.seatProp=p;addHit()}},
 landing(p,k){const n=near(p,14);if(!n)return;if(k==='land'){sfx.thud();sfx.hit('metal',n);shake=Math.max(shake,.016*n);startle(p)}else if(k==='lid')sfx.hit('plastic',.8*n);else{sfx.hit('metal',.5*n);sfx.ding();if(p.room.near&&n>.3)note('New coffee machine. Please stop doing that.')}},
 landed(v){sfx.step();shake=Math.max(shake,Math.min(.02,v*.002))}}
let repaint
function startle(p){ // a crash makes the nearest people look up
 let said=false;for(const P of G.people.values()){if(P.act||P.rag||P.root.getWorldPosition(wp).distanceTo(G.phys.where(p))>6)continue;P.lookUntil=Math.max(P.lookUntil||0,clock+3);P.awake=Math.max(P.awake||0,clock+20);P.startle(.62,Math.random()*.08);if(!said&&clock>grumbleAt&&Math.random()<.45&&floor.room(P.worker.id,1)){said=true;grumbleAt=clock+6;setTimeout(()=>react(P,next(SHOUTS),1),500)}}
}
function grab(toggle){
 const X=G.phys;if(!X||nick||drive)return;if(X.held){if(toggle)letGo();return}cam.getWorldDirection(f1);const p=X.grab(cam.position,f1);if(!p)return;p.carried=true;sfx.pick();disturb([p]);held(p)
}
function held(p){$('grab').classList.toggle('on',!!p);$('grab').textContent=p?'Drop':'Grab';$('hit').textContent=p?'Throw':'Hit';const e=$('held');if(!p){hold(G.item,true);return}e.textContent='';const b=document.createElement('b');b.textContent=p.n;e.append(b,G.phys.held?.pull?'Keep pulling, then get out of the way':p.heavy?'Pull to tip it. Click to hurl it.':'Click to throw it')}
function letGo(){if(G.phys?.drop())held(null)}
function toss(){cam.getWorldDirection(f1);G.phys.held.dir.copy(f1);const p=G.phys.toss();held(null);if(!p)return;p.heavy?sfx.heave():sfx.swing();arms.shove=.28;disturb([p])}
export function tidyUp(){ // T: the whole building, not just this room
 const X=G.phys;if(!X)return;const n=X.mess();letGo();sweepUntil=clock+7;const strays=carsHome(true);X.tidyAll(p=>X.where(p).distanceTo(cam.position)<16&&p.room.near!==false);relight();bits?.clear();smoke?.clear();for(const p of X.props)p.messy=0;bill();paint();note(n||strays?GRIM?'The whole office is back to normal. Nobody was paid for it.':'The whole office is back to normal':'Nothing to reset');sfx.ding()}
function carsHome(now){ // cars go back to their spaces: at once with T, or by themselves once you have been indoors for a while
 let n=0;if(!outside||!G.phys)return 0;for(const c of outside.cars){if(!c.away||c===drive?.c||c===nick?.c)continue;const [x,z,r]=c.home,C=Math.cos(r),S=Math.sin(r),dx=cam.position.x-x,dz=cam.position.z-z;if(Math.abs(dx*C-dz*S)<c.W+.5&&Math.abs(dx*S+dz*C)<c.L+.5)continue // you are standing in its space
  outside.send(c);G.phys.putCar(c);n++}if(n)G.map=null;return n
}
let indoors=0
function relight(){for(const o of G.building.bulbs){o.lit=true;o.out=0;if(o.glow)o.glow.visible=true}}
function tidyDesk(D){let n=0;for(const p of D.props)if(!p.sitting&&G.phys.mend(p)){p.messy=0;G.phys.tidy(p,false);n++}return n}
let upkeeps=0,sweepUntil=0 // after a full reset, stragglers are caught quickly
function deskColour(D){
 if(!D.top?.insts?.length)return
 const w=D.worker,a=G.out?.codex
 // A past handover stays on the worker. Only a running job still uses that cover.
 const covering=w.tool==='claude'&&w.state==='working'&&w.cover
 const canCover=w.tool==='claude'&&G.setup?.cover!==false&&G.tools.codex&&G.link.codex?.state==='ready'&&!a
 const red=covering?!!a:!!G.out?.[w.tool]&&!canCover
 if(red!==!!D.red){
  D.red=red
  for(const [mesh,i] of D.top.insts){mesh.setColorAt(i,new T.Color(red?0xff1010:0xffffff));mesh.instanceColor.needsUpdate=true}
 }
}
const throwsSeen=new Map
function limitDesk(P,dt){
 const D=P.desk,w=P.worker,X=G.phys
 if(!D||!X)return
 const a=G.out?.codex,b=G.out?.claude
 const hit=a?.worker===w.id&&(b?.worker!==w.id||a.at>b.at)?a:b?.worker===w.id?b:null
 const fresh=hit&&hit.at>(throwsSeen.get(w.id)||0)
 if(!fresh&&P.throwTime==null)return
 const k=D.keys,ready=P.placeKey==='d'&&!P.act&&!P.rag&&!k.tween&&X.held?.prop!==k&&X.moved(k)<.09&&X.moved(D.screenProp)<.1&&!D.screenProp.broken
 if(fresh){
  throwsSeen.set(w.id,hit.at)
  if(ready&&Date.now()/1000-hit.at<15){P.throwTime=0;P.releasedKeys=false}
 }
 if(P.throwTime==null)return
 if((!ready&&!P.releasedKeys)||!hit||P.act||P.rag){P.throwTime=null;P.throwWeight=0;return}
 const t=P.throwTime+=dt
 P.throwWeight=Math.min(1,t*5,Math.max(0,(.54-t)*5))
 if(t>=.32&&!P.releasedKeys){
  P.releasedKeys=true
  const v=D.frame.localToWorld(new V(0,1.14,-.24)).sub(X.where(k)).multiplyScalar(8)
  v.y+=.6;k.body.setLinvel(v,true);k.thrown=X.time
 }
 if(t>=.54){P.throwTime=null;P.releasedKeys=false}
}
function upkeep(){ // four times a second: seats, spilt buckets, and staff sorting out their own desks
 const X=G.phys;if(!X)return
 const taken=new Set;for(const P of G.people.values())if(P.seatProp&&!P.rag&&(!P.act||P.act.k==='sat'||P.act.k==='shock'))taken.add(P.seatProp);if(hr.P&&(hr.state==='desk'||hr.state==='shock'))taken.add(hr.room.chairProp)
 for(const p of X.props){if(p.under&&p!==X.held?.prop)X.seat(p,taken.has(p));if(p.tips&&!p.tipped&&p.warm){const r=p.body.rotation(),up=1-2*(r.x*r.x+r.z*r.z);if(up<.6){p.tipped=true;if(p.water.visible)pour(p)}}
  if(p.n==='Computer'&&!p.broken&&!p.gone&&!p.tween){const w=X.where(p);if(w.y<.4&&X.puddleAt(w.x,w.z))fry(p)} // knocked onto a wet floor
  if(p.thrown&&X.time-p.thrown<2.5)continue}
 for(const P of G.people.values()){const D=P.desk;if(P.placeKey!=='d'||P.act||P.rag)continue
  if(X.moved(D.top)>.3&&!D.top.tween){const w=X.where(D.top),d=new V;P.root.getWorldPosition(d).sub(w).setY(0).normalize();hurt(P,d,0,1.5,1,next(DESKLINE.Desk));continue}
  const m=X.moved(D.keys);P.noKeys=m>.16||!!D.keys.tween||D.keys===X.held?.prop;P.keyboard=P.noKeys?D.rest:D.keyboard;P.mouseOK=X.moved(D.mouse)<.05}
 // Nothing stays wrecked. Screens and keyboards come back first, so you can always see who is doing what.
 if(++upkeeps%4)return;const here=zone(cam.position);indoors=here==='out'||drive?0:indoors+1;if(indoors>75)carsHome();let who=null,fixed=0
 for(const p of X.props){
  if(!X.mend(p)||p.sitting||X.moved(p)<.05){p.messy=0;p.carried=false;continue}
  p.messy||=clock;const tool=p.coffee||p===p.desk?.screenProp||p===p.desk?.keys||p===p.desk?.mouse,took=p.carried&&!tool,wait=took?90:tool?7:p.desk?12:35,unseen=!inView(p,here)
  if(clock-p.messy<(clock<sweepUntil?.6:unseen?took?45:5:wait)||(!unseen&&p.speed>.6&&clock-p.messy<wait+12))continue
  p.messy=0;X.tidy(p,unseen);fixed++;if(tool&&p.desk&&X.mend(p.desk.top))X.tidy(p.desk.top,unseen);if(p.desk&&!unseen&&!tool)who=p.desk}
 if(fixed){bill();const P=who&&G.people.get(who.worker?.id);if(P&&!P.act&&!P.sleepGoal&&clock>grumbleAt&&may('tidy')){grumbleAt=clock+8;say(P.worker.id,next(TIDY))}}
 for(const o of G.building.bulbs)if(!o.lit){o.out||=clock;if(clock-o.out>35){o.lit=true;o.out=0;if(o.glow)o.glow.visible=true}}
}
// is this thing somewhere you could be looking at it, either where it lives or where it has ended up?
function inView(p,here){const near=here==='lobby'||here==='hall',k=p.room.kind;if(p.room===here||k===here||near&&(k==='lobby'||k==='hall')||here==='hall'&&Math.abs(p.room.x-cam.position.x)<8)return true;const z=p.gone?null:zone(G.phys.where(p));return z===here||near&&(z==='lobby'||z==='hall')}
function flying(){ // anything airborne near a light bulb
 const X=G.phys;for(const o of G.building.bulbs){if(!o.lit)continue;o.l.getWorldPosition(wp);if(wp.distanceTo(cam.position)>12)continue;for(const p of X.props)if(p.thrown&&X.time-p.thrown<2.5&&!p.gone&&p.speed>2&&X.where(p).distanceTo(wp)<.16+p.size.length()*.4){popBulb(o);break}}
}
function addHit(){G.hits++;store.set('hits',G.hits);paint();if(G.hits%3===0)hrCome()}
function rollChair(P,dir,far){if(P.placeKey!=='d')return;const c=P.desk.chair,l=P.desk.frame.worldToLocal(P.desk.frame.getWorldPosition(new V).add(dir));c.roll={t:0,x:T.MathUtils.clamp(l.x*far,-.5,.5),z:Math.max(.12,Math.abs(l.z)*far),spin:(l.x>0?1:-1)*far*1.4};c.home??=c.position.clone()}
// loose paper
const sheets=[];{const g=new T.PlaneGeometry(.15,.21),m=new T.MeshStandardMaterial({color:0xf5f6f8,side:T.DoubleSide,roughness:.9});for(let i=0;i<40;i++){const q=new T.Mesh(g,m);q.visible=false;scene.add(q);sheets.push({q,v:new V,s:new V,t:9})}}
let sheet=0;function papers(p,n){for(let i=0;i<n;i++){const s=sheets[sheet++%sheets.length];s.q.visible=true;s.q.position.copy(p).add(new V((Math.random()-.5)*.4,.1+Math.random()*.2,(Math.random()-.5)*.4));s.v.set((Math.random()-.5)*2.4,1.6+Math.random()*1.6,(Math.random()-.5)*2.4);s.s.set(Math.random()*9,Math.random()*9,Math.random()*9);s.t=0}}

// getting up again, for staff and HR. DOWN: seconds on the floor first. TURN: the longest anybody stands waiting to have their say
const DOWN=3.2,TURN=40
function standUp(P,A,y=0){ // from wherever they lie, to a clear bit of floor close by
 const hip=P.bone('Pelvis').getWorldPosition(new V),len=P.rise(y),R=P.root.position,at=len?{x:R.x,z:R.z}:{x:hip.x,z:hip.z}
 let to=clearSpot(sees(hip,at)?at:hip);if(!free(to.x,to.z,.2))to=clearSpot(hip);if(!free(to.x,to.z,.2)&&P.desk)to=P.desk.frame.localToWorld(new V(0,0,1.5))
 if(!len){P.relocate(()=>{R.set(to.x,y,to.z);P.root.rotation.set(0,Math.atan2(cam.position.x-to.x,cam.position.z-to.z),0)});P.blendTo('idle_neutral_01','stand',1.05);A.slide=null;return 1.05}
 A.slide=Math.hypot(to.x-R.x,to.z-R.z)>.02?[R.x,R.z,to.x,to.z]:null;return len
}
function rising(P,A){ // says true once they are standing
 const u=A.t/A.len;if(A.slide){const k=T.MathUtils.smoothstep(u,.1,.8),[a,b,c,d]=A.slide;P.root.position.x=a+(c-a)*k;P.root.position.z=b+(d-b)*k}
 P.typeGoal=0;P.look.copy(cam.position);P.lookGoal=u>.7?1:0;if(A.t<A.len-.1)return false;P.play('idle_neutral_01',.6);return true
}
// what a knocked-over worker does next
function reviewVisit(P){
 const v=P.worker.visit
 if(!v||P.lastVisit===v.at||P.act||P.rag||P.placeKey!=='d'||P.worker.state==='working'||G.meeting)return
 P.lastVisit=v.at
 const Q=G.people.get(v.to)
 if(!Q||Q.act||Q.placeKey!=='d'||!Q.desk||Math.abs(Date.now()/1000-v.at)>25)return
 const at=X=>X.desk.frame.localToWorld(new V(0,0,1.38)),home=at(P),to=at(Q),route=nav().find(home,to)
 if(!route.reached||!route.path.length)return
 P.relocate(()=>{scene.add(P.root);P.root.position.copy(home);P.root.rotation.set(0,0,0)})
 P.typeGoal=0;P.keyboard=null;P.seatProp=null
 P.act={k:'visit',t:0,path:route.path,back:[home,...route.path.slice(0,-1)].reverse(),target:v.to}
 P.blendTo('walk_neutral_01','stand',.35)
}
function recover(P,dt){
 const A=P.act;A.t+=dt
 if(A.k==='visit'){
  const r=P.root.position,n=A.path[0]
  if(n){
   const dx=n.x-r.x,dz=n.z-r.z,d=Math.hypot(dx,dz)
   turnTo(P,Math.atan2(dx,dz),dt*9)
   if(d<.04)A.path.shift()
   else{const u=Math.min(1,dt*1.35/d);r.x+=dx*u;r.z+=dz*u}
  }else if(A.back){
   const other=G.people.get(A.target)
   if(!A.until){A.until=A.t+1.8;P.play('idle_neutral_01',.25)}
   if(other){const q=other.root.getWorldPosition(new V);turnTo(P,Math.atan2(q.x-r.x,q.z-r.z),dt*6)}
   if(A.t>A.until||!other||P.worker.state==='working'){A.path=A.back;A.back=null;P.play('walk_neutral_01',.25)}
  }else{A.k='back';A.t=0}
  return
 }
 if(A.k==='shock'){P.typeGoal=0;if(A.t<1.5)return;P.shock=0;P.act=null;const d=P.root.getWorldPosition(new V).sub(P.desk.frame.getWorldPosition(new V)).setY(0).normalize();return hurt(P,d,0,2.4,2.8,A.text)}
 if(A.k==='down'){
  P.stepRagdoll(dt,G.building.solid);if(A.t<DOWN+P.seed%5*.2)return // flat out for a moment first
  scene.attach(P.root);A.len=standUp(P,A);A.k='rise';A.t=0
 }else if(A.k==='rise'){
  if(!rising(P,A))return;A.k='angry';A.t=0;A.said=false
 }else if(A.k==='angry'){ // on their feet and facing you until it is their turn to talk
  P.look.copy(cam.position);P.lookGoal=1
  if(A.t>.4&&!A.said){A.said=true;A.stop=2.2;if(A.text){const mine=()=>P.act===A&&A.k==='angry';A.stop=TURN;if(!say(P.worker.id,A.text,{wait:TURN-1,chat:true,still:mine,began:d=>{if(!mine())return;A.stop=A.t+d+.6;P.play('gestic_talk_angry_02',.4)}}))A.stop=2.2}}
  const f=Math.atan2(cam.position.x-P.root.position.x,cam.position.z-P.root.position.z);turnTo(P,f,dt*3)
  if(A.t>(A.stop||4)+.3){A.k='back';A.t=0;P.play('walk_neutral_01',.3);if(G.phys){const s=P.placeKey==='d'?P.desk.frame.localToWorld(new V(0,0,.74)):placeFor(P.worker,P.desk).parent.getWorldPosition(new V);for(const p of G.phys.covering(s.x,s.z,.45))if(p!==G.phys.held?.prop)G.phys.tidy(p,false);if(P.placeKey==='d')tidyDesk(P.desk);else if(P.seatProp&&G.phys.moved(P.seatProp)>.05)G.phys.tidy(P.seatProp,false)}}
 }else if(A.k==='back'){
  P.lookGoal=0;const at=P.placeKey==='d'?P.desk.frame.localToWorld(new V(0,0,1.32)):P.home?.()||placeFor(P.worker,P.desk).parent.getWorldPosition(new V),d=Math.hypot(at.x-P.root.position.x,at.z-P.root.position.z)
  if(d>.12&&A.t<6){turnTo(P,Math.atan2(at.x-P.root.position.x,at.z-P.root.position.z),dt*7);const s=Math.min(d,1.25*dt);P.root.position.x+=(at.x-P.root.position.x)/d*s;P.root.position.z+=(at.z-P.root.position.z)/d*s}
  else{const pl=placeFor(P.worker,P.desk);P.placeKey=pl.key;P.relocate(()=>{pl.parent.add(P.root);P.root.position.set(0,0,0);P.root.rotation.set(0,0,0)});P.keyboard=pl.mode==='desk'?P.desk.keyboard:null;P.seatProp=pl.mode==='desk'?P.desk.chairProp:pl.prop;const m=pl.mode==='chair'?'chair':'sit';P.blendTo(m==='chair'?'sit_chair_idle_neutral_01':'sit_table_idle_neutral_01',m,.9);A.k='sat';A.t=0;P.typeGoal=0}
 }else if(A.t>1){P.act=null;settle(P)}
}
function turnTo(P,a,k){let d=a-P.root.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));P.root.rotation.y+=d*Math.min(1,k)}

// ---------- HR ----------
const hr={P:null,state:'desk'}
async function hrReset(){hr.moving=true;hr.desk=null;const m=await loadModel(HR[0]);hr.moving=false;if(hr.P){hr.P.root.removeFromParent();hr.P.mixer.stopAllAction();hr.P.root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose()})}hr.room=G.building.rooms.find(r=>r.kind==='hr');const P=hr.P=new Person(m,'f',3);G.phys?.addPerson(P);P.worker={name:'Ms Okafor, HR',sex:'f',seed:3,state:'idle'};hr.state='desk';hr.room.seat.add(P.root);P.mode='sit';P.play('sit_table_idle_neutral_01');ui.refresh()}
const hrStays=()=>G.setup?.hr===false // he can switch her off in the menu. She keeps her desk, and sits back down if she is knocked over
function hrCome(why){if(hrStays()||(hr.state!=='desk'&&hr.state!=='aside')||!hr.P)return;hr.why=why;hr.path=null;hr.wait=0;const p=hr.P.root.getWorldPosition(new V);const s=hr.room.flip?1:-1;hr.P.relocate(()=>{scene.add(hr.P.root);hr.P.root.position.set(hr.room.x+1.35*s*-1,0,hr.room.z+s*3.6);hr.P.root.rotation.y=hr.room.flip?PI:0});hr.P.blendTo('walk_neutral_01','stand',.6);hr.state='coming';hr.t=0;note(GRIM?'HR is coming to thank you':'HR has left her office')}
function hrTalk(){if(floor.has('hr'))return;if(hr.state!=='desk'&&hr.state!=='aside')return note('She is out looking for you');if(GRIM)sfx.shred();return say('hr',G.hits?next(HRCOUNT).replace('{k}',`${G.hits} ${G.hits===1?'complaint':'complaints'}`):next(HRNONE),{wait:Infinity})}
// one map of the floor for everybody who has to walk round things
function nav(){const B=G.building;if(G.map?.of!==B){const deep=Math.max(27,...B.rooms.map(r=>r.d+3));G.map=new Nav(B.solid,outside?-52.5:-20,B.end+1,-deep,deep);G.map.of=B}const list=G.phys?.lying()||[];for(const P of [...G.people.values(),hr.P])if(P&&(P.rag||P.act&&P!==hr.P)){const p=P.bone('Pelvis').getWorldPosition(wp);list.push([p.x-.22,p.x+.22,p.z-.22,p.z+.22])}G.map.things(list);return G.map}
const ground=(x,z)=>outside&&x<FX?outside.floor(x,z):0
function hrWalk(goal,dt,fast){ // one step along the way there. Says true once there is no more way to go
 const P=hr.P,R=P.root.position,far=Math.hypot(goal.x-R.x,goal.z-R.z);hr.think=(hr.think??0)-dt
 if(hr.think<=0||!hr.path){const f=nav().find(R,goal);hr.path=f.path;hr.reached=f.reached;hr.think=f.reached?.5:1.3}
 while(hr.path[0]&&Math.hypot(hr.path[0].x-R.x,hr.path[0].z-R.z)<.09)hr.path.shift()
 const n=hr.path[0];R.y+=(ground(R.x,R.z)-R.y)*Math.min(1,dt*12)
 if(!n){hr.v=0;P.play('idle_neutral_01');P.mixer.timeScale=1;turnTo(P,Math.atan2(goal.x-R.x,goal.z-R.z),dt*4);return true}
 const top=fast?far>8?2.7:1.75:1.35,d=Math.hypot(n.x-R.x,n.z-R.z);hr.v=(hr.v||0)+(top-(hr.v||0))*Math.min(1,dt*3);const a=Math.atan2(n.x-R.x,n.z-R.z),off=Math.abs(Math.atan2(Math.sin(a-P.root.rotation.y),Math.cos(a-P.root.rotation.y)));turnTo(P,a,dt*8);const v=Math.min(d,hr.v*(off>1.2?.35:1)*dt);R.x+=(n.x-R.x)/d*v;R.z+=(n.z-R.z)/d*v;P.play('walk_neutral_01');P.mixer.timeScale=Math.max(.6,hr.v/1.35);return false
}
function hrDown(dir,power,up){ // she is not above being knocked over
 const P=hr.P,c=hr.room.chairProp,v=dir.clone().add(new V(-dir.z,0,dir.x).multiplyScalar(-.4)).normalize();if(hr.state==='desk'&&c&&G.phys){G.phys.seat(c,false);c.warm=true;c.body.applyImpulse({x:v.x*c.kg*2,y:c.kg,z:v.z*c.kg*2},true)}
 ui.warning(0);P.gestureEnd=0;P.mixer.timeScale=1;P.lookGoal=0;P.ragdoll(v,power,up);hr.state='down';hr.t=0;hr.path=null;G.floored=(G.floored||0)+1
}
function clearSpot(p){for(let r=0;r<2.4;r+=.2)for(let i=0;i<(r?14:1);i++){const x=p.x+Math.cos(i*.449)*r,z=p.z+Math.sin(i*.449)*r;if(free(x,z,.24)&&sees(p,{x,z})&&!G.phys?.covering(x,z).length)return {x,z}}return p}
function stepHR(dt){
 const P=hr.P;if(!P||hr.moving)return;hr.t=(hr.t||0)+dt;const R=P.root.position
 if(hrStays()&&(hr.state==='coming'||hr.state==='telling')){hr.state='going';hr.path=null;hr.wait=0;hr.why=null;ui.warning(0)} // switched off while she was out: straight back to her desk
 if(hr.state==='shock'){if(hr.t>1.5){P.shock=0;hr.state='desk';hurt(P,P.root.getWorldPosition(new V).sub(hr.room.g.localToWorld(new V(0,0,-3.4))).setY(0).normalize(),0,2.1,2.4)}}
 else if(hr.state==='down'){P.stepRagdoll(dt,G.building.solid,ground(P.rag.pts[0].p.x,P.rag.pts[0].p.z));if(hr.t>DOWN){const p=P.rag.pts[0].p;scene.attach(P.root);hr.len=standUp(P,hr,ground(p.x,p.z));hr.state='rise';hr.t=0}}
 else if(hr.state==='rise'){if(rising(P,hr)){hr.state='up';hr.t=0;hr.said=0}}
 else if(hr.state==='up'){P.lookGoal=1;turnTo(P,Math.atan2(cam.position.x-R.x,cam.position.z-R.z),dt*3);if(hr.t>1&&!hr.said){hr.said=1+say('hr',hr.ran?pick(RUNOVER,(G.floored||1)-1):pick(HRDOWN,(G.floored||1)-1),{wait:Infinity,began:()=>hr.state==='up'&&P.play('gestic_talk_angry_02',.4)});ui.warning(Math.max(1,Math.floor(G.hits/3)),GRIM?'For flooring the head of HR with real commitment.':hr.ran?'For running over the head of HR.':'For knocking over the head of HR.');hr.ran=false;sfx.stamp()}if(hr.said&&hr.t>2.4&&!floor.has('hr')){hr.state='telling';hr.t=5}}
 else if(hr.state==='coming'||hr.state==='going'){
  const s=hr.room.flip?1:-1,home=new V(hr.room.x+1.35*-s,0,hr.room.z+s*4.1),coming=hr.state==='coming',me=drive?outside.near(drive.c,R):cam.position,goal=coming?me:home,far=Math.hypot(goal.x-R.x,goal.z-R.z)
  const tell=()=>{hr.state='telling';hr.t=0;hr.wait=0;P.mixer.timeScale=1;P.stand('gestic_talk_neutral_01');const car=!!hr.why,stole=hr.why==='stolen',k=stole?(G.stolen||1)-1:Math.floor((car?G.nicked:G.hits)/3)-1,L=stole?HRSTOLEN:car?HRCAR:HRL;say('hr',car?pick(L,Math.max(0,k)):k<L.length?L[Math.max(0,k)]:next(L),{wait:Infinity,still:()=>hr.state==='telling'});ui.warning(Math.max(1,Math.floor(G.hits/3)+Math.floor((G.nicked||0)/3)),car?GRIM?'For services to other people’s cars.':stole?'For stealing a car from a member of staff.':'For trying to steal cars from members of staff.':'');sfx.stamp()}
  if(coming&&far<(drive?Math.abs(drive.v)<1?1.2:0:1.45)&&sees(R,me))tell()
  else{const end=hrWalk(goal,dt,coming);hr.wait=end?(hr.wait||0)+dt:0
   if(coming&&end){if(hr.wait>2.5&&far<9&&!drive&&sees(R,cam.position))tell();else if(hr.wait>12){hr.wait=0;hr.state='going';hr.path=null;say('hr',next(HRPOST),{wait:Infinity})}} // you are up on something, or barricaded in
   else if(!coming&&end&&(far<1.3||hr.wait>(zone(cam.position)===zone(R)?9:3))){hr.wait=0;hr.path=null;hr.state='desk';P.relocate(()=>{hr.room.seat.add(P.root);P.root.position.set(0,0,0);P.root.rotation.set(0,0,0)});P.mixer.timeScale=1;P.blendTo('sit_table_idle_neutral_01','sit',.9)}}
  P.lookGoal=hr.state==='coming'&&far<6?1:0
 }else if(hr.state==='telling'){turnTo(P,Math.atan2(cam.position.x-R.x,cam.position.z-R.z),dt*5);P.lookGoal=1;P.mixer.timeScale=1;if(hr.t>5.5&&!floor.has('hr')){hr.state='going';hr.path=null;hr.why=null;ui.warning(0)}}
 else{P.mixer.timeScale=1;P.lookGoal=zone(cam.position)===hr.room?1:0
  const X=G.phys;hr.desk=hr.desk?.room===hr.room?hr.desk:X?.props.find(p=>p.n==='Boss desk');const bad=hr.desk&&(X.moved(hr.desk)>.22||(!hr.room.chairProp.sitting&&X.moved(hr.room.chairProp)>.3))
  if(bad&&hr.state==='desk'){hr.state='aside';P.relocate(()=>{P.root.position.set(-1.62,0,-.02);P.root.rotation.set(0,0,0)});P.blendTo('idle_neutral_01','stand',.5);say('hr',next(HRDESK),{wait:Infinity})}
  else if(!bad&&hr.state==='aside'&&!hr.desk?.tween){hr.state='desk';P.relocate(()=>{P.root.position.set(0,0,0);P.root.rotation.set(0,0,0)});P.blendTo('sit_table_idle_neutral_01','sit',.7)}}
 P.look.copy(cam.position)
 const near=P.root.getWorldPosition(wp).distanceTo(cam.position)<(wide?46:18)&&(hr.state!=='desk'||cam.position.distanceTo(wp)<9);P.root.visible=near;if(near)P.update(dt,cam)
}

// ---------- meetings ----------
export function callMeeting(project,ids){G.meeting={project,ids:ids.slice(0,4),line:''};paint();staff();const r=G.building.rooms.find(q=>q.kind==='meeting');if(zone(cam.position)!==r){$('fade').style.opacity=1;setTimeout(()=>{pose(r.x,r.z+(r.flip?1.5:-1.5),r.flip?PI:0,-.08);$('fade').style.opacity=0},180)}}
export function endMeeting(){G.meeting=null;paint();staff()}
export function meetingLine(t){if(G.meeting){G.meeting.line=t;paint()}}
export function speakInTurn(id,text){const m=G.meeting;say(id,text,{own:G.mode==='live',wait:Infinity,still:()=>m&&G.meeting===m})}

// ---------- frame ----------
const arms=G.arms=new Arms(cam);export const ui=makeUI({G,store,$,touch})
let clock=0,last=0,slow=0,frames=0,since=0,shadowAt=0
function buttons(dt){ // the controller, on foot. In the car stepDrive reads it
 const h=pad.hit;if(h.a||h.rt||h.x)wake();if(ui.open()){if(h.b||h.start)ui.close();return}
 if(nick){if(nick.reply){if(h.a)nick.reply('go');else if(h.b)nick.reply('no')}return}if(drive){if(h.start)ui.menu();return}
 if(pad.rx||pad.ry)look(pad.rx*dt*2.7,pad.ry*dt*2);if(h.x)use();if(h.a)jump=clock+.13;if(h.y)grab(true);if(h.b)hold('fists');if(h.rt)swing();if(pad.let.rt)release();if(h.start)ui.menu()
}
const spare=navigator.webdriver&&!window.OFFICE_TEST&&!window.OFFICE_FULL // a hidden test browser shares the owner's graphics card, so it draws 30 a second at most
function frame(t){
 if(spare&&t-last<30){requestAnimationFrame(frame);return}
 const raw=(t-last)/1000||0;last=t;const dt=Math.min(.05,raw);clock+=dt
 readPad();if(pad.on)buttons(dt);
 let wx=0,wz=0;if(!ui.open()&&!nick&&!drive){
  let x=joy[0]+pad.lx+(keys.d||0)-(keys.a||0),z=joy[1]+pad.ly+(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);if(keys.arrowleft)yaw+=dt*2;if(keys.arrowright)yaw-=dt*2
  const l=Math.hypot(x,z);running=!!keys.shift||Math.hypot(...joy)>.96||Math.hypot(pad.lx,pad.ly)>.96;if(l>.05){const v=(running?4.6:2.7)*(G.coffee>clock?1.3:1)*dt/Math.max(1,l),dx=(x*Math.cos(yaw)+z*Math.sin(yaw))*v,dz=(z*Math.cos(yaw)-x*Math.sin(yaw))*v,p=cam.position;if(G.phys){wx=dx;wz=dz}else{if(free(p.x+dx,p.z))p.x+=dx;if(free(p.x,p.z+dz))p.z+=dz}stepDist+=Math.hypot(dx,dz);if(stepDist>(running?1.25:.82)){stepDist=0;const w=G.phys?.puddleAt(cam.position.x,cam.position.z);if(w){sfx.splash(.45);wp.set(cam.position.x,.02,cam.position.z);drops.burst(wp,running?12:7,running?1.7:1.15,null,.009);G.phys.ripple(w,wp.x,wp.z)}else sfx.step()}G.moving=true}else G.moving=false
 }else G.moving=false
 shake*=Math.exp(-9*dt);let eye=1.62;if(G.phys&&jump>clock&&!vault&&!nick&&!drive){const f=cam.getWorldDirection(f3),n=Math.hypot(f.x,f.z)||1,h=G.phys.hole(cam.position.x,cam.position.z,f.x/n,f.z/n);if(h){const s=Math.sign(h.z-cam.position.z),z=h.z+s*.8;vault={t:0,x0:cam.position.x,z0:cam.position.z,x1:h.x,z1:z,y:G.phys.floorAt(h.x,z)};jump=0;sfx.heave()}}
 if(cam.fov!==G.fov+(drive?.fov||0)){cam.fov=G.fov+(drive?.fov||0);cam.updateProjectionMatrix()}
 if(drive)eye=stepDrive(dt);else if(nick)eye=stepNick(dt)
 else if(vault){vault.t+=dt/.75;const u=Math.min(1,vault.t),k=u*u*(3-2*u);cam.position.x=vault.x0+(vault.x1-vault.x0)*k;cam.position.z=vault.z0+(vault.z1-vault.z0)*k;eye=1.62+vault.y*k+Math.sin(u*PI)*.12;G.phys.place(cam.position.x,cam.position.z,vault.y*k);if(u>=1){sfx.thud();vault=null}}
 else if(G.phys){const q=G.phys.walk(wx,wz,dt,jump>clock);if(jump>clock&&!G.phys.ground)jump=0;cam.position.x=q.x;cam.position.z=q.z;eye=q.y}cam.position.y=eye+(G.moving?Math.sin(stepDist*7.6)*.014:0);kick*=Math.exp(-6*dt);cam.rotation.set(pitch+kick+Math.sin(clock*70)*shake,yaw,Math.sin(clock*53)*shake*.6);cam.updateMatrixWorld(true)
 const B=G.building
 arms.turn=yaw-(arms.yaw0??yaw);arms.yaw0=yaw;if(press&&(ui.open()||G.item!=='fists'))release();if(press&&clock-press>.3&&!G.phys?.held)arms.flurry(true)
 const blow=arms.update(dt,G.moving,running,G.phys?.held);if(blow)strike(blow===true?null:blow)
 if(G.phys){if(G.phys.held){cam.getWorldDirection(f1);f3.set(Math.cos(yaw),0,-Math.sin(yaw));G.phys.aim(cam.position,f1,f3);if(!G.phys.held)held(null)}else if($('grab').classList.contains('on'))held(null);G.phys.step(dt);flying();wrecks(dt);const c=G.building.coffee;if(c&&!c.prop.tween&&c.prop.room.near)c.lead(dt,!c.prop.body.isSleeping()||G.phys.moved(c.prop)>.004,at=>{G.phys.spark(at.clone(),26);sfx.zap()})}drops.step(dt);arcs.step(dt)
 since+=dt;if(since>.25){since=0;staff();cullRooms();turnPages(G.building.rooms,clock,drawWall);upkeep()}
 for(const o of B.doors){let near=!drive&&Math.hypot(cam.position.x-o.cx,cam.position.z-o.cz)<2.1;if(!near&&hr.P&&hr.state!=='desk'){const p=hr.P.root.position;near=Math.hypot(p.x-o.cx,p.z-o.cz)<1.6}const g=near?1:0;if(o.open!==g){if((o.open===0&&g)||(o.open===1&&!g))o.swing&&g?sfx.bar():sfx.door();const n=T.MathUtils.clamp(o.open+Math.sign(g-o.open)*dt*2.6,0,1);B.setDoor(o,n)}}
 for(const c of B.chairs)if(c.roll){const r=c.roll;r.t+=dt;const u=r.t<.35?1-(1-r.t/.35)**3:r.t>(r.hold||5.2)?Math.max(0,1-(r.t-(r.hold||5.2))/.9):1;c.position.set(c.home.x+r.x*u,0,c.home.z+r.z*u);c.rotation.y=PI+r.spin*u;if(c.prop?.sitting&&G.phys){c.updateWorldMatrix(true,false);G.phys.put(c.prop,wm.copy(c.matrixWorld).multiply(wt.makeTranslation(c.prop.c.x,c.prop.c.y,c.prop.c.z)))};if(r.t>(r.hold||5.2)+1)c.roll=null}
 for(const P of G.people.values()){
  if(G.out||P.throwTime!=null)limitDesk(P,dt)
  if(P.worker.visit)reviewVisit(P)
  if(P.act)recover(P,dt)
  const close=P.root.parent&&P.root.getWorldPosition(wp).distanceTo(cam.position)
  if(!P.act||P.act.k==='sat'){const facing=P.lookUntil>clock||(close<2.1&&P.worker.state!=='working')||G.meeting?.ids.includes(P.worker.id);P.lookGoal=facing?1:0;P.look.copy(cam.position)}
  if(P.miss){
   const {p,start,target}=P.miss,t=clock-start
   P.glare=0
   if(P.act||P.sleepGoal||t>=2.15)P.miss=null
   else{
    P.lookGoal=1
    if(t<.42&&!p.gone&&!p.tween&&p.body.isValid())target.copy(p.body.translation())
    const u=T.MathUtils.smoothstep(t,.42,.8)
    P.look.lerp(target,1-u)
    P.shake=.19*Math.sin(15*(t-.6))*(1-T.MathUtils.smoothstep(t,.85,1.5))
    P.glare=u*(1-T.MathUtils.smoothstep(t,1.8,2.15))
   }
  }
  if(P.placeKey==='d'&&!P.act){const c=P.desk.chair;if(c.roll){P.root.position.set((c.position.x-c.home.x)*-1,0,-(c.position.z-c.home.z));P.typeGoal=0;if(c.roll.hold===undefined)c.roll.hold=1.9}else P.root.position.set(0,0,0)}
  // Tapping hands always mean a real job is running. Everybody else rests their arms on the desk.
  if(P.placeKey==='d'&&!P.act&&!P.desk.chair.roll){P.tapGoal=P.worker.state==='working'&&!P.noKeys&&!P.sleepGoal&&!starting(P.worker.id)?1:0;P.typeGoal=P.worker.state==='working'||P.dozer?1:0}else P.tapGoal=0
  if(GRIM){P.sleepGoal=P.dozer&&!P.act&&P.placeKey==='d'&&!(P.awake>clock)&&!P.desk.chair.roll?1:0;P.speed=P.sleepGoal?0:.8;snooze(P,close);if(P.sleepGoal&&close<4&&Math.random()<dt*.3)sfx.snore(1-close/4)}
  P.rig.visible=!!P.rag||close<4||personSeen(P) // nobody behind you is drawn
  if(close<7||(frames+P.seed)%3===0)P.update(close<7?dt:dt*3,cam)
  if(close<3.5&&P.tap>.6&&P.type>.6&&Math.random()<dt*7)sfx.key(1-close/3.5)
 }
 answering(dt);ringBells(dt);stepHR(dt);if(GRIM)misery(dt);weather(dt)
 for(const s of sheets)if(s.t<6){s.t+=dt;s.v.y-=2.6*dt;s.v.multiplyScalar(Math.exp(-1.1*dt));if(s.q.position.y>.02){s.q.position.addScaledVector(s.v,dt);s.q.rotation.x+=s.s.x*dt;s.q.rotation.y+=s.s.y*dt}else{s.q.position.y=.012+s.s.z*.0008;s.q.rotation.set(-PI/2,0,s.s.z)}if(s.t>=6)s.q.visible=false}
 sun.target.position.set(cam.position.x-Math.sin(yaw)*4,0,cam.position.z-Math.cos(yaw)*4);if(wide){sun.target.position.set(cam.position.x-Math.sin(yaw)*9,0,cam.position.z-Math.cos(yaw)*9);sun.position.copy(sun.target.position).add(wp.set(...(GRIM?[-9,28,11]:[-17,22,15])))}else sun.position.copy(sun.target.position).add(wp.set(1,8.4,.35))
 if(++frames%6===0){const u=ui.open()||drive?null:aim(),mine=u||nick||drive||ui.open()?null:carHere();let loose=null;if(G.phys&&!ui.open()&&!drive&&!G.phys.held){cam.getWorldDirection(f1);const h=G.phys.ray(cam.position,f1,2.7,true);if(h?.prop&&h.prop.smash!=='pane'&&!(h.prop.stuck>30))loose=h.prop}$('dot').hidden=!!nick;$('dot').classList.toggle('on',!!u||!!loose);$('act').classList.toggle('on',!!u||!!mine);const tip=$('tip'),text=nick?'':mine?'Drive '+ownerOf(mine).name+'’s car':tipFor(u),what=nick?'':loose?(loose.heavy?'Tip over ':'Grab ')+(loose.n[1]===loose.n[1].toUpperCase()?loose.n:loose.n.toLowerCase()):'',id=text+'|'+what;if(tip.dataset.t!==id){tip.dataset.t=id;tip.textContent='';for(const [k,t] of [[pad.used?'X':'E',text],[pad.used?'Y':'Right-click',what]])if(t){const w=document.createElement('span');if(!touch){const b=document.createElement('kbd');b.textContent=k;w.append(b)}w.append(t);tip.append(w)}}}
 viewRooms();loadRooms();warmSkins();if(!G.skipDraw){if(composer)composer.render(dt);else renderer.render(scene,cam);if(over.children.length){renderer.autoClear=false;renderer.setRenderTarget(null);renderer.render(over,cam);renderer.autoClear=true}}
 if(G.quality==='auto'&&!document.hidden&&clock>4&&!window.OFFICE_TEST){if(raw>.029)slow++;else slow=Math.max(0,slow-.5);if(slow>70&&G.level>0){slow=0;setLevel(G.level-1)}}
 if(!window.OFFICE_TEST)requestAnimationFrame(frame)
}
// ---------- what the camera can see ----------
// A room is loaded the first time there is a clear line from the camera to its front, and drawn only while there is one.
// You can only look into a room through its front, which stands on the corridor. So: from the corridor, every front. From inside
// a room, whatever lines up through that room's own front. From the lobby or the car park, whatever lines up through the corridor's mouth.
// FAR is how far away the furniture is drawn, in metres, for each picture quality. Past that a room is one painted front.
const FAR=[24,28,34],EDGE=1.6,MOUTH=-9,view3=new T.Frustum,viewM=new T.Matrix4,box3=new T.Box3,mouth=new T.Box3(new V(MOUTH-.3,0,-EDGE),new V(MOUTH,3,EDGE))
function sight(r,p,z){ // the part of a room's front that could be seen from p, as [from,to] along the corridor, or null
 const a=r.x-r.w/2,b=r.x+r.w/2,s=r.flip?1:-1;let lo=-1e9,hi=1e9
 if(z===r)return [a,b]
 if(z.kind){if(z.flip===r.flip)return null;const k=(r.z-p.z)/(Math.sign(z.z-p.z||s)*Math.max(.02,Math.abs(z.z-p.z)));lo=p.x+(z.x-z.w/2-p.x)*k;hi=p.x+(z.x+z.w/2-p.x)*k}
 else if(p.x<MOUTH){if(s*p.z>=EDGE)return null;if(s*p.z<-EDGE)hi=p.x+(MOUTH-p.x)*(s*EDGE-p.z)/(-s*EDGE-p.z)}
 lo=Math.max(a,lo);hi=Math.min(b,hi);return hi>lo?[lo,hi]:null
}
const ball3=new T.Sphere,personSeen=P=>{P.root.getWorldPosition(ball3.center).y+=.9;ball3.radius=P.act?3:1.7;return view3.intersectsSphere(ball3)} // wide enough for their shadow too
const seesFront=(r,p,z)=>{const q=sight(r,p,z);if(!q)return false;const s=r.flip?1:-1;box3.min.set(q[0]-.1,0,Math.min(s*.6,s*1.8));box3.max.set(q[1]+.1,3.1,Math.max(s*.6,s*1.8));return view3.intersectsBox(box3)}
function cullRooms(){ // four times a second: distances, and things that were carried somewhere else
 const z=zone(cam.position),p=cam.position,B=G.building,X=G.phys,far=B.rooms.length>12?Math.min(24,FAR[G.level]):FAR[G.level];sun.castShadow=G.level>0
 // anything that has been taken somewhere else is drawn wherever it is now, not only when its own room is in view
 const away=G.away=new Set;if(X)for(const q of X.props){if(q.gone||q!==X.held?.prop&&X.moved(q)<.3)continue;const w=X.where(q);if(q!==X.held?.prop&&w.distanceTo(p)>(z==='out'?48:22))continue;const k=q.room.kind,at=zone(w);if(q===X.held?.prop||at!==(k==='out'||k==='hall'||k==='lobby'?k:q.room))away.add(q.room)}
 for(const r of B.rooms){r.gap=z===r?0:Math.hypot(Math.max(0,Math.abs(p.x-r.x)-r.w/2),p.z-r.z);r.near=r.gap<far}
 viewRooms()
 // far off, the smallest things are only a few dots across and no shadow reaches them, so they are not worth drawing
 for(const r of B.rooms)if(r.things){const d=away.has(r)?0:r.gap;for(const q of r.things.children){if(!q.isInstancedMesh)continue;q.userData.cast??=q.castShadow;q.castShadow=q.userData.cast&&d<14;if(!q.geometry.boundingSphere)q.geometry.computeBoundingSphere();q.visible=d<18||q.geometry.boundingSphere.radius>.1}}
}
function viewRooms(){ // every frame
 const B=G.building,away=G.away;if(!B||!away)return;const p=cam.position,z=zone(p);view3.setFromProjectionMatrix(viewM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
 for(const r of B.rooms){
  const sees=z===r||seesFront(r,p,z);r.sees=sees&&r.near;if(r.sees&&!r.ready&&!r.queue)load(r,z===r||G.allNow)
  const here=r.sees&&(r.ready||!!r.queue);r.g.visible=here;if(r.things)r.things.visible=here||r.ready&&away.has(r);r.far.visible=sees&&!r.ready
  if(r.ready&&!r.near)r.far.visible=sees}
 let out=z==='out'||z==='lobby';if(!out)out=z==='hall'?p.x<FAR[G.level]&&view3.intersectsBox(mouth):p.x+(z.x-z.w/2-p.x)*(-z.z-p.z)/(Math.sign(z.z-p.z)*Math.max(.02,Math.abs(z.z-p.z)))<MOUTH&&view3.intersectsBox(mouth)
 G.front=out;if(outside)outside.g.visible=out;B.outer.visible=out
 if(G.phys)for(const [o] of B.loose)if(o.kind==='out'&&o.things)o.things.visible=out||away.has(o)
}
// The first drawing of a shape or a picture sends it to the graphics card, which takes a moment. A room goes over in small loads behind its
// painted front, so the picture never stops. If you are already standing in it, it goes in one.
const loading3=new Set
function load(r,now){
 const q=[];for(const g of [r.g,r.things])g?.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&(o.visible||o.isInstancedMesh)&&o.layers.mask)q.push(o)});for(const o of q)o.layers.mask=0
 r.queue=q;r.now=now;r.open=[];loading3.add(r)
}
function loadRooms(){ // just before drawing
 for(const r of loading3){
  for(const o of r.open)o.frustumCulled=true;r.open.length=0
  if(!r.queue.length){r.ready=true;r.queue=null;r.far.visible=false;loading3.delete(r);continue}
  let n=r.now?1e9:Math.max(5,Math.ceil(16/loading3.size));while(n-->0&&r.queue.length){const o=r.queue.shift();o.layers.mask=1;if(o.frustumCulled){o.frustumCulled=false;r.open.push(o)}if(!r.now&&o.material.map&&!o.material.map.userData.sent){o.material.map.userData.sent=true;n-=3}}
 }
}
// Behind the loading bar, send the nearest rooms over one at a time, so nothing has to load while you walk the hallway. A big office stops at
// 14 rooms or five seconds, and the rest load by sight as before.
async function readyRooms(){
 const p=cam.position,end=performance.now()+5e3,draw=()=>composer?composer.render(0):renderer.render(scene,cam),list=G.building.rooms.filter(r=>!r.ready).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x)).slice(0,14)
 for(const r of list){if(performance.now()>end||!G.building.rooms.includes(r))break;if(!r.queue)load(r,true);r.now=true;loadRooms();const was=[r.g.visible,r.things?.visible];r.g.visible=true;if(r.things)r.things.visible=true;draw();r.g.visible=was[0];if(r.things)r.things.visible=was[1];loadRooms();await new Promise(k=>setTimeout(k))}
 viewRooms()
}
// Somebody new: get their materials ready first, then let them in.
const meet=g=>{const was=renderer.getRenderTarget();if(composer)renderer.setRenderTarget(composer.renderTarget1);renderer.compile(g,cam,scene);renderer.setRenderTarget(was);return new Promise(k=>setTimeout(()=>k(g),500))} // compileAsync can wait for ever if the picture quality changes meanwhile
function recipes(){ // works out how to draw every material, behind the loading bar. It sends no shapes or pictures
 const was=renderer.getRenderTarget();if(composer)renderer.setRenderTarget(composer.renderTarget1);renderer.compile(scene,cam);renderer.setRenderTarget(was)
}
export function setQuality(q){G.quality=q;store.set('quality',q);setLevel(q==='low'?0:q==='medium'?1:touch&&q==='auto'?0:2)}

// ---------- the office's own details ----------
// On your real projects they live with the office, so your phone gets them too. On the tour they stay in this browser.
export async function details(change){
 if(G.mode==='live'){if(change)await api.act({op:'setup',...change});const d=await api.state();await useDetails(d.setup||{});setData(d)}
 else{const was=store.get('setup',{});if(change){const now={...was,...change};store.set('setup',now)}await useDetails(store.get('setup',{}));setData(structuredClone(TOUR))}
}
async function useDetails(s){G.setup=s;await setOffice(s,G.mode==='live'?(s.photo?'winner?v='+s.photo:''):s.photo);document.title=officeName()}
// ---------- start ----------
export async function goLive(silent){
 try{const d=await api.state();G.mode='live';if(d.setup?.look&&!localStorage.getItem('obskyra.mood')&&(d.setup.look!=='nice')!==GRIM){store.set('mood',d.setup.look);location.reload();return true}await useDetails(d.setup||{});setData(d);clearInterval(G.timer);G.timer=setInterval(async()=>{try{setData(await api.state());if(G.lost){G.lost=false;note('Back in touch with the office server')}}catch{if(!G.lost){G.lost=true;note('Lost the office server. Is the black window still open?')}}},2000);return true}
 catch(e){if(!silent)note('Open the office with Start.cmd to use your real projects');return false}
}
export async function goTour(){clearInterval(G.timer);G.mode='tour';await useDetails(store.get('setup',{}));setData(structuredClone(TOUR))}
async function start(){
 const step=n=>$('bar').firstElementChild.style.width=n+'%'
 step(8);makeMaterials();await Promise.all([document.fonts.load('600 40px "Barlow Condensed"'),document.fonts.load('600 20px Barlow'),document.fonts.load('400 20px Barlow')]).catch(()=>{});step(20)
 await loadPhysics().then(()=>G.canSmash=true).catch(e=>console.warn('No physics',e));step(32);await Promise.all([loadPeople(),loadProps(),loadGear().catch(e=>console.warn('No gear',e)),loadClubs().catch(e=>console.warn('No bat or mallet',e)),loadSmoke(),loadBells().catch(e=>console.warn('No bells',e)),loadPosters().catch(e=>console.warn('No photo posters, so the drawn ones stay',e)),asset('sounds').then(loadClips).catch(e=>console.warn('No recordings',e)),loadBoss().catch(e=>console.warn('No portrait',e)),loadOutside().then(()=>outside=new Outside(scene,pm)).catch(e=>console.warn('No outside',e))]);step(45);await arms.load();arms.hold('fists');step(60)
 if(location.protocol.startsWith('http')&&!location.search.includes('tour'))await goLive(true);if(G.mode!=='live')await goTour();step(75)
 const first=[...new Set(G.projects.flatMap(p=>p.workers.map(w=>w.model)))].slice(0,touch?5:10);let n=0;await Promise.all(first.map(m=>loadModel(m).then(g=>{ready[m]=g;step(75+25*++n/first.length)})))
 setQuality(G.quality);staff();cullRooms();G.booted=true;recipes();cam.updateMatrixWorld(true);G.allNow=true;cullRooms();G.allNow=false;loadRooms();const extra=Object.values(ready).map(m=>{const P=new Person(m,'f',1);P.root.position.set(cam.position.x+2,0,cam.position.z);scene.add(P.root);return P});if(composer)composer.render(0);else renderer.render(scene,cam);for(const P of extra){P.root.removeFromParent();P.mixer.stopAllAction();P.root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose()})}await readyRooms();$('boot').style.opacity=0;setTimeout(()=>$('boot').remove(),700)
 if(!window.OFFICE_TEST)requestAnimationFrame(frame);setTimeout(()=>{G.calm=true;wanted()},400) // recordings come last, so nobody waits for them
 if(!G.setup?.done&&(!window.OFFICE_TEST||window.OFFICE_WELCOME))setTimeout(()=>ui.welcome(),500)
 $('held').textContent='';if(!touch)note(G.mode==='tour'?'This is the tour. Use Start.cmd for your real projects.':'Click to look around. Tab opens the directory.')
}
if(window.OFFICE_TEST)G.turn=(a,b)=>look(a,b);if(window.OFFICE_TEST)Object.assign(window,{rung,heard,wake,boss,view,out:()=>outside,air:()=>air,drops,postersUp,visit2:r=>pose(r.x,r.z+(r.flip?1.3:-1.3),r.flip?PI:0,-.2),setData,grab,toss,letGo,tidyUp,strike,popBulb,upkeep,jumpNow:()=>jump=clock+.13,resizeKeep:()=>{const u=view.toDataURL?0:0;frame(window.__t+=16)},snap:()=>{resize();window.__t=(window.__t||0)+16;frame(window.__t);return view.toDataURL('image/jpeg',.9)},T,G,cam,scene,pose,frame,ui,staff,floor,swing,hold,say,hr,callMeeting,zone,free,renderer,aim,use,setQuality,keys,visit,goLive,nav,carHere,driving:()=>drive,getIn,swapCam,bits:()=>bits,smoke:()=>smoke,fixCar,die,getOut,inp,pad,nickNow:()=>nick,hrFake:w=>hrCome(w),mouse:d=>d?swing():release(),visitDesk:D=>{const at=D.frame.localToWorld(new V(.95,0,.95)),to=D.frame.localToWorld(new V(0,0,.72));pose(at.x,at.z,Math.atan2(at.x-to.x,at.z-to.z),-.15)},step:(n,ms=16)=>{G.skipDraw=true;for(let i=0;i<n;i++){window.__t=(window.__t||0)+ms;frame(window.__t)}G.skipDraw=false}})
start().catch(e=>{console.error(e);$('boot').querySelector('p').textContent='The office could not start: '+e.message;$('boot').querySelector('p').className='err'})
$('menu').onclick=()=>{wake();ui.open()==='menu'?ui.close():ui.menu()};$('dir').onclick=()=>{wake();ui.open()==='directory'?ui.close():ui.directory()};$('back').onclick=()=>ui.close();$('bell').onclick=()=>{wake();answerBell()}
