// The floor plan. Rooms are built in their own space: the door is at z=0 and
// the room runs towards -z. Rooms on the south side are turned round.
import * as T from 'three'
import {makeChicken,stillChicken,windowView,makeClub} from './gear.js'
import {makeMallet as plainMallet,makeHorn,makeWater,bucketShape,WATER} from './things.js'
import {ramen,football,Coffee,COFFEE} from './props.js'
import {endWall,swing,outsideReady} from './outside.js'
import {hallOfFame} from './boss.js'
import {nextPoster,startPosters,OFFICE} from './posters.js'
const makeMallet=()=>makeClub('mallet')||plainMallet() // the plain ones are only for when the file is missing
export {makeMallet,makeChicken,makeHorn}
import {Builder,Sign,M,COL,GRIM,canvas,texture,HEAD,BODY} from './kit.js'
const PI=Math.PI,HALF=1.6,H=3,WIDE=GRIM?8.4:10,GAP=GRIM?2.32:2.75
const any=(a,k)=>a[((k%a.length)+a.length)%a.length],fuzz=k=>{const x=Math.sin(k*127.1+3.7)*43758.5;return x-Math.floor(x)}
export const ACCENTS=[0xf0a04b,0x4fb3a5,0x8d86e0,0xe0708a,0x5a9be0,0xa9bf5a]
const CARPETS=['carpetA','carpetC','carpetB','carpetD']

// Try every split of the facilities. Project fronts are equally wide (more
// desks add depth), so filling the shorter row first is optimal for each split.
// Measure in centimetres to keep ties stable when the office is rebuilt.
export function packRooms(core,projects){
 let best,length=Infinity
 for(let mask=0;mask<2**core.length;mask++){
  const rows=[[],[]],used=[0,0]
  function put(r,side){rows[side].push(r);used[side]+=Math.round(r.w*100)}
  core.forEach((r,i)=>put(r,(mask>>i)&1))
  for(const r of projects)put(r,used[1]<=used[0]?1:0)
  const end=Math.max(...used)
  if(end<length){length=end;best={north:rows[1],south:rows[0]}}
 }
 return best
}

// One hiring desk at the end. Reserve room beyond the last row for seating.
export const seatsFor=p=>p.workers.length+1
const teamDepth=p=>Math.max(GRIM?7.4:8.2,2.55+GAP*Math.floor(p.workers.length/2)+4.65)

export class Building{
 constructor(scene,outside){this.outside=outside;this.group=new T.Group;scene.add(this.group);this.rooms=[];this.solid=[];this.doors=[];this.hot=[];this.signs=[];this.desks=[];this.vacant=[];this.chairs=[];this.disposables=[];this.bulbs=[];this.cctv=[];this.drips=[];this.loose=[];this.extra=[]}
 wall(x0,x1,z0,z1,h=H,see=false,soft=false){this.solid.push([Math.min(x0,x1),Math.max(x0,x1),Math.min(z0,z1),Math.max(z0,z1),h,see,soft])}
 // where movable furniture normally stands: staff walk round it, physics handles the rest
 soft(r,x,z,w,d,h=.8,see=false){this.block(r,x,z,w,d,h,see,true)}
 // local box in a room to a world collider
 block(r,x,z,w,d,h=H,see=false,soft=false){const s=r.flip?-1:1;const X=r.x+s*x,Z=r.z+s*z;this.wall(X-w/2,X+w/2,Z-d/2,Z+d/2,h,see,soft)}
 touch(r,x,y,z,w,h,d,data){const m=new T.Mesh(new T.BoxGeometry(w,h,d));m.visible=false;m.position.set(x,y,z);r.g.add(m);m.userData=data;this.hot.push(m);return m}
 sign(r,...a){const s=new Sign(r.g||r,...a);this.signs.push(s);return s}
 build(projects){startPosters();this.spare=GRIM?0:Math.max(0,OFFICE.length-3*projects.length)
  const list=projects.map(p=>({kind:'team',project:p,seats:seatsFor(p),w:WIDE,d:teamDepth(p)}))
  const core=[{kind:'hr',name:'Human Resources',w:6,d:6},{kind:'meeting',name:'Meeting Room',w:9.4,d:7},{kind:'kit',name:'Equipment',w:6,d:6},{kind:'lounge',name:GRIM?'Break Room':'Lounge',w:10,d:7.6}]
  const {north,south}=packRooms(core,list)
  const X0=-9;let x=X0;for(const r of north){r.x=x+r.w/2;r.z=-HALF;x+=r.w}const nEnd=x
  x=X0;for(const r of south){r.x=x+r.w/2;r.z=HALF;r.flip=true;x+=r.w}const sEnd=x
  this.end=Math.max(nEnd,sEnd);this.start=X0
  this.hall(X0,this.end,nEnd,sEnd);this.lobby(X0-.14)
  let accent=0
  for(const r of [...north,...south]){
   r.g=new T.Group;r.g.position.set(r.x,0,r.z);if(r.flip)r.g.rotation.y=PI;this.group.add(r.g);this.rooms.push(r)
   r.name??=r.project.name;r.color=r.kind==='team'?ACCENTS[projects.indexOf(r.project)%ACCENTS.length]:({hr:0xe0708a,meeting:0x5a9be0,kit:0xf0a04b,lounge:0x4fb3a5})[r.kind]
   r.css='#'+r.color.toString(16).padStart(6,'0');this.shell(r);this[r.kind](r,accent);if(r.kind==='team')accent++
   r.b.done();if(r.b.props)this.loose.push([r,r.b.props]);r.g.updateMatrixWorld(true)
  }
  // a single painted front for each room, shown instead of the real one when it is far down the corridor
  for(const r of this.rooms){r.far=new T.Group;r.far.position.copy(r.g.position);r.far.rotation.copy(r.g.rotation);r.far.visible=false;this.group.add(r.far);const b=new Builder(r.far)
   for(const [y,h,c] of GRIM?[[.48,.96,0x46513f],[1.68,1.44,0x5d573f],[2.4+(H-2.4)/2,H-2.4,COL.ink]]:[[.48,.96,0xc3ccd8],[1.68,1.44,0x9aa3b2],[2.4+(H-2.4)/2,H-2.4,COL.ink]])b.box(0,y,0,r.w,h,.08,c,'matte')
   b.box(0,2.4,.06,r.w,.05,.05,r.color,'matte');for(let x=-r.w/2;x<=r.w/2;x+=1.2)b.box(x,1.68,.05,.06,1.44,.05,COL.ink,'matte');b.done(false)}
  this.group.updateMatrixWorld(true)
 }
 floor(g,x,z,w,d,mat){
  const b=new Builder(g);b.box(x,-.05,z,w,.1,d,0xffffff,mat);b.done(false)
  // soft darkening where the floor meets the walls
  const c=canvas(128,128),im=c.createImageData(128,128);for(let j=0;j<128;j++)for(let i=0;i<128;i++){const u=Math.min(i,127-i)/127*w,v=Math.min(j,127-j)/127*d,k=.34*Math.exp(-u/.33)+.34*Math.exp(-v/.33);im.data[(j*128+i)*4+3]=255*Math.min(.6,k);im.data[(j*128+i)*4+2]=20}c.putImageData(im,0,0)
  const t=texture(c),m=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-PI/2),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));m.position.set(x,.004,z);g.add(m);this.disposables.push(t,m.material,m.geometry)
 }
 ceiling(b,x0,x1,z0,z1,lights){
  b.box((x0+x1)/2,H+.05,(z0+z1)/2,x1-x0,.1,z1-z0,0xffffff,'tile')
  for(const [x,z,w=1.2,d=.6] of lights){b.box(x,H-.004,z,w+.05,.03,d+.05,COL.pale,'satin');if(GRIM){const k=fuzz(x*3.1+z*7.7+b.g.id);b.box(x,H-.012,z,w,.03,d,k<.42?0x57513f:0xffffff,k<.42?'satin':k<.7?'glowB':'glowA')}else b.box(x,H-.012,z,w,.03,d,0xf4f8ff,'glow')}
  if(GRIM){for(const z of [z0+.35,z0+.55]){b.cyl((x0+x1)/2,H-.2,z,.1,x1-x0,0x6b4a34,'metal',0,0,PI/2,12);for(let x=x0+.8;x<x1;x+=2.2)b.cyl(x,H-.2,z,.13,.09,0x4a3a2c,'metal',0,0,PI/2,12)}}
 }
 plain(b,x0,z0,x1,z1,side=0){ // finished wall with skirting, cornice and panel joints
  const L=Math.hypot(x1-x0,z1-z0),ang=-Math.atan2(z1-z0,x1-x0)
  b.at((x0+x1)/2,0,(z0+z1)/2,ang,()=>{
   if(GRIM){b.box(0,.62,0,L,1.24,.12,0x5f6d58,'plaster');b.box(0,2.12,0,L,1.76,.12,0xa8a082,'plaster');for(const s of side?[side]:[-1,1]){b.box(0,1.25,s*.062,L,.05,.008,0x34392f,'matte');b.box(0,.05,s*.064,L,.1,.012,COL.ink,'matte')}return}
   b.box(0,H/2,0,L,H,.12,COL.wall,'matte')
   for(const s of side?[side]:[-1,1]){
    b.box(0,.06,s*.068,L,.12,.018,COL.ink,'satin');b.box(0,H-.09,s*.07,L,.18,.022,COL.cubicle,'satin');b.box(0,H-.19,s*.068,L,.012,.02,COL.ink,'satin')
    for(let u=-L/2+1.25;u<L/2-.2;u+=1.25)b.box(u,1.5,s*.0615,.012,2.6,.004,0xaab3c0,'matte')
   }
  })
 }
 hall(x0,x1,nEnd,sEnd){
  const b=new Builder(this.group),lights=[];for(let x=x0+1.5;x<x1;x+=2.5)lights.push([x,0])
  this.floor(this.group,(x0+x1)/2,0,x1-x0,HALF*2,'vinyl');this.ceiling(b,x0,x1,-HALF,HALF,lights)
  if(nEnd<x1){this.plain(b,nEnd,-HALF-.06,x1,-HALF-.06);this.wall(nEnd,x1,-HALF-.12,-HALF)}
  if(sEnd<x1){this.plain(b,sEnd,HALF+.06,x1,HALF+.06);this.wall(sEnd,x1,HALF,HALF+.12)}
  // far end: a tall frosted window
  this.wall(x1,x1+.2,-HALF,HALF);const out=windowView(x1+.05)
  if(out){ // a real opening with the outside behind it
   this.group.add(out);for(const s of [-1,1])b.box(x1+.15,1.5,s*1.41,.3,3,.38,COL.wall);b.box(x1+.15,.19,0,.3,.38,2.44,COL.wall);b.box(x1+.15,2.86,0,.3,.28,2.44,COL.wall);b.box(x1+.14,.4,0,.36,.04,2.5,COL.pale,'satin')
  }else{b.box(x1+.12,1.5,0,.1,3,HALF*2,COL.wall);b.box(x1+.05,1.55,0,.03,2.3,2.4,GRIM?0x4f4a38:0xdfeaff,'glow')}
  if(GRIM)for(let z=-1.05;z<1.1;z+=.21)b.cyl(x1-.04,1.55,z,.03,2.4,COL.ink,'metal')
  for(const z of [-1.22,-.4,.4,1.22])b.box(x1+.02,1.55,z,.05,2.4,.05,COL.ink,'satin');for(const y of [.38,1.55,2.72])b.box(x1+.02,y,0,.05,.05,2.49,COL.ink,'satin')
  // a run of handrail-height trim and wayfinding
  for(let x=x0+7;x<x1-3;x+=10){for(const u of [-.8,.8])b.box(x+u,2.95,0,.02,.12,.02,COL.steel,'metal');this.way??=[];const s=[new Sign(this.group,x,2.72,.028,1.86,.32,0,{px:260}),new Sign(this.group,x,2.72,-.028,1.86,.32,PI,{px:260})];b.loose({n:'Hanging sign',kg:5,stuck:3,snd:'metal',price:85,attach:s.map(q=>q.mesh)},()=>b.box(x,2.72,0,1.9,.36,.05,COL.ink,'satin'));this.signs.push(...s);this.way.push(...s)}
  // extinguisher, bin and planters between doors
  for(let x=x1-1.2,i=0;i<2;i++){const z=i?1.2:-1.2;planter(b,x,z,1.25);this.wall(x-.2,x+.2,z-.2,z+.2,1,false,true)}
  b.done();this.loose.push([{g:this.group,kind:'hall'},b.props||[]])
 }
 lobby(x1){
  const x0=x1-9,z=4.5,b=new Builder(this.group),g=this.group
  this.floor(g,(x0+x1)/2,0,9,9,'vinyl');this.ceiling(b,x0,x1,-z,z,[[x0+2,-2.7],[x0+2,0],[x0+2,2.7],[x0+4.8,-2.7],[x0+4.8,0],[x0+4.8,2.7],[x0+7.4,-2.7],[x0+7.4,0],[x0+7.4,2.7]])
  this.plain(b,x0,-z-.06,x1,-z-.06,1);this.plain(b,x0,z+.06,x1,z+.06,-1);this.wall(x0,x1,-z-.12,-z);this.wall(x0,x1,z,z+.12)
  this.plain(b,x1+.06,-z,x1+.06,-1.05,1);this.plain(b,x1+.06,1.05,x1+.06,z,1);this.wall(x1,x1+.12,-z,-1.05);this.wall(x1,x1+.12,1.05,z)
  b.box(x1+.06,2.72,0,.16,.56,2.1,COL.ink,'satin')
  this.door({g,x:x1+.06,z:0,w:2.1,axis:'z',cx:x1,cz:0})
  // the end wall: a real door with the car park behind it. If the outside did not load, it is a shuttered window.
  const way=outsideReady();if(way)endWall(b,this);else{this.wall(x0-.1,x0,-z,z);b.box(x0-.03,.1,0,.1,.2,9,COL.ink,'satin');b.box(x0-.03,2.9,0,.1,.2,9,COL.ink,'satin');for(let i=-3;i<=3;i++)b.box(x0-.03,1.5,i*1.5,.08,2.8,.06,COL.ink,'satin');b.box(x0-.25,1.5,0,.02,3,9,GRIM?0x3c3a30:0xcfe0f8,'glow')}
  // logo wall and reception desk
  b.box(x1-3.2,1.5,-z+.06,4.2,2.3,.06,COL.ink,'satin');for(let i=0;i<22;i++)b.box(x1-5.9-.09*i,1.5,-z+.05,.045,2.9,.06,COL.oak,'satin')
  this.logo=new Sign(g,x1-3.2,1.62,-z+.095,3.7,1.1,0,{px:260});this.signs.push(this.logo)
  b.soft(x1-3.2,.53,-1.9,3.2,1.06,.18,COL.cubicle,'satin',.03);b.soft(x1-3.2,1.09,-1.98,3.4,.05,.5,COL.oak,'satin',.02);b.box(x1-3.2,.3,-1.8,3.22,.03,.02,0xffc98a,'glow');b.soft(x1-3.2,.75,-2.35,3.1,.04,.6,COL.oak,'satin',.015);this.wall(x1-4.9,x1-1.5,-2.65,-1.75,1.1,false,true);this.extra.push([x1-4.8,x1-1.6,0,1.06,-1.99,-1.81],[x1-4.9,x1-1.5,1.065,1.115,-2.23,-1.73],[x1-4.75,x1-1.65,.6,.77,-2.65,-2.05])
  b.shade(x1-3.2,-2,4.2,1.7);b.loose({n:'Monitor',kg:4,smash:'crt',snd:'plastic',price:120},()=>monitor(b,x1-3.7,.772,-2.3,PI));mugAt(b,x1-2.6,.772,-2.35,0xf0a04b);this.extra.push([x1-1,x1,2.45,3,-1.05,1.05])
  sofa(b,x0+3.6,3.55,PI,2.3,GRIM?0x4c4436:0x475a78);this.wall(x0+2.4,x0+4.8,3.1,4.1,.8,false,true);sofa(b,x0+.95,2.62,PI/2,1.9,GRIM?0x4c4436:0x475a78);this.wall(x0+.45,x0+1.45,1.62,3.62,.8,false,true)
  {const X=x0+3.3,Z=2.05;b.loose({n:'Table',kg:9,snd:'wood',price:60,cols:[[X,.38,Z,.8,.04,.8],[X,.18,Z,.09,.32,.09],[X,.02,Z,.46,.03,.46]]},()=>{b.cyl(X,.38,Z,.9,.04,COL.oak,'satin',0,0,0,28);b.cyl(X,.19,Z,.07,.38,COL.steel,'metal');b.cyl(X,.02,Z,.5,.03,COL.steel,'metal',0,0,0,24)});mugAt(b,X+.1,.403,Z+.05,0x4fb3a5)}b.shade(x0+3.3,2.05,1.5,1.5);this.wall(x0+2.9,x0+3.7,1.65,2.45,.5,false,true)
  for(const [x,zz] of [[x0+.8,-3.8],[x0+.5,4.16],[x1-.6,-3.9]]){planter(b,x,zz,1.7);this.wall(x-.25,x+.25,zz-.25,zz+.25,1.2,false,true)}
  if(GRIM)this.lobbyGrim(b,x0,x1);if(way&&GRIM){const s=new Sign(g,x0+.012,2.67,0,1.86,.42,PI/2,{px:260});s.set('Way out. Bosses only.','','#e2483a','#17140f');this.signs.push(s)}
  hallOfFame(b,g,this.signs,x0,x1);this.share({b},[1,x0+6.3,1.8,z-.015,PI],[5,x0+7.5,1.8,z-.015,PI])
  // building directory
  b.box(x1-.0,1.6,2.75,.05,1.7,2.3,COL.ink,'satin');this.boardSign=new Sign(g,x1-.03,1.6,2.75,2.2,1.6,-PI/2,{px:300});this.signs.push(this.boardSign)
  const m=new T.Mesh(new T.BoxGeometry(.3,1.8,2.4));m.visible=false;m.position.set(x1-.1,1.6,2.75);m.userData={act:'directory',tip:'Directory'};g.add(m);this.hot.push(m)
  b.done();this.loose.push([{g:this.group,kind:'lobby'},b.props||[]])
  if(way&&this.outside){const o=new Builder(this.group);this.outside.loose(o);o.done();this.loose.push([{g:this.outer=new T.Group,kind:'out'},o.props||[]]);this.outer.add(o.g);this.group.add(this.outer);this.solid.push(...this.outside.solid);this.extra.push(...this.outside.extra)}
 }
 door(o){ // sliding pair, opens as you walk up
  const leaf=o.w/2,b=[-1,1].map(s=>{const k=new Builder(o.g);k.box(0,1.22,0,leaf-.02,2.36,.018,0xffffff,'glass');for(const y of [.06,2.38])k.box(0,y,0,leaf,.1,.045,COL.ink,'satin');for(const u of [-1,1])k.box(u*(leaf/2-.025),1.22,0,.05,2.4,.045,COL.ink,'satin');k.box(-s*(leaf/2-.12),1.1,.04,.025,.5,.025,0xcfd6de,'metal');k.box(-s*(leaf/2-.12),1.1,-.04,.025,.5,.025,0xcfd6de,'metal');k.done(false);const g=k.g;if(o.axis==='z')g.rotation.y=PI/2;return [g,s]})
  o.leaves=b;o.open=0;this.doors.push(o);this.setDoor(o,0)
 }
 setDoor(o,v){o.open=v;if(o.swing)return swing(o,v);for(const [g,s] of o.leaves){const off=s*(o.w/4+v*(o.travel??o.w/2-.09));if(o.axis==='z')g.position.set(o.x,0,o.z-off);else g.position.set(o.x+off,0,o.z)}}
 shell(r){
  const b=r.b=new Builder(r.g),w=r.w,d=r.d,D=1.9
  const L=[];for(let z=-1.6;z>-d+.8;z-=2.6)for(const x of w>8?[-3.1,0,3.1]:[-1.5,1.5])L.push([x,z])
  const at=r.kind==='team'?CARPETS[this.rooms.filter(q=>q.kind==='team').length%4-1]||'carpetA':({hr:'carpetB',meeting:'carpetA',kit:'rubber',lounge:'wood'})[r.kind]
  this.floor(r.g,0,-d/2,w,d,at);this.ceiling(b,-w/2,w/2,-d,0,L)
  this.plain(b,-w/2,0,-w/2,-d);this.plain(b,w/2,0,w/2,-d);this.plain(b,-w/2,-d,w/2,-d)
  this.block(r,-w/2,-d/2,.16,d);this.block(r,w/2,-d/2,.16,d);this.block(r,0,-d,w,.16)
  // glazed front
  const side=(w-D)/2
  for(const s of [-1,1]){
   const cx=s*(D/2+side/2);this.block(r,cx,0,side,.12,.94);this.block(r,cx,0,side,.12,H,true,true)
   b.box(cx,.45,0,side,.9,.11,GRIM?0x5f6d58:0xc5ccd6,GRIM?'plaster':'matte');b.box(cx,.06,0,side,.12,.135,COL.ink,'satin');b.box(cx,.92,0,side,.05,.13,COL.ink,'satin')
   const n=Math.round(side/1.35),pw=side/n-.06;for(let i=0;i<n;i++){const X=s*(D/2+(i+.5)*side/n);b.loose({n:'Window',kg:7,stuck:1e9,smash:'pane',snd:'glass',price:120,box:[X,1.68,0,pw,1.46,.024]},()=>{b.box(X,1.68,0,pw,1.48,.02,0xffffff,'glass');b.box(X,1.5,0,pw,.05,.024,0xeaf2fb,'frost');b.box(X,1.38,0,pw,.1,.024,r.color,'frost')})}
   for(let i=0;i<=n;i++)b.box(s*(D/2+i*side/n),1.45,0,.055,2.1,.12,COL.ink,'satin')
   {const f=r.flip?-1:1,X=r.x+f*cx;this.extra.push([X-side/2,X+side/2,2.42,3,r.z-.07,r.z+.07])}
  }
  b.box(0,2.73,0,w,.56,.14,COL.ink,'satin');b.box(0,2.445,0,w,.025,.15,r.color,'glow')
  this.door({g:r.g,x:0,z:0,w:D,axis:'x',cx:r.x,cz:r.z})
  r.title=this.sign(r,0,2.73,.075,Math.min(4.2,w-1),.42,0,{px:300});r.inner=this.sign(r,0,2.73,-.075,2.4,.36,PI,{px:260});r.inner.set('Corridor','',r.css)
  this.extra.push([r.x-D/2,r.x+D/2,2.45,3,r.z-.07,r.z+.07])
  // blade sign that sticks out into the corridor
  r.blades=[this.sign(r,D/2+.302,2.25,.36,.6,.34,-PI/2,{px:320}),this.sign(r,D/2+.338,2.25,.36,.6,.34,PI/2,{px:320})];b.loose({n:'Door sign',kg:2,stuck:1.4,snd:'metal',price:35,attach:r.blades.map(q=>q.mesh)},()=>b.box(D/2+.32,2.25,.36,.03,.36,.62,COL.ink,'satin'))
 }
 team(r,k){
  const b=r.b,p=r.project,d=r.d
  // wall screen
  r.screen=this.sign(r,0,1.62,-d+.176,4.36,2.36,0,{px:250});b.loose({n:'Wall screen',kg:60,stuck:1e9,smash:'crt',snd:'glass',price:900,screen:r.screen,attach:[r.screen.mesh]},()=>b.soft(0,1.62,-d+.14,4.5,2.5,.06,COL.black,'gloss',.02));this.touch(r,0,1.6,-d+.3,4.5,2.6,.4,{act:'launch',room:r,tip:'Look at the board'})
  if(!GRIM)for(let i=0;i<3;i++)this.poster(r,(i%2?1:-1)*(r.w/2-.075),2.44,-1.05-(i>1?GAP*2.02:0),i%2?-PI/2:PI/2)
  if(!GRIM)for(const s of [-1,1])for(let i=0;i<9;i++)b.box(s*(2.55+i*.1),1.4,-d+.09,.05,2.75,.05,i%2?COL.oak:COL.walnut,'satin')
  for(let i=0;i<r.seats;i++){const w=(p.seating||p.workers)[i]||null,s=i%2?1:-1,z=-2.55-GAP*Math.floor(i/2);this.desk(r,s*(r.w/2-.62),z,s<0?PI/2:-PI/2,w,i)}
  // Keep the path to the board clear, with the sofa facing into the room.
  for(const side of GRIM?[-1]:[-1,1]){
   const x=side*(r.w/2-.62)
   sofa(b,x,-d+2,-side*PI/2,1.9,GRIM?0x4c4436:0x55657f)
   this.soft(r,x,-d+2,.95,1.9,.8)
  }
  if(GRIM)return this.teamGrim(r)
  b.at(0,0,-Math.min(4.3,d/2),0,()=>{b.shade(0,0,3.4,1.6);b.loose({n:'Planter box',kg:28,snd:'wood',price:140,box:[0,.25,0,2.4,.5,.5]},()=>{b.soft(0,.24,0,2.4,.48,.5,COL.oak,'satin',.02);b.box(0,.485,0,2.3,.02,.4,0x2f241d,'matte')});for(let i=0;i<7;i++)plantlet(b,-.99+i*.33,.497,.05*(i%2),1.05+.2*(i%2),i)});this.soft(r,0,-Math.min(4.3,d/2),2.4,.5,.5)
  for(const side of [-1,1])planter(b,side*(r.w/2-.5),-d+.55,1.35)
  planter(b,-r.w/2+.45,-.5,1.35);this.soft(r,-r.w/2+.45,-.5,.4,.4,1);
  // notice board by the door
  b.box(r.w/2-.08,1.55,-.95,.03,.9,1.2,COL.oak,'satin');for(let i=0;i<7;i++)b.box(r.w/2-.1,1.32+.2*(i%3)+(i%2)*.05,-.55-.13*i,.006,.17,.13,[0xf5f6f8,0xffd98a,0xa9d8cf,0xf0b3a0][i%4],'matte',0,0,0)
 }
 desk(r,x,z,ry,worker,i){
  const b=r.b,k=i+r.x*3|0,seat=new T.Group,f=new T.Group;f.position.set(x,0,z);f.rotation.y=ry;r.g.add(f)
  const holder={g:f},D={worker,room:r,index:i,frame:f,seat,vacant:!worker,props:[]},own=(o,fn)=>{const p=b.loose({desk:D,...o},fn);D.props.push(p);return p}
  f.add(seat);seat.position.set(0,0,.74);seat.rotation.y=PI
  D.keyboard=new T.Group;D.keyboard.position.set(0,.755,.17);f.add(D.keyboard);D.rest=D.keyboard.clone();f.add(D.rest)
  D.sign=this.sign(holder,0,1.72,-.44,1.5,.42,0,{px:340});D.monitor=this.sign(holder,0,1.075,-.2,.86,.484,0,{px:720})
  b.at(x,0,z,ry,()=>{
   own({n:'Partition',kg:13,snd:'wood',price:45,cols:[[0,.68,-.47,2.02,1.36,.09],[0,1.72,-.47,1.5,.44,.05]],attach:[D.sign.mesh]},()=>{
    b.soft(0,.68,-.47,2.02,1.36,.07,COL.cubicle,'cloth',.015);b.box(0,1.37,-.47,2.04,.035,.085,COL.ink,'satin')
    for(let j=0;j<5;j++)b.box(-.86+.13*j,1.16+.07*(j%2),-.431,.1,.1,.003,[0xffe08a,0xf5f6f8,0xffb59a,0xb9e3da,0xf5f6f8][(j+k)%5],'matte',0,0,.08*(j%3-1))
    for(const s of [-.62,.62])b.box(s,1.46,-.47,.025,.2,.025,COL.ink,'metal');b.box(0,1.72,-.47,1.56,.48,.04,COL.ink,'satin')})
   for(const s of [-1,1])own({n:'Partition',kg:8,snd:'wood',price:30,box:[s*1.06,.635,.07,.07,1.27,1.08]},()=>{b.soft(s*1.06,.62,.06,.06,1.24,1.06,COL.cubicle2,'cloth',.015);b.box(s*1.06,1.25,.06,.075,.03,1.08,COL.ink,'satin');b.box(s*1.06,.62,.6,.075,1.24,.03,COL.steel,'metal')})
   D.top=own({n:'Desk',kg:30,snd:'wood',price:95,cols:[[0,.735,-.03,2,.04,.78],[-.78,.36,.02,.4,.7,.6],[.93,.36,-.02,.05,.7,.66],[0,.45,-.4,1.3,.5,.03]]},()=>{
    b.soft(0,.735,-.03,2.02,.04,.78,COL.oak,'satin',.012);b.box(0,.45,-.4,1.96,.5,.02,COL.steel,'satin')
    b.soft(-.78,.36,.02,.4,.66,.6,COL.white,'satin',.015);for(let j=0;j<3;j++){b.box(-.78,.15+.21*j,.325,.37,.19,.012,0xe6e9ee,'satin');b.box(-.78,.2+.21*j,.337,.12,.012,.012,COL.steel,'metal')}
    b.box(.93,.36,-.02,.04,.7,.66,COL.steel,'satin');b.soft(.06,.7565,.17,.8,.004,.32,GRIM?0x4a3f30:0x2a3444,'cloth',.002)})
   D.screenProp=own({n:'Monitor',kg:GRIM?11:4.5,smash:'crt',snd:'plastic',price:GRIM?35:180,screen:D.monitor,attach:[D.monitor.mesh]},()=>monitor(b,0,.76,-.24,0,1))
   own({n:'Computer',kg:8,smash:'pc',snd:'metal',price:GRIM?60:650},()=>{
    if(GRIM){b.soft(.76,.955,-.12,.24,.38,.42,0x968c72,'satin',.01);b.box(.76,1.08,.093,.18,.035,.006,0x2b2825,'satin');b.box(.76,1.02,.093,.18,.02,.006,0x5d5644,'satin');b.box(.82,.82,.093,.02,.02,.006,0x6fd06a,'glow')}
    else{b.soft(.76,.992,-.14,.2,.46,.42,COL.black,'gloss',.012);b.box(.76,.99,.075,.17,.42,.006,0x2a3140,'gloss');for(let j=0;j<2;j++)b.geo(new T.TorusGeometry(.055,.006,6,24),.76,.9+.16*j,.08,1,1,1,r.color,'glow')}})
   D.keys=own({n:'Keyboard',kg:.7,snd:'plastic',price:15,box:[0,.7735,.17,.42,.026,.14],attach:[D.keyboard]},()=>{b.soft(0,.77,.17,.42,.018,.14,0x20252e,'satin',.006);for(let j=0;j<4;j++)for(let i=0;i<14;i++)b.box(-.189+i*.029,.782,.122+j*.031,.023,.008,.024,j===3&&i>3&&i<9?0xaab4c2:(i+j*3+k)%17?0xd9dfe7:r.color,'satin')})
   D.mouse=own({n:'Mouse',kg:.12,snd:'plastic',price:8},()=>b.soft(.3,.777,.18,.06,.03,.1,0x20252e,'gloss',.014))
   D.props.push(mugAt(b,-.42,.7565,.12,GRIM?0x8d8468:[0xf5f6f8,0xf0a04b,0x4fb3a5,0xe0708a,0x5a9be0][k%5],D))
   own({n:'Notebook',kg:.4,snd:'paper',price:4,papers:4},()=>b.soft(-.68,.769,.16,.2,.018,.27,[0xc8663a,0x35506f,0x3f6b55][k%3],'satin',.004))
   own({n:'Pen pot',kg:.3,snd:'metal',price:5,box:[.55,.82,-.05,.075,.12,.075]},()=>{b.cyl(.55,.811,-.05,.07,.1,COL.ink,'metal');for(let j=0;j<4;j++)b.rod([.55,.8,-.05],[.53+.016*j,.94+.012*(j%2),-.065+.01*j],.008,[0xf0a04b,0xf5f6f8,0x5a9be0,0xe0708a][j],'satin')})
   own({n:'Bin',kg:1.3,round:true,snd:'metal',price:9,papers:7},()=>{b.cyl(.7,.155,.3,.2,.3,GRIM?0x5e584e:0x3a4354,'metal',0,0,0,18,.27);for(let j=0;j<5;j++)b.ball(.7+.05*Math.sin(j*2.4),.3,.3+.05*Math.cos(j*2.4),.08,.07,.08,0xd8d2c0,'matte',j,j)})
   if(GRIM)deskJunk(b,k,own);else if(k%2)D.props.push(plantlet(b,-.86,.757,-.2,.9,k));else own({n:'Lamp',kg:1.4,snd:'metal',price:28,cols:[[-.86,.785,-.2,.17,.04,.17],[-.86,.94,-.22,.03,.26,.03],[-.76,1.13,-.15,.1,.04,.06]]},()=>{b.cyl(-.86,.775,-.2,.13,.02,COL.ink,'metal');b.rod([-.86,.78,-.2],[-.86,1.08,-.24],.014,COL.ink);b.rod([-.86,1.08,-.24],[-.7,1.16,-.08],.014,COL.ink);b.cyl(-.67,1.14,-.06,.12,.06,COL.ink,'satin',.5,0,.3,16,.05)})
   b.shade(0,.1,2.9,2.3);b.shade(0,.72,1,1)
   D.chairProp=chairAt(b,0,.74,PI,'',{desk:D,under:seat})
  })
  D.chair=new T.Object3D;D.chair.position.copy(seat.position);D.chair.rotation.y=PI;D.chair.prop=D.chairProp;f.add(D.chair);this.chairs.push(D.chair)
  const u=worker?{act:'desk',desk:D,tip:''}:{act:'hire',room:r,i,tip:'Free desk'};this.touch(holder,0,1.05,-.1,1.9,1.5,.8,u);D.body=this.touch(holder,0,.85,.72,.75,1.5,.75,u)
  this.soft(r,x,z,1.2,2.16,1.3,true)
  ;(worker?this.desks:this.vacant).push(D)
 }
 meeting(r){
  const b=r.b,z=-3.4
  b.loose({n:'Meeting table',kg:46,snd:'wood',price:380,cols:[[0,.73,z,5,.06,1.5],[-1.6,.36,z,.14,.66,.9],[1.6,.36,z,.14,.66,.9],[-1.6,.03,z,.5,.05,1.1],[1.6,.03,z,.5,.05,1.1]]},()=>{b.soft(0,.73,z,5,.06,1.5,COL.oak,'satin',.03);for(const s of [-1.6,1.6]){b.soft(s,.36,z,.12,.7,.9,COL.ink,'satin',.02);b.box(s,.02,z,.5,.03,1.1,COL.steel,'metal')}});b.shade(0,z,6.6,3);this.soft(r,0,z,5,1.5,.76)
  {const X=r.w/2-.075;this.share(r,[3,-X,1.75,-3.5,PI/2],[7,X,1.75,-3.5,-PI/2],[11,-X,1.75,-2.1,PI/2],[12,-X,1.75,-4.9,PI/2],[14,X,1.75,-2.1,-PI/2])}
  r.seats=[];for(let i=0;i<4;i++){const x=-1.8+i*1.2,g=new T.Group;g.position.set(x,0,z-1.12);r.g.add(g);r.seats.push({g,prop:chairAt(b,x,z-1.12,0,'',{under:g})});b.loose({n:'Agenda',kg:.05,snd:'paper',price:1,papers:3,flutter:true},()=>b.box(x,.7665,z+.32,.42,.01,.3,COL.white,'matte'))}
  for(let i=0;i<4;i++)chairAt(b,-1.8+i*1.2,z+1.15,PI+(i%2?.2:-.15),'',{})
  r.screen=this.sign(r,0,1.7,-r.d+.176,3.76,1.76,0,{px:260});b.loose({n:'Meeting screen',kg:45,stuck:1e9,smash:'crt',snd:'glass',price:700,screen:r.screen,attach:[r.screen.mesh]},()=>b.soft(0,1.7,-r.d+.14,3.9,1.9,.06,COL.black,'gloss',.02))
  this.touch(r,0,1.6,-r.d+.3,3.9,2,.4,{act:'meeting',tip:'Call a meeting'});this.touch(r,0,.8,z,5,.6,1.5,{act:'meeting',tip:'Call a meeting'})
  b.loose({n:'Conference phone',kg:.9,round:true,snd:'plastic',price:90},()=>b.cyl(0,.777,z,.28,.03,COL.black,'gloss'));b.loose({n:'Water jug',kg:1.2,round:true,smash:'glass',snd:'glass',price:12,spill:[0x5b6f78,1.1,.45]},()=>b.cyl(.55,.873,z-.1,.1,.22,0xcfe0ee,'gloss'));for(const x of [.75,.88])b.loose({n:'Glass',kg:.2,round:true,smash:'glass',snd:'glass',price:3},()=>b.cyl(x,.813,z-.05,.06,.1,0xdfeaf4,'gloss'))
  planter(b,-r.w/2+.55,-r.d+.55,1.6);planter(b,r.w/2-.55,-r.d+.55,1.6);b.loose({n:'Sideboard',kg:34,snd:'wood',price:160},()=>b.soft(r.w/2-.4,.452,-3.4,.5,.9,2.2,COL.oak,'satin',.015));this.soft(r,r.w/2-.4,-3.4,.5,2.2,.9)
 }
 hr(r){
  const b=r.b
  b.at(0,0,-3.4,PI,()=>{b.loose({n:'Boss desk',kg:42,snd:'wood',price:300,cols:[[0,.735,0,1.9,.045,.85],[-.85,.36,0,.07,.7,.75],[.85,.36,0,.07,.7,.75],[0,.45,.1,1.6,.5,.04]]},()=>{b.soft(0,.735,0,1.9,.045,.85,COL.walnut,'satin',.014);for(const s of [-.85,.85])b.soft(s,.36,0,.06,.72,.75,COL.walnut,'satin',.01);b.box(0,.45,.1,1.7,.5,.03,COL.walnut,'satin')})
   b.loose({n:'Staff files',kg:1.6,snd:'paper',price:0,papers:14},()=>b.soft(-.55,.785,.05,.24,.05,.32,COL.white,'matte',.004));b.loose({n:'Staff files',kg:1.6,snd:'paper',price:0,papers:14},()=>b.soft(-.55,.838,.05,.24,.05,.32,0xf3e4d0,'matte',.004));mugAt(b,.72,.76,.1,0x5a9be0)})
  b.loose({n:'Monitor',kg:4,smash:'crt',snd:'plastic',price:120},()=>monitor(b,.45,.762,-3.55,PI-.35));b.shade(0,-3.4,3,2);this.soft(r,0,-3.4,1.9,.9,.8)
  r.seat=new T.Group;r.seat.position.set(0,0,-4.2);r.g.add(r.seat);r.chairProp=chairAt(b,0,-4.2,0,'',{under:r.seat})
  for(const s of [-.6,.6]){chairAt(b,s,-2.3,PI+s*.3,'s',{});this.soft(r,s,-2.3,.5,.5,.5)}
  for(let i=0;i<4;i++)b.loose({n:'Filing cabinet',kg:36,snd:'metal',price:110,papers:10},()=>{b.soft(-2.55,.665,-5.2+i*.62,.62,1.32,.58,COL.pale,'satin',.012);for(let j=0;j<4;j++)b.box(-2.235,.2+j*.32,-5.2+i*.62,.012,.012,.18,COL.steel,'metal')});this.soft(r,-2.55,-4.27,.62,2.5,1.4)
  if(GRIM){b.loose({n:'Shredder',kg:9,snd:'plastic',price:55,papers:12,box:[1.5,.366,-3.5,.42,.73,.32]},()=>{b.soft(1.5,.362,-3.5,.42,.72,.32,0x35312b,'satin',.02);b.box(1.5,.725,-3.5,.3,.012,.03,0x0d0c0a,'satin');for(let i=0;i<9;i++)b.box(1.38+i*.03,.14+.02*(i%3),-3.33,.012,.24,.006,0xd8d2c0,'matte',.1*(i%2))});for(let i=0;i<16;i++)b.box(1.2+fuzz(i)*.7,.008,-3.2+fuzz(i+30)*.6,.012,.004,.2,0xd8d2c0,'matte',0,i);this.soft(r,1.5,-3.5,.42,.4,.75)}
  this.share(r,[4,r.w/2-.075,1.75,-2,-PI/2],[9,r.w/2-.075,1.75,-3.6,-PI/2],[15,-r.w/2+.075,1.75,-1.7,PI/2])
  r.tally=this.sign(r,0,1.75,-r.d+.07,2.6,.95,0,{px:280});planter(b,2.45,-5.4,1.5);this.soft(r,2.45,-5.4,.4,.4,1);this.touch(r,0,1,-3.6,1.9,1.6,1.4,{act:'hr',tip:'Talk to HR'})
 }
 kit(r){
  const b=r.b,d=r.d
  b.box(0,1.5,-d+.09,4.6,1.9,.05,COL.steel,'satin');for(let y=0;y<9;y++)for(let x=0;x<22;x++)b.box(-2.1+x*.2,.72+y*.2,-d+.117,.02,.02,.002,COL.ink,'matte')
  b.box(0,2.52,-d+.2,4.6,.03,.1,0xffe9c4,'glow');r.items={}
  const put=(id,x,name,make)=>{const g=make();g.position.set(x,id==='chicken'?1.36:1.5,-d+.22);r.g.add(g);r.items[id]=g;const s=this.sign(r,x,.72,-d+.15,.95,.2,0,{px:380});s.set(name,'',r.css);this.touch(r,x,1.4,-d+.35,1,1.5,.6,{act:'take',item:id,tip:'Take the '+name.toLowerCase()})}
  put('bat',-1.8,'Baseball bat',makeBat);put('mallet',-.6,'Big mallet',makeMallet);put('chicken',.6,'Rubber chicken',stillChicken);put('horn',1.8,'Air horn',makeHorn)
  for(const s of [-1,1])for(let i=0;i<5;i++){const x=s*(r.w/2-.33),z=-.9-i*.52;b.loose({n:'Locker',kg:34,snd:'metal',price:75},()=>{b.soft(x,.982,z,.46,1.95,.485,[COL.cubicle,COL.cubicle2][i%2],'satin',.01);b.box(x-s*.235,1.15,z+.15,.012,.14,.025,0xcfd6de,'metal');for(let j=0;j<4;j++)b.box(x-s*.233,1.65+j*.035,z,.006,.012,.24,COL.ink,'matte')})}
  for(const s of [-1,1])this.soft(r,s*(r.w/2-.32),-1.94,.46,2.6,2);b.loose({n:'Bench',kg:12,snd:'wood',price:40,cols:[[0,.44,-2.4,1.5,.06,.4],[-.6,.2,-2.4,.05,.4,.32],[.6,.2,-2.4,.05,.4,.32]]},()=>{b.soft(0,.442,-2.4,1.5,.06,.4,COL.oak,'satin',.015);for(const x of [-.6,.6])b.box(x,.212,-2.4,.05,.42,.32,COL.ink,'satin')});b.shade(0,-2.4,2.2,1);this.soft(r,0,-2.4,1.5,.4,.47)
 }
 lounge(r){
  const b=r.b,w=r.w,d=r.d;r.seats=[]
  const S=(x,z,ry,len,n,c)=>{let whole;const turned=Math.abs(Math.sin(ry))>.5;this.soft(r,x,z,turned?.95:len,turned?len:.95,.8);if(!GRIM)whole=sofa(b,x,z,ry,len,c)
   for(let i=0;i<n;i++){const g=new T.Group,u=(i-(n-1)/2)*(len-.5)/n;g.position.set(x+Math.cos(ry)*u+Math.sin(ry)*(GRIM?0:.12),GRIM?-.02:-.09,z-Math.sin(ry)*u+Math.cos(ry)*(GRIM?0:.12));g.rotation.y=ry;r.g.add(g);let p=whole;if(GRIM)b.at(x,0,z,ry,()=>p=crate(b,u,.13,0,.5));r.seats.push({g,prop:p});p.under=g}}
  if(!GRIM)b.soft(-1.2,.006,-3.7,4.2,.012,3,0x8794a6,'cloth',.004)
  S(-1.2,-5.4,0,2.5,2,0x39566a);S(-3.7,-3.7,PI/2,2.3,2,0x7a5a48);S(-1.2,-2.05,PI,2.5,2,0x39566a)
  b.loose({n:'Coffee table',kg:13,snd:'wood',price:70,cols:[[-1.2,.362,-3.7,1.3,.05,.75],...[[-1.7,-3.95],[-.7,-3.95],[-1.7,-3.45],[-.7,-3.45]].map(([x,z])=>[x,.168,z,.05,.33,.05])]},()=>{b.soft(-1.2,.362,-3.7,1.3,.05,.75,COL.oak,'satin',.02);for(const [x,z] of [[-1.7,-3.95],[-.7,-3.95],[-1.7,-3.45],[-.7,-3.45]])b.box(x,.172,z,.05,.34,.05,COL.ink,'metal')});this.soft(r,-1.2,-3.7,1.3,.75,.4)
  b.loose({n:'Magazine',kg:.3,snd:'paper',price:2,papers:3},()=>b.box(-1.4,.4,-3.7,.22,.02,.3,0xe0708a,'satin',0,.3));mugAt(b,-.85,.39,-3.6,COL.white)
  b.loose({n:'Football',kg:.42,ball:true,snd:'rubber',price:0,box:[.9,.116,-1.6,.23,.23,.23]},()=>football(b,.9,.116,-1.6))
  if(GRIM)this.breakGrim(r)
  this.share(r,[2,.3,1.75,-d+.075,0],[6,-w/2+.075,1.75,-3.7,PI/2],[8,-2.7,1.75,-d+.075,0],[10,-w/2+.075,1.75,-4.9,PI/2],[13,-w/2+.075,1.75,-2.5,PI/2])
  // kitchenette
  b.soft(w/2-.42,.45,-4.4,.66,.9,3.4,COL.wall2,'satin',.012);b.soft(w/2-.42,.92,-4.4,.7,.04,3.46,COL.walnut,'satin',.01);b.soft(w/2-.27,2,-5.1,.36,.7,1.95,COL.oak,'satin',.012);this.block(r,w/2-.42,-4.4,.7,3.46,.94)
  {const X=w/2-.39,Z=-3.6,c=this.coffee=new Coffee(r.g,b,X,.941,Z,-PI/2,[-2.53,.93,.39,.935]);b.at(X,.941,Z,-PI/2,()=>c.prop=b.loose({n:'Coffee machine',kg:5,smash:'pc',snd:'metal',price:240,spill:[0x2f2614,.9,.8],coffee:c,attach:[c.outer],box:COFFEE.box}))}
  for(let i=0;i<(GRIM?8:4);i++){const up=i>5,X=w/2-.34-(up?.055:i%2*.11),Z=-5.73-(up?.055+(i-6)*.11:(i>>1)*.11),Y=.942+(up?.0695:0);b.loose({n:'Ramen',kg:.3,smash:'pot',snd:'card',price:1,color:0xb5181a,round:true,box:[X,Y+.0345,Z,.102,.069,.102]},()=>ramen(b,X,Y,Z,i,false))}
  for(let i=0;i<5;i++)mugAt(b,w/2-.4,.943,-4.25-i*.16,GRIM?[0x8d8468,0x9c6a3f,0x5e6f5a][i%3]:[0xf5f6f8,0xf0a04b,0x4fb3a5][i%3]);b.box(w/2-.42,.934,-5.32,.42,.02,.5,COL.steel,'metal')
  b.loose({n:'Fridge',kg:55,snd:'metal',price:260},()=>{b.soft(w/2-.46,.98,-1.55,.72,1.94,.78,GRIM?0x9a9682:0xd9dee6,'satin',.02);b.box(w/2-.83,1.2,-1.27,.015,.6,.03,COL.steel,'metal');b.box(w/2-.821,1.25,-1.55,.004,.012,.76,COL.steel,'satin')
   if(GRIM){b.box(w/2-.84,1.05,-1.55,.03,.1,.12,0xb08d3a,'metal');b.geo(new T.TorusGeometry(.04,.01,6,16),w/2-.84,1.12,-1.55,1,1,1,0xb7b09a,'metal',0,PI/2)}});this.soft(r,w/2-.45,-1.55,.72,.78,2);this.touch(r,w/2-.5,1.1,-3.6,.9,1,.9,{act:'coffee',tip:'Make a coffee'})
  for(const [x,z] of [[-w/2+.5,-d+.5],[-w/2+.5,-.7],[1.2,-d+.5]]){planter(b,x,z,1.7);this.soft(r,x,z,.4,.4,1.2)}
  if(!GRIM){b.box(-1.2,1.75,-d+.08,1.9,1.1,.04,COL.ink,'satin');for(let i=0;i<7;i++)b.box(-1.95+i*.25,1.75+.12*Math.sin(i*1.4),-d+.105,.2,.55+.25*Math.cos(i*2.1),.012,[0xf0a04b,0x4fb3a5,0x39566a,0xe9ecf1,0xe0708a,0x5a9be0,0xffd98a][i],'matte')}
 }
 // The nice office shows every poster. Project rooms take three each, and the shared rooms take what is left, lowest number first.
 share(r,...spots){for(const [n,x,y,z,ry] of spots)if(n<=this.spare)this.poster(r,x,y,z,ry)}
 poster(r,x,y,z,ry){const mat=nextPoster();if(!mat)return;const q=new T.Mesh(PG,mat);q.position.set(0,0,.009);r.b.at(x,y,z,ry,()=>r.b.at(0,0,.012,0,()=>r.b.loose({n:'Poster',kg:.15,stuck:.2,flutter:true,snd:'paper',price:3,box:[0,0,0,.62,.86,.014],attach:[q]},()=>r.b.box(0,0,0,.62,.86,.012,GRIM?0xc9c2ab:0x2a3140,'matte'))))}
 bulb(r,x,z){const g=makeBulb(),l=new T.Object3D;g.position.set(x,H,z);l.position.y=-.86;g.add(l);r.g.add(g);this.bulbs.push({g,l,room:r,ax:0,az:0,vx:(fuzz(x+z)-.5)*.2,vz:0,lit:true,glow:g.children.find(m=>m.material===M.glowA)})}
 camera(r,x,z){const b=r.b;b.rod([x,2.7,z],[x,2.95,z],.03,0x5e584e);b.at(x,2.62,z,0,()=>this.cctv.push(b.loose({n:'CCTV camera',kg:1.1,stuck:1.6,snd:'metal',price:140,wires:true,box:[0,0,.06,.1,.1,.25]},()=>{b.soft(0,0,.06,.1,.09,.24,0xb7b09a,'satin',.015);b.cyl(0,0,.185,.06,.03,0x0d0c0a,'gloss',PI/2);b.box(.03,.052,.1,.012,.01,.012,0xff3b2f,'glow')})))}
 leak(r,x,z){const b=r.b,w=makeWater(.143);w.position.set(x,.262,z);const p=b.loose({n:'Bucket of ceiling water',kg:3,round:true,snd:'metal',price:2,tips:true,water:w,attach:[w]},()=>bucketShape(b,x,z));b.cyl(x,H-.004,z,.7,.006,0x4d3f27,'matte',0,0,0,18);const d=new T.Mesh(DROP,DRIP);d.position.set(x,2.9,z);d.scale.set(.55,1.5,.55);r.g.add(d);this.drips.push({m:d,t:fuzz(x+z)*2,p});this.soft(r,x,z,.3,.3,.35)}
 teamGrim(r){
  const b=r.b,w=r.w,d=r.d,k=Math.round(r.x*3+7)
  for(let z=-2.5;z>-d+1.4;z-=GAP)for(const s of [-1,1])this.bulb(r,s*1.75,z)
  {const s=1;let n=0;for(const [x,y,z,q] of [[3.6,.25,.55,.5],[3.62,.72,.6,.42],[3.05,.22,.5,.44],[3.65,.22,1.15,.44]])crate(b,s*(x-4.2+w/2),y-.0,-d+z,q,n++,true);this.soft(r,s*(w/2-.85),-d+.75,1.5,1.2,.9)}
  this.leak(r,.35,-Math.min(5.2,d-3));this.camera(r,-w/2+.3,-d+.35);this.camera(r,w/2-.3,-.4)
  b.loose({n:'Mattress',kg:7,snd:'soft',price:6},()=>b.soft(-w/2+.55,.075,-.62,.75,.14,.9,0x6d6a58,'cloth',.05));b.loose({n:'Pillow',kg:.6,snd:'soft',price:1},()=>b.soft(-w/2+.55,.19,-.3,.4,.08,.24,0x8b8570,'cloth',.04)) // somebody lives here
  r.days=this.sign(r,-2.35-(w-8.4)/2,2.02,-.09,2.1,.62,PI,{px:260});r.days.set(String(212+Math.abs(k*37)%700),'days since the last break','#e2483a','#17140f');b.loose({n:'Break counter',kg:2,stuck:1.4,snd:'plastic',price:20,wires:true,attach:[r.days.mesh]},()=>b.box(-2.35-(w-8.4)/2,2.02,-.07,2.14,.66,.03,0x17140f,'satin'))
  for(let i=0;i<3;i++)this.poster(r,(i%2?1:-1)*(w/2-.075),2.44,-1.05-i*.0-(i>1?GAP*2.02:0),i%2?-PI/2:PI/2,k+i);this.poster(r,-w/2+.95,1.75,-d+.07,0,k+3);this.poster(r,w/2-.95,1.75,-d+.07,0,k+4)
  for(let i=0;i<14;i++)b.box((fuzz(i+k)-.5)*(w-5),.006+i*.0004,-1-fuzz(i+k+50)*(d-3),.21,.002,.15,[0xc9c2ab,0xb5ad94,0xd6cfb9][i%3],'matte',0,fuzz(i+9)*6)
 }
 lobbyGrim(b,x0,x1){
  const g={g:this.group,b,x:0,z:0}
  b.loose({n:'Clocking-in machine',kg:7,stuck:4,smash:'pc',snd:'metal',price:95},()=>{b.soft(x1-.12,1.35,-2.1,.2,.62,.42,0x4f5a48,'metal',.02);b.cyl(x1-.23,1.48,-2.1,.26,.012,0xd6cfb9,'satin',0,0,PI/2,24);b.rod([x1-.24,1.48,-2.1],[x1-.24,1.57,-2.1],.012,0x17140f,'satin');b.rod([x1-.24,1.48,-2.1],[x1-.24,1.45,-2.03],.012,0x17140f,'satin')});for(let i=0;i<10;i++)b.box(x1-.05,1.15+.12*(i%5),-2.75-.16*(i>4),.02,.09,.11,0xc9b98d,'matte')
  const s=new Sign(this.group,x1-.03,2,-2.75,1.7,.4,-PI/2,{px:260});s.set('Clock in. Never out.','','#e2483a','#17140f');this.signs.push(s)
  crate(b,x0+7.6,.25,3.9,.5,1,true);crate(b,x0+7.55,.7,3.85,.4,2,true);crate(b,x0+7,.22,4,.44,3,true);this.wall(x0+6.7,x0+7.9,3.6,4.3,1,false,true)
  this.poster(g,x0+5.9,1.8,4.42,PI,5);this.poster(g,x0+2.2,1.8,-4.42,0,2);this.camera(g,x1-.5,3.9);this.leak(g,x0+5.6,.9)
  for(const [x,z] of [[x0+3.2,-1.6],[x0+3.2,1.9]])this.bulb(g,x,z)
 }
 breakGrim(r){
  const b=r.b,d=r.d;this.bulb(r,-1.2,-3.7);this.leak(r,1.3,-2.5);this.camera(r,-r.w/2+.3,-d+.35)
  const s=this.sign(r,-1.2,1.85,-d+.07,3.4,.9,0,{px:240});s.set('Breaks: 0 minutes','Please queue quietly','#e2483a','#17140f')
  this.poster(r,-r.w/2+.075,1.8,-1.7,PI/2,1);this.poster(r,1.4,1.8,-d+.07,0,4)
 }
 dispose(){this.group.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&!o.geometry.userData.keep)o.geometry.dispose()});for(const s of this.signs)s.dispose();for(const d of this.disposables)d.dispose();this.group.removeFromParent()}
}
export function monitor(b,x,y,z,ry,s=.75){
 if(GRIM&&s===1)return b.at(x,y,z,ry,()=>{ // a big old tube
  for(const [px,py,pw,ph] of [[0,.6,1,.07],[0,.045,1,.07],[-.465,.32,.07,.56],[.465,.32,.07,.56]])b.soft(px,py,.02,pw,ph,.12,0x988e74,'satin',.015);b.box(0,.32,-.03,.95,.55,.05,0x7d745d,'satin');b.soft(0,.33,-.12,.8,.46,.2,0x8a8067,'satin',.05);for(let i=0;i<3;i++)b.cyl(.3+i*.05,.045,.083,.018,.01,0x4a4436,'satin',PI/2);b.box(-.4,.045,.083,.02,.012,.006,0x6fd06a,'glow')})
 b.at(x,y,z,ry,()=>{b.soft(0,.32*s+(s===1?0:.05),0,.92*s,.55*s,.035,COL.black,'gloss',.012);b.box(0,.1*s,-.03,.06*s,.2*s,.03,COL.steel,'metal');b.soft(0,.008,-.02,.3*s,.014,.2*s,COL.steel,'metal',.005);if(s!==1)b.box(0,.32*s+.05,.019,.86*s,.49*s,.002,0x27405f,'glow')})}
export function sofa(b,x,z,ry,w,c){let p;b.at(x,0,z,ry,()=>{b.shade(0,0,w*1.35,1.5);p=b.loose({n:'Sofa',kg:32,snd:'soft',price:220,cols:[[0,.24,.02,w,.44,.84],[0,.62,-.36,w,.4,.2]]},()=>{const lo=new T.Color(c).multiplyScalar(.82).getHex();b.soft(0,.2,0,w-.1,.2,.84,lo,'cloth',.04);b.soft(0,.56,-.36,w,.62,.2,c,'cloth',.07);for(const s of [-1,1]){b.soft(s*(w/2-.1),.38,0,.2,.46,.88,c,'cloth',.07);b.cyl(s*(w/2-.16),.05,.32,.04,.1,COL.ink,'metal');b.cyl(s*(w/2-.16),.05,-.32,.04,.1,COL.ink,'metal')}const n=Math.round((w-.4)/.8),k=(w-.4)/n;for(let i=0;i<n;i++){const u=(i-(n-1)/2)*k;b.soft(u,.375,.06,k-.015,.17,.72,c,'cloth',.05);b.soft(u,.64,-.2,k-.03,.42,.17,c,'cloth',.07,-.16)}})});return p}
export function mugAt(b,x,y,z,c,desk){return b.loose({n:'Mug',kg:.35,round:true,smash:'mug',snd:'china',price:4,color:c,spill:[0x2f2614,.45,.8],desk,box:[x,y+.0485,z,.08,.097,.08]},()=>{b.cyl(x,y+.0485,z,.078,.095,c,'gloss');b.cyl(x,y+.0935,z,.066,.006,0x2f2614,'satin');b.geo(new T.TorusGeometry(.026,.007,6,14),x-.048,y+.0485,z,1,1,1,c,'gloss')})}
export function chairAt(b,x,z,ry,kind,o){let p;const key=GRIM?'w':kind||'c';b.at(x,0,z,ry,()=>p=b.loose({n:'Chair',kg:key==='c'?9:5,snd:key==='c'?'plastic':'wood',price:key==='c'?85:12,chair:true,slip:key==='c'?.25:.6,cols:[[0,.245,0,.42,.47,.42],[0,.72,key==='w'?-.2:-.24,.42,.46,.07]],...o},()=>drawChair(b,key)));return p}
export function plantlet(b,x,y,z,s,seed=0){return b.loose({n:'Pot plant',kg:1.1,smash:'plant',snd:'china',price:14,color:COL.white,spill:[0x2f241d,.4,.9],cols:[[x,y+.06*s,z,.13*s,.118*s,.13*s],[x,y+.2*s,z,.05*s,.16*s,.05*s]]},()=>{b.cyl(x,y+.06*s,z,.12*s,.118*s,COL.white,'satin',0,0,0,18,.14*s);b.cyl(x,y+.118*s,z,.125*s,.01,0x2f241d,'matte');for(let i=0;i<14;i++){const a=i*2.4+seed,t=.25+.5*((i*7)%5)/5,l=(.16+.1*((i*3)%4)/4)*s;b.geo(leaf(),x,y+.11*s,z,l,l,l,[0x2f6b4a,0x3f8258,0x5b9b62,0x285a40][i%4],'satin',0,a,0*t)}})}
export function planter(b,x,z,h){b.shade(x,z,h*.75,h*.75);return b.loose({n:GRIM?'Dead plant':'Plant',kg:6,smash:'plant',snd:'china',price:GRIM?1:38,color:GRIM?0x7c5a42:COL.white,spill:[0x2a211a,.9,.95],papers:0,cols:[[x,.2,z,.33,.39,.33],[x,.4+h*.2,z,.1,h*.36,.1]]},()=>{
 if(GRIM){b.shade(x,z,.7,.7);b.cyl(x,.17,z,.3,.34,0x7c5a42,'satin',0,0,0,20,.36);b.cyl(x,.343,z,.33,.012,0x2a211a,'matte');for(let i=0;i<7;i++){const a=i*2.4+x,l=h*(.3+.2*fuzz(i+z));b.geo(leaf(),x,.33,z,l*1.3,l*.5,l*.7,[0x6b5232,0x7d6439,0x4f3e28][i%3],'matte',0,a,0)}b.rod([x,.33,z],[x+.05,.33+h*.36,z+.03],.014,0x4f3e28,'matte');return}
b.shade(x,z,h*.75,h*.75);b.cyl(x,.2,z,.34,.4,COL.white,'satin',0,0,0,24,.4);b.cyl(x,.4,z,.37,.012,0x2f241d,'matte');for(let i=0;i<26;i++){const a=i*2.399,l=h*(.42+.3*((i*7)%6)/6);b.geo(leaf(),x+.05*Math.sin(a),.38,z+.05*Math.cos(a),l,l*(.8+.25*((i*5)%4)/4),l,[0x2f6b4a,0x3f8258,0x4f9160,0x285a40][i%4],'satin',0,a,0)}})}
let LEAF;function leaf(){ // one arching blade, unit length, folded down the middle
 if(LEAF)return LEAF;const p=[],n=8,at=t=>[.55*t*t+.12*t,Math.sin(t*1.75)*.95,.0],wd=t=>.105*Math.sin(Math.min(1,t*1.02)*Math.PI)**.7+.006*(1-t)
 for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,[ax,ay]=at(a),[bx,by]=at(b),wa=wd(a),wb=wd(b);for(const s of [-1,1]){const A=[ax,ay,0],B=[bx,by,0],C=[ax,ay+wa*.35,s*wa],D=[bx,by+wb*.35,s*wb];for(const t of [[A,B,D],[A,D,C]]){p.push(...t[0],...t[1],...t[2],...t[0],...t[2],...t[1])}}}
 LEAF=new T.BufferGeometry;LEAF.setAttribute('position',new T.Float32BufferAttribute(p,3));LEAF.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(p.length/3*2),2));LEAF.computeVertexNormals();return LEAF}
function drawChair(b,key){const simple=key==='s';if(key==='w'){b.soft(0,.46,0,.44,.04,.42,0x7a5f3f,'satin',.01);for(const x of [-1,1]){b.box(x*.19,.23,.18,.045,.46,.045,0x634b31,'satin');b.box(x*.19,.44,-.19,.045,.9,.045,0x634b31,'satin',-.06);b.box(x*.19,.2,0,.03,.03,.36,0x57412a,'satin')}for(const y of [.62,.78])b.box(0,y,-.2-(y-.44)*.06,.36,.07,.02,0x7a5f3f,'satin',-.06);b.box(.03,.485,.03,.3,.012,.09,0x9a9688,'cloth',0,.5)}else if(simple){b.soft(0,.45,0,.48,.07,.48,0x55657f,'cloth',.03);b.soft(0,.76,-.23,.46,.48,.06,0x55657f,'cloth',.03,-.12);for(const x of [-1,1])for(const z of [-1,1])b.rod([x*.2,.43,z*.2],[x*.24,0,z*.24],.028,COL.steel)}
  else{b.soft(0,.455,.02,.5,.085,.49,0x2f3a4e,'cloth',.035);b.soft(0,.84,-.25,.46,.58,.07,0x2f3a4e,'cloth',.035,-.13);b.box(0,.56,-.27,.07,.3,.03,COL.ink,'metal',-.13);b.cyl(0,.27,0,.055,.32,COL.steel,'metal');b.cyl(0,.4,0,.18,.04,COL.ink,'satin');for(const s of [-1,1]){b.box(s*.27,.54,-.02,.03,.2,.05,COL.ink,'satin');b.soft(s*.27,.655,.0,.06,.03,.27,COL.ink,'satin',.012)}for(let i=0;i<5;i++){const a=i*1.2566,x=.29*Math.sin(a),z=.29*Math.cos(a);b.rod([0,.13,0],[x,.075,z],.036,COL.steel);b.ball(x,.032,z,.06,.062,.06,COL.black)}}}
let bulbGeo;function makeBulb(){if(!bulbGeo){const b=new Builder;b.cyl(0,-.36,0,.012,.72,0x1c1a17,'satin');b.cyl(0,-.72,0,.24,.1,0x4f5a48,'metal',0,0,0,20,.07);b.ball(0,-.78,0,.075,.09,.075,0xffffff,'glowA');bulbGeo=b.done();bulbGeo.traverse(o=>{if(o.isMesh)o.geometry.userData.keep=true})}return bulbGeo.clone()}
export const makeBat=()=>makeClub('bat')||plainBat()
function plainBat(){const b=new Builder,p=[[0,0],[.026,.001],[.028,.012],[.014,.03],[.0125,.2],[.015,.36],[.024,.52],[.031,.66],[.033,.78],[.028,.825],[.012,.84],[0,.842]].map(q=>new T.Vector2(...q));b.geo(new T.LatheGeometry(p,20),0,-.4,0,1,1,1,0xc9925a,'gloss');b.cyl(0,-.27,0,.036,.2,0x23262d,'cloth');b.cyl(0,.2,0,.0665,.05,0x8c3b2e,'satin');return b.done()}

const PG=new T.PlaneGeometry(.62,.86),DROP=new T.SphereGeometry(.02,8,8);PG.userData.keep=DROP.userData.keep=true;{const n=DROP.attributes.position.count,c=new Float32Array(n*3).fill(.45);DROP.setAttribute('color',new T.BufferAttribute(c,3))}
const DRIP=new T.MeshBasicMaterial({color:0x8fd0f2})
export function crate(b,x,y,z,s,k=0,card=false){const c=card?[0x957648,0x8a6b3f,0xa08254][k%3]:0x7a5f3f,a=(fuzz(k+x)-.5)*.14;let p;b.shade(x,z,s*1.7,s*1.7)
 if(card)b.at(x,y,z,a,()=>p=b.loose({n:'Box',kg:3.2,snd:'card',price:2,papers:3},()=>{b.soft(0,0,0,s*1.1,s*.95,s,c,'matte',.008);b.box(0,s*.476,0,s*1.1,.004,.06,0xb9a678,'satin');b.box(0,0,0,s*1.104,.05,s*.9,0xb9a678,'satin')}))
 else p=b.loose({n:'Crate',kg:7,snd:'wood',price:5},()=>{for(let i=0;i<4;i++)b.box(x,y-.078+i*.105,z,.62,.09,.5,i%2?c:0x6c5437,'satin');b.box(x,y+.312,z,.64,.03,.52,c,'satin')});return p}
function deskJunk(b,k,own){ // noodles, cans, candles and paperwork
 for(let i=0;i<1+k%3;i++){const x=[-.56,-.56,-.63][i],z=[-.29,-.19,-.24][i];own({n:'Energy drink',kg:.25,round:true,snd:'can',price:1,box:[x,.818,z,.06,.12,.06]},()=>b.cyl(x,.818,z,.06,.12,[0x9c3a2c,0x3f6a4a,0x7a7466][(i+k)%3],'metal',0,0,0,14))}
 own({n:'Ramen',kg:.3,smash:'pot',snd:'card',price:1,round:true,color:0xb5181a,noodles:k%3!==0,spill:k%3?[0x9a5a22,.55,.85]:undefined,box:[.52,.792,.23,.102,.069,.102]},()=>ramen(b,.52,.7575,.23,k,k%3!==0))
 {const n=9+k%6;own({n:'Paperwork',kg:1.4,snd:'paper',price:0,papers:16,box:[-.8,.7585+n*.0055,-.2,.24,n*.011,.31]},()=>{for(let i=0;i<n;i++)b.box(-.8+(fuzz(i+k)-.5)*.03,.763+i*.011,-.2,.24,.009,.31,i%3?0xc9c2ab:0xb5ad94,'matte',0,(fuzz(i*3+k)-.5)*.3)})}
 if(k%2)own({n:'Candle',kg:.1,round:true,snd:'soft',price:1,box:[-.3,.782,-.1,.036,.05,.036]},()=>{b.cyl(-.3,.782,-.1,.035,.05,0xd6cfb9,'satin');b.ball(-.3,.82,-.1,.012,.028,.012,0xffc35a,'glow')})
 own({n:'Sleeping bag',kg:1.8,snd:'soft',price:7},()=>b.soft(.22,.065,.1,.36,.12,.5,0x5f5c4c,'cloth',.05))
}
