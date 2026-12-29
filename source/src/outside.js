// The way out: the front of the building, the car park and the street.
// Every model here is a free one made by somebody else (see LICENCES.txt). assets-in/outside.py shrinks and packs them.
// Only flat things are drawn by hand: painted lines, kerbs and slabs.
import * as T from 'three'
import {asset} from './assets.js'
import {M,GRIM,COL,Builder,Sign,canvas,texture} from './kit.js'
const PI=Math.PI,geos={},size={};let skyMap,ready=false,modern=false
export const X0=-18.14,FX=X0-.32,ROAD=-.1 // inside of the end wall, face of the brickwork, height of the tarmac
const DEEP=21,FENCE=FX-DEEP,SIDE=22.5,KERB=FENCE-2.6,FAR=KERB-7,WEST=FAR-2.6,END=31.5
export const outsideReady=()=>ready
export async function unpack(name,want=()=>true){ // one packed file of shapes and pictures
 const buf=await asset(name),n=new DataView(buf).getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),at=4+n,mesh={}
 for(const k in h.mesh){mesh[k]={};for(const m in h.mesh[k]){const [o,v,i]=h.mesh[k][m],s=at+o,g=new T.BufferGeometry,take=(C,off,len)=>new C(buf.slice(s+off,s+off+len*C.BYTES_PER_ELEMENT))
  g.setAttribute('position',new T.BufferAttribute(take(Float32Array,0,v*3),3));g.setAttribute('uv',new T.BufferAttribute(take(Float32Array,v*12,v*2),2));g.setAttribute('normal',new T.BufferAttribute(Float32Array.from(take(Int16Array,v*20,v*3),x=>x/32767),3));g.setIndex(new T.BufferAttribute(take(Uint16Array,v*26,i),1));g.userData.keep=true;mesh[k][m]=g}}
 const tex={};await Promise.all(Object.entries(h.tex).filter(([k])=>want(k)).map(async([k,[o,l]])=>{const url=URL.createObjectURL(new Blob([new Uint8Array(buf,at+o,l)],{type:'image/jpeg'})),im=new Image;await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error('Bad picture: '+k));im.src=url});URL.revokeObjectURL(url)
  const t=tex[k]=new T.Texture(im);t.anisotropy=8;t.wrapS=t.wrapT=T.RepeatWrapping;if(!/_(n|orm|a)$/.test(k))t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true}))
 return {mesh,tex,size:h.size}
}
export async function loadOutside(){
 const {mesh,tex,size:sz}=await unpack('outside',k=>k!=='sky_'+(GRIM?'nice':'grim'));Object.assign(geos,mesh);Object.assign(size,sz)
 for(const k in geos)if(k.startsWith('car_'))straighten(k)
 skyMap=tex[GRIM?'sky_grim':'sky_nice'];skyMap.wrapT=T.ClampToEdgeWrapping
 const std=o=>new T.MeshStandardMaterial({vertexColors:true,fog:false,...o}),set=(k,o={})=>{const nm=tex[k+'_n'];return M['o_'+k]=std({map:tex[k],...(nm?{normalMap:nm}:{}),roughness:.9,...o})}
 for(const k of Object.keys(tex))if(/^car_\w+$/.test(k)&&!/_orm$/.test(k)){const q=tex[k+'_orm'];set(k,{roughnessMap:q,metalnessMap:q,roughness:1,metalness:1})}
 for(let i=0;tex['wheel'+i];i++)set('wheel'+i,{roughness:.7})
 set('optics',{roughness:.12});M.o_glass=std({color:0x0b0e11,roughness:.05,metalness:.2,transparent:true,opacity:.82})
 set('bin',{roughness:.62});set('covered',{roughness:.8});set('lamp',{roughness:.55,metalness:.35});set('trash',{roughness:.6,metalness:.45});set('utility',{roughness:.7});set('manhole',{roughness:.6,metalness:.5});set('barrier');set('tyre');set('chair',{roughness:.5});set('seclight',{roughness:.6});set('aircon',{roughness:.7});set('aircon2',{roughness:.7})
 M.o_lamplit=std({color:0xfff1d0,emissive:0xffd9a0,emissiveIntensity:GRIM?.9:.25,roughness:.3})
 set('post',{roughness:.5,metalness:.55});M.o_wire=std({color:0x6f7477,alphaMap:tex.wire_a,transparent:true,roughness:.5,metalness:.4,side:T.DoubleSide,depthWrite:false,alphaTest:.04})
 for(const k of ['fwall','fdoor','fwin','fgar','ftrim','awall','awin','atrim','atrim2'])set(k,{roughness:/win|door|gar/.test(k)?.6:.92})
 M.o_pane=std({color:0x20262b,roughness:.06,metalness:.55});M.o_clear=new T.MeshPhysicalMaterial({color:GRIM?0xa9a68f:0xcfe0ee,transparent:true,opacity:GRIM?.26:.12,roughness:GRIM?.3:.05,depthWrite:false,side:T.DoubleSide,fog:false})
 for(let i=0;i<3;i++)set('door_t'+i,{roughness:.35});M.o_door=std({roughness:.42,metalness:.15})
 tex.tarmac.userData={size:3.2};tex.paving.userData={size:2.4};set('tarmac',{roughness:.95,normalScale:new T.Vector2(.8,.8)});set('paving',{roughness:.93,normalScale:new T.Vector2(.7,.7)})
 M.o_paint=std({roughness:.85,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});M.o_kerb=std({map:tex.paving,normalMap:tex.paving_n,roughness:.95})
 tex.wire_a.repeat.set(3.6,3.6);const sized=(k,q)=>{const t=tex[k].clone();t.userData={size:q};t.needsUpdate=true;return t};M.o_brick=std({map:sized('fwall',3),normalMap:sized('fwall_n',3),roughness:.92});M.o_render=std({map:sized('awall',3),normalMap:sized('awall_n',3),roughness:.92})
 if(!GRIM){const N=await unpack('nice');Object.assign(geos,N.mesh);Object.assign(size,N.size);Object.assign(tex,N.tex);for(const k of ['bench','cafechair','cafetable'])set(k,{roughness:.7});set('natlas',{roughnessMap:tex.natlas_orm,metalnessMap:tex.natlas_orm,roughness:1,metalness:1});modern=true}
 ready=true
}
const key=m=>m.startsWith('door#')?'o_door':'o_'+m,tone=m=>m.startsWith('door#')?parseInt(m.slice(5),16):0xffffff
// put one model down with the builder. only / skip pick materials, swap changes one for another
function put(b,k,x=0,y=0,z=0,o={}){for(const m in geos[k]){if(o.skip?.includes(m)||o.only&&!o.only.includes(m))continue;b.geo(geos[k][m],x,y,z,o.sx||1,1,1,o.tint&&/wall|trim|win|door$|gar/.test(m)?(typeof o.tint==='object'?o.tint[m]??0xffffff:o.tint):tone(m),o.swap?.[m]?o.swap[m]:key(m),o.rx||0,o.ry||0,o.rz||0)}}

const LOCK={hatch:[.812,.14,-1],suv:[1.01,0,1],sedan:[.815,.03,-1],van:[.99,-.41,-1],compact:[.771,.166,-1],wagon:[.815,-.04,1],covered:[.8,0,1]} // height and place of the front door handle on each model, and which end is the front
function straighten(name){ // three of the models were made a few degrees askew: line each one up by its own wheels
 const G=geos[name],w=Object.keys(G).find(m=>m.startsWith('wheel'));if(!w)return;const p=G[w].attributes.position,box={};for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),k=(x>0?'r':'l')+(z>0?'f':'b'),b=box[k]??=[9,-9,9,-9];b[0]=Math.min(b[0],x);b[1]=Math.max(b[1],x);b[2]=Math.min(b[2],z);b[3]=Math.max(b[3],z)}
 const mid=k=>[(box[k][0]+box[k][1])/2,(box[k][2]+box[k][3])/2],lean=s=>{const [a,b]=mid(s+'f'),[c,d]=mid(s+'b');return Math.atan2(a-c,b-d)},t=(lean('l')+lean('r'))/2;if(Math.abs(t)<.008)return
 const all=new T.Box3;for(const m in G){G[m].rotateY(-t);G[m].computeBoundingBox();all.union(G[m].boundingBox)}const c=all.getCenter(new T.Vector3);for(const m in G)G[m].translate(-c.x,0,-c.z);all.translate(new T.Vector3(-c.x,0,-c.z));size[name]=[all.min.toArray(),all.max.toArray()]
}
export class Outside{ // made once. The building is rebuilt when your projects change, this is not.
 constructor(scene,pm){
  this.g=new T.Group;scene.add(this.g);this.solid=[];this.extra=[];this.cars=[];this.k=-1
  const sky=this.sky=new T.Mesh(new T.SphereGeometry(98,48,24),new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,fog:false,depthWrite:false}));sky.scale.x=-1;sky.renderOrder=-9;sky.rotation.y=GRIM?.6:2.2;sky.frustumCulled=false;sky.userData.live=true;this.g.add(sky)
  {const s=new T.Scene,e=skyMap.clone();e.mapping=T.EquirectangularReflectionMapping;e.needsUpdate=true;s.background=e;this.env=pm.fromScene(s,.01).texture;e.dispose()}
  this.mats=Object.entries(M).filter(([k])=>k.startsWith('o_')).map(([,m])=>m);for(const m of this.mats)m.envMap=this.env
  this.ground();this.front();this.park();this.street();this.g.updateMatrixWorld(true);this.g.traverse(o=>{if(!o.userData.live)o.matrixAutoUpdate=false})
 }
 build(fn,shadows=true){const b=new Builder(this.g);fn(b);b.done(shadows);b.g.children.forEach(m=>{if(m.material.transparent)m.castShadow=false})}
 wall(x0,x1,z0,z1,h=12,see=false){this.solid.push([Math.min(x0,x1),Math.max(x0,x1),Math.min(z0,z1),Math.max(z0,z1),h,see,false])}
 // a building front: bays are 3 m wide and start at the left as you face it
 face(b,x,z,ry,bays,o){b.at(x,0,z,ry,()=>{let u=0;for(const c of bays){const w=c.w||3;u+=w/2;c.fn(b,u,o);u+=w}})}
 ground(){
  const flat=(b,x0,x1,z0,z1,y,mat,c=0xffffff,h=.12)=>b.box((x0+x1)/2,y-h/2,(z0+z1)/2,Math.abs(x1-x0),h,z1-z0,c,mat),W=GRIM?0xb9b6aa:0xf1f0ea,Y=0xd9a928
  this.pave=[[FX,FX-2.9,-SIDE,SIDE],[FENCE+.5,KERB,-END,-3.6],[FENCE+.5,KERB,3.6,END],[FAR,WEST-.2,-END,END]]
  this.build(b=>{
   flat(b,FX-2.9,FENCE+.5,-SIDE,SIDE,ROAD,'o_tarmac',GRIM?0xb4b1aa:0xffffff);flat(b,KERB,FAR,-END,END,ROAD,'o_tarmac',GRIM?0x93918c:0xd2d2d2);flat(b,FENCE+.5,KERB,-3.6,3.6,ROAD,'o_tarmac',GRIM?0xa5a29b:0xe5e5e5)
   for(const [x0,x1,z0,z1] of this.pave)flat(b,x1,x0,z0,z1,-.004,'o_paving',GRIM?0xb1aea4:0xffffff,.2)
   // kerbs: a stone every metre
   const kerb=(x,z0,z1)=>{for(let z=z0+.5;z<z1;z++)b.box(x,-.075,z,.14,.17,.985,Math.round(z*7)%3?0x9b978e:0x8d8980,'o_kerb')},kx=(x0,x1,z)=>{for(let x=x0+.5;x<x1;x++)b.box(x,-.075,z,.985,.17,.14,0x96928a,'o_kerb')}
   kerb(FX-2.9,-SIDE,SIDE);kerb(KERB,-END,-3.6);kerb(KERB,3.6,END);kerb(FAR,-END,END);kerb(FENCE+.5,-SIDE,-3.6);kerb(FENCE+.5,3.6,SIDE);kx(KERB,FENCE+.5,-3.6);kx(KERB,FENCE+.5,3.6)
   // painted lines
   const line=(x,z,w,d,c=W)=>b.box(x,ROAD+.002,z,w,.004,d,c,'o_paint');this.bays=[]
   for(const s of [-1,1]){for(let k=0;k<=7;k++)line(FX-5.5,s*(2.3+k*2.7),5,.1);for(let k=0;k<7;k++)this.bays.push([FX-5.45,s*(3.65+k*2.7),0]);for(let k=0;k<=6;k++)line(FENCE+3.3,s*(4.4+k*2.7),5,.1);for(let k=0;k<6;k++)this.bays.push([FENCE+3.35,s*(5.75+k*2.7),1])}
   for(let i=0;i<9;i++)line(FX-3.35-i*.55,0,.28,3.9) // keep clear, in front of the door
   for(let z=-END+1;z<END;z+=4.5)line((KERB+FAR)/2,z,.12,2.2);for(const s of [-1,1]){const a=s<0?-END:3.8,c=s<0?-3.8:END;for(const o of [.22,.4])line(KERB-o,(a+c)/2,.075,c-a,Y)}for(const o of [.22,.4])line(FAR+o,0,.075,END*2,Y)
   for(let i=0;i<8;i++)line(KERB+.18+(i%2?.28:0),-3.2+i*.92,.2,.5)
   put(b,'manhole',(KERB+FAR)/2-1.5,ROAD-.062,3.2);put(b,'manhole',FX-12,ROAD-.062,-6)
  },false)
  const c=canvas(256,256);c.fillStyle='#fff';c.fillRect(0,0,256,256) // nothing but a plain sheet under the edges
  this.extra.push([WEST-1,FX,-1,ROAD,-END-4,END+4]);for(const [x0,x1,z0,z1] of this.pave)this.extra.push([x1,x0,-.6,0,z0,z1])
 }
 modernFront(){ // the nice office: glass at street level, clean panels above, a canopy over the sliding doors
  this.build(b=>{b.at(FX,0,0,-PI/2,()=>{for(let i=-7;i<=7;i++){const u=i*3;put(b,Math.abs(i)<2?'NC_high':'NC_ground',u,0,0);put(b,(i+7)%2?'NC_floor0':'NC_floor1',u,5.5,0);put(b,'NC_top',u,9.2,0)}
    put(b,'N_canopy',0,-.42,.02);put(b,'N_hvac',-9,14,-6);put(b,'N_core',7,13.4,-7);put(b,'utility',7.9,0,.3)
    // the lobby's own bit of glazing, with the entrance in the middle
    for(const s of [-1,1]){b.box(s*3.16,.23,-.08,2.7,.46,.2,0x565b61,'o_door');b.box(s*3.16,1.73,-.1,2.62,2.54,.012,0xffffff,'o_clear');for(const x of [1.86,3.16,4.46])b.box(s*x,1.73,-.1,.07,2.54,.1,0xd6d9dc,'o_door');b.box(s*3.16,.49,-.1,2.66,.06,.12,0xd6d9dc,'o_door')}
    b.box(0,2.98,-.1,9,.1,.14,0xd6d9dc,'o_door');b.box(0,2.83,-.1,3.7,.2,.1,0xd6d9dc,'o_door')})
   this.body(b,FX+1.1,FX+15,-SIDE+.02,SIDE-.02,13.6,'o_paint',0x8f9aa6,3.4)},false)
  this.wall(FX-.02,X0,-SIDE,-4.5);this.wall(FX-.02,X0,4.5,SIDE);this.wall(FX-.62,FX,7.4,8.4,1)
  this.sign=new Sign(this.g,FX-.17,5.02,0,6.2,.78,-PI/2,{px:220,lit:true,mid:true});this.sign.mesh.material.fog=false;this.build(b=>b.box(FX-.1,5.02,0,.12,.86,6.3,0x202734,'satin'))
 }
 body(b,x0,x1,z0,z1,h,mat,c,y0=0){b.box((x0+x1)/2,(y0+h)/2,(z0+z1)/2,Math.abs(x1-x0),h-y0,Math.abs(z1-z0),c,mat)}
 front(){if(modern)return this.modernFront()
  // our side of it: brick, tall workshop windows, and a door in the middle
  const t=GRIM?0xd0c6ba:0xffffff,o={tint:t},LOBBY=[-3,3]
  const up=(b,u,z)=>{ // storeys two and three, then the parapet
   if(z===0){put(b,'F_standard_standard_01',u,3,0,o);put(b,'F_window_centered_double_01',u,6,0,o)}
   else if(Math.abs(z)%2){put(b,'F_window_tall_large_02',u,3,0,o);put(b,'F_window_tall_large_03',u,6,0,o)}
   else{put(b,'F_window_centered_large_01',u,3,0,o);put(b,'F_window_centered_large_02',u,6,0,o)}
   put(b,'F_crown_standard_standard_01',u,9,0,o);put(b,'F_cornice02_standard_standard_01',u,8.86,.0,o)
  }
  this.build(b=>{b.at(FX,0,0,-PI/2,()=>{for(let i=-7;i<=7;i++){const u=i*3
    if(i===0){for(const q of [-1,1]){b.box(q*1.24,1.5,-.05,.52,3,.1,t,'o_brick');b.box(q*1.24,.27,.03,.52,.55,.06,GRIM?0x8a857b:0xc9c5bc,'o_kerb')}b.box(0,2.72,-.05,1.96,.56,.1,t,'o_brick');b.box(0,2.45,.025,2.36,.2,.09,GRIM?0x8a857b:0xc9c5bc,'o_kerb')}
    else if(Math.abs(i)%2){put(b,'F_window_tall_large_01',u,0,0,{...o,swap:LOBBY.includes(u)?{pane:'o_clear'}:null});put(b,'F_dado_standard_standard_01',u,0,0,o)}
    else if(i===4){put(b,'F_door_recessed_small_01',u,0,0,o);put(b,'F_dado_door_recessed_small_01',u,0,0,o)}
    else{put(b,'F_window_centered_large_01',u,0,0,o);put(b,'F_dado_standard_standard_01',u,0,0,o)}
    up(b,u,i);if(i>-7)put(b,'F_wall_pier_standard_01',u-1.5,0,.0,o)}
    for(const u of [-1.28,1.28])put(b,'seclight',u,2.62,.2,{})
    b.box(0,6.2,-6.4,45-.04,5.9,12,t,'o_brick');put(b,'aircon',-7.6,.02,.42);put(b,'aircon',-8.6,.02,.42);put(b,'utility',7.7,0,.25)})})
  this.wall(FX-.02,X0,-SIDE,-4.5);this.wall(FX-.02,X0,4.5,SIDE);for(const [z,w] of [[-7.6,.8],[-8.6,.8],[7.7,.9]])this.wall(FX-.62,FX,z-w/2,z+w/2,1)
  this.sign=new Sign(this.g,FX-.05,3.95,0,3.3,.92,-PI/2,{px:300,lit:true,mid:true});this.build(b=>b.box(FX-.02,3.95,0,.05,1.02,3.4,COL.ink,'satin'));this.sign.mesh.material.fog=false
 }
 park(){
  const body=this.body
  const wallrun=(b,x,z,ry,n,fn)=>b.at(x,0,z,ry,()=>{for(let i=0;i<n;i++)fn(b,i*3+1.5,i)})
  const A=GRIM?{awall:0xb3a78f,atrim:0xa79b84,atrim2:0xb5b1a8,awin:0xbab5aa}:{awall:0xfff0d8,atrim:0xffffff,atrim2:0xffffff,awin:0xffffff},F=GRIM?0xc9bfb2:0xffffff
  this.build(b=>{ // flats along one side
   body(b,FENCE+.7,FX,-SIDE-6,-SIDE-.32,9.35,'o_render',A.awall)
   wallrun(b,FENCE,-SIDE,0,7,(b,u,i)=>{const o={tint:A};for(let f=0;f<3;f++){put(b,f?['A_window_centered_large_02','A_window_centered_small_01','A_window_centered_double_02'][(i+f)%3]:i%3===1?'A_window_centered_small_01':'A_standard_standard_01',u,f*3,0,o);put(b,'A_cornice_standard_standard_01',u,f*3+2.8,.02,o)}put(b,'A_dado_standard_standard_01',u,0,.02,o);put(b,'A_crown_standard_standard_01',u,9,0,o)})},false)
  this.build(b=>{ // a brick yard wall along the other
   body(b,FENCE+.02,FX,SIDE+.02,SIDE+.3,3.28,'o_brick',F)
   wallrun(b,FX,SIDE,PI,7,(b,u,i)=>{put(b,'F_standard_standard_01',u,0,0,{tint:F});put(b,'F_dado_standard_standard_01',u,0,0,{tint:F});put(b,'F_crown_standard_standard_01',u,3,0,{tint:F});if(i)put(b,'F_wall_pier_standard_01',u-1.5,0,0,{tint:F})})})
  this.wall(FENCE-.2,FX,-SIDE-.3,-SIDE);this.wall(FENCE-.2,FX,SIDE,SIDE+.3)
  this.build(b=>{const z0=3.75,n=Math.round((SIDE-.02-z0)/1.914),w=(SIDE-.02-z0)/n;for(const s of [-1,1]){for(let i=0;i<n;i++)b.at(FENCE,-.02,s*(z0+w*(i+.5)),PI/2,()=>put(b,'fence',0,0,0,{sx:w/1.914}));for(let i=0;i<=n;i++)b.at(FENCE,-.02,s*Math.min(SIDE-.09,z0+i*w),PI/2,()=>put(b,'fencepost'))}})
  for(const s of [-1,1])this.wall(FENCE-.06,FENCE+.06,s*3.7,s*SIDE,2.45,true)
  this.build(b=>{for(const [x,z,r] of [[FENCE+.95,-12.4,0],[FENCE+.95,12.4,0],[FX-2.45,-12.9,PI],[FX-2.45,12.9,PI],[FAR-.5,-7,0],[FAR-.5,9,0]]){b.at(x,x<FENCE||x>FX-3?0:0,z,r,()=>put(b,'lamp',.18));this.wall(x-.12,x+.12,z-.12,z+.12,3.8)}})
  // parked cars. Two bays by the door are always free, for the boss.
  const plan=[['hatch',1],['suv',0],null,['sedan',1],null,['van',0],['compact',1], ['compact',0],null,['wagon',0],['hatch',0],null,['sedan',0],['suv',1], ['covered',0],null,['van',1],['sedan',1],['hatch',0],null, null,['wagon',1],['compact',0],null,['suv',0],['hatch',1]]
  const near=this.bays.filter(q=>!q[2]),far=this.bays.filter(q=>q[2]);[...near,...far].forEach((q,i)=>{const p=plan[i];if(!p||i===0&&false)return;const wob=((i*7919)%13-6)/6;this.car(p[0],q[0]+wob*.12,q[1]+wob*.08,PI/2*(p[1]?1:-1)+wob*.025)})
  this.car('van',FAR+1.35,-14,0);this.car('compact',FAR+1.3,-8.6,0);this.car('wagon',FAR+1.35,13.5,PI);this.car('suv',KERB-1.4,17.5,0)
 }
 car(k,x,z,ry){
  const c=new T.Group,name=k==='covered'?'covered':'car_'+k,[lo,hi]=size[name],mesh=[];c.position.set(x,ROAD,z);c.rotation.y=ry;c.userData.live=true
  const body=new T.Group,rims=[];body.userData.live=true;c.add(body);for(const m in geos[name]){const g=geos[name][m];if(!g.attributes.color)g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3));const q=new T.Mesh(g,M[key(m)]);q.castShadow=m!=='glass';q.receiveShadow=true;q.userData.live=true;(m.startsWith('wheel')?c:body).add(q);if(m==='optics')mesh.push(q);if(m.startsWith('wheel'))rims.push(q)}
  {const b=new Builder(c),w=hi[0]-lo[0],l=hi[2]-lo[2];b.shade(0,0,w*1.5,l*1.22);b.shade(0,0,w*1.15,l*1.05);b.done(false)}this.g.add(c)
  const q={k,c,body,rims,x,z,W:(hi[0]-lo[0])/2-.08,L:(hi[2]-lo[2])/2-.06,hi:hi[1],h:hi[1]+ROAD,front:LOCK[k][2],home:[x,z,ry],solid:[],lights:mesh,pane:M.o_glass,vx:0,vz:0,ax:0,az:0,alarm:0,tune:this.cars.length%3,cover:k==='covered'}
  for(let i=0;i<5;i++){const s=[0,0,0,0,0,false,true];q.solid.push(s);this.solid.push(s)}this.cars.push(q);this.block(q,true)
 }
 block(c,on){ // staff and you walk round it, whichever way it was left. Five squares along its length do for that; the physics has its real shape
  const a=c.c.rotation.y,s=Math.abs(Math.sin(a)),k=Math.abs(Math.cos(a)),l=c.L/5,w=k*c.W+s*l,d=s*c.W+k*l;c.solid.forEach((b,i)=>{const t=(i-2)*l*2,x=c.x+Math.sin(a)*t,z=c.z+Math.cos(a)*t;if(on){b[0]=x-w;b[1]=x+w;b[2]=z-d;b[3]=z+d;b[4]=c.h*.62}else{b[0]=b[1]=b[2]=b[3]=999;b[4]=0}})
 }
 near(c,p,pad=0){ // the closest point of a car to you, and how far off it is
  const a=c.c.rotation.y,C=Math.cos(a),S=Math.sin(a),dx=p.x-c.x,dz=p.z-c.z,u=dx*C-dz*S,v=dx*S+dz*C,U=T.MathUtils.clamp(u,-c.W-pad,c.W+pad),W=T.MathUtils.clamp(v,-c.L-pad,c.L+pad);return {x:c.x+U*C+W*S,z:c.z-U*S+W*C,d:Math.hypot(u-U,v-W)}
 }
 wheels(c){ // cut the four wheels apart so they can turn. Only done for a car somebody drives
  if(c.wheel)return;c.wheel=[];for(const q of c.rims){const g=q.geometry,p=g.attributes.position,ix=g.index;for(const sx of [-1,1])for(const sz of [-1,1]){const idx=[],box=new T.Box3,v=new T.Vector3;for(let i=0;i<ix.count;i+=3){const a=ix.getX(i);if(p.getX(a)*sx>0&&p.getZ(a)*sz>0)for(let k=0;k<3;k++){const n=ix.getX(i+k);idx.push(n);box.expandByPoint(v.fromBufferAttribute(p,n))}}if(!idx.length)continue
    const mid=box.getCenter(new T.Vector3),n=new T.BufferGeometry;for(const k in g.attributes)n.setAttribute(k,g.attributes[k]);n.setIndex(idx);const m=new T.Mesh(n,q.material),hub=new T.Group,roll=new T.Group;m.castShadow=m.receiveShadow=true;m.position.copy(mid).negate();for(const o of [m,hub,roll])o.userData.live=true;hub.position.copy(mid);hub.add(roll);roll.add(m);c.c.add(hub);c.wheelR=(box.max.y-box.min.y)/2;c.wheel.push({hub,roll,steers:sz===c.front})}q.visible=false}
 }
 send(c){ // back to its own space, good as new
  c.wreck?.mend();[c.x,c.z]=c.home;c.c.position.set(c.x,ROAD,c.z);c.c.rotation.set(0,c.home[2],0);for(const w of c.wheel||[])w.hub.rotation.y=0;c.away=false;c.open=false;this.block(c,true)
 }
 ring(c,sfx){if(c.cover||c.alarm>0)return;c.voice=sfx.recording?.(c.tune);c.alarm=c.voice?.length||7}
 street(){
  const col=GRIM?[{awall:0xa8a08c,atrim:0x98907d,atrim2:0xb5b1a8,awin:0xbab5aa},{awall:0x8d9a94,atrim:0x7f8c86,atrim2:0xb5b1a8,awin:0xbab5aa}]:[{awall:0xffdcc0,atrim:0xffffff,atrim2:0xffffff,awin:0xffffff},{awall:0xc3e2dc,atrim:0xffffff,atrim2:0xffffff,awin:0xffffff}],F=GRIM?0xc9bfb2:0xffffff
  const flats=(b,u,i,tint,n=3)=>{const o={tint};for(let f=0;f<n;f++){const door=!f&&i%4===1;put(b,door?'A_door_centered_large_01':f?['A_window_centered_double_02','A_window_centered_large_02','A_window_centered_small_01'][(i*2+f)%3]:['A_window_centered_double_01','','A_window_centered_large_01','A_window_centered_double_01'][i%4],u,f*3,0,o);put(b,'A_cornice_standard_standard_01',u,f*3+2.8,.02,o);if(!f)put(b,door?'A_dado_door_centered_large_01':'A_dado_standard_standard_01',u,0,.02,o)}put(b,'A_crown_standard_standard_01',u,n*3,0,o);if(i)put(b,'A_wall_pier_standard_01',u-1.5,0,0,o)}
  const works=(b,u,i)=>{const o={tint:F};if(i===1){put(b,'F_door_garage_door_01',u+1.5,0,0,o);put(b,'F_dado_garage_door_01',u+1.5,0,0,o)}else if(i!==2){put(b,i===4?'F_door_centered_small_01':'F_window_centered_large_01',u,0,0,o);put(b,i===4?'F_dado_door_centered_small_01':'F_dado_standard_standard_01',u,0,0,o)}put(b,'F_window_centered_double_01',u,3,0,o);put(b,'F_cornice02_standard_standard_01',u,2.92,0,o);put(b,'F_crown_standard_standard_01',u,6,0,o)}
  for(const [j,[z,n,fn]] of [[END,7,(b,u,i)=>flats(b,u,i,col[0])],[END-21,6,works],[END-39,8,(b,u,i)=>flats(b,u,i,col[1],4)]].entries())this.build(b=>{this.body(b,WEST-7,WEST-.34,z-n*3+.02,z-.02,[9.35,6.2,12.35][j],j===1?'o_brick':'o_render',j===1?F:col[j?1:0].awall);b.at(WEST,0,z,PI/2,()=>{for(let i=0;i<n;i++)fn(b,i*3+1.5,i)})},false)
  // both ends of the road, and our own neighbours beyond the car park walls
  this.build(b=>{this.body(b,WEST+.02,WEST+15,-END-7,-END-.34,9.35,'o_render',col[0].awall);this.body(b,FENCE+.34,FENCE+7,-END+.02,-SIDE-.34,9.35,'o_render',(GRIM?col[1]:col[0]).awall);b.at(WEST,0,-END,0,()=>{for(let i=0;i<5;i++)flats(b,i*3+1.5,i,col[0])});b.at(FENCE,0,-SIDE,-PI/2,()=>{for(let i=0;i<3;i++)flats(b,-i*3-1.5,2-i,GRIM?col[1]:col[0])})},false)
  this.build(b=>{this.body(b,WEST+.02,WEST+15,END+.34,END+7,6.2,'o_brick',F);this.body(b,FENCE+.34,FENCE+5.66,SIDE+.66,END-.02,9.35,'o_render',col[0].awall);b.at(FENCE+6,0,SIDE+.32,PI,()=>{for(let i=0;i<2;i++)flats(b,i*3+1.5,i+2,col[0])});b.at(FENCE+6,0,END+.32,PI/2,()=>{for(let i=0;i<3;i++)flats(b,i*3+1.5,i+2,col[0])});b.at(WEST+15,0,END,PI,()=>{for(let i=0;i<5;i++)works(b,i*3+1.5,i)});b.at(FENCE,0,END,-PI/2,()=>{for(let i=0;i<3;i++)flats(b,-i*3-1.5,2-i,col[0])})},false)
  this.build(b=>{for(const s of [-1,1])for(let i=0;i<4;i++){const x=KERB-.95-i*1.7;b.at(x,ROAD,s*26,(i%2?.05:-.04),()=>put(b,'barrier'));this.solid.push([x-.8,x+.8,s*26-.32,s*26+.32,.83,false,false])}})
  this.wall(WEST-.3,WEST,-END,END);this.wall(WEST,KERB+5,-END-.3,-END+.02);this.wall(WEST,KERB+5,END-.02,END+.3);this.wall(FENCE-.02,FENCE+.3,-END,-SIDE);this.wall(FENCE-.02,FENCE+.3,SIDE,END);this.wall(WEST,FENCE,-26.4,-26.1,12,true);this.wall(WEST,FENCE,26.1,26.4,12,true) // the road is shut past the barriers
 }
 loose(b){ // bins and rubbish: these belong to the building's physics, so you can knock them over
  const thing=(o,k,x,z,ry,y=0,p={})=>b.at(x,y,z,ry,()=>b.loose(o,()=>put(b,k,0,0,0,p)))
  for(const [x,z,r] of [[FX-.62,10.1,-PI/2],[FX-.62,10.95,-PI/2+.08],[FX-.66,11.8,-PI/2-.05],[FAR-1.95,-2.2,PI/2],[FAR-1.95,-3.05,PI/2+.06]]){thing({n:'Wheelie bin',kg:7.5,snd:'plastic',price:40},'bin',x,z,r);b.shade(x,z,1.05,1.05)}
  if(modern){for(const [x,z] of [[FX-.75,-6.4],[FX-.75,6.4]]){thing({n:'Bench',kg:18,snd:'wood',price:140},'bench',x,z,-PI/2);b.shade(x,z,1,1.6)}
   const X=FX-1.5,Z=-11.6;thing({n:'Cafe table',kg:9,snd:'metal',price:80},'cafetable',X,Z,0);b.shade(X,Z,1.2,1.2);for(const [dz,r] of [[-.85,0],[.85,PI]]){thing({n:'Cafe chair',kg:4,snd:'metal',price:45},'cafechair',X,Z+dz,r+PI);b.shade(X,Z+dz,.9,.9)}return}
  for(const [x,z] of [[FX-.5,3.1],[FX-.55,-10.6],[FENCE+1.05,4.3]]){thing({n:'Dustbin',kg:6,snd:'metal',price:25},'trash',x,z,z,.0);b.shade(x,z,.85,.85)}
  for(const [i,[x,z]] of [[FX-.55,-11.7],[FX-.62,-11.66],[FX-1.25,-12.05]].entries())b.at(x,i===1?.17:0,z,i*1.3,()=>b.loose({n:'Old tyre',kg:7,round:true,snd:'rubber',price:12},()=>put(b,'tyre',0,.085,-.3,{rx:PI/2})))
  for(const [x,z,r] of [[FX-.6,-2.25,-PI/2+.3],[FX-.75,-3.4,-PI/2-.45]]){thing({n:'Plastic chair',kg:2.4,snd:'plastic',price:9},'chair',x,z,r);b.shade(x,z,.8,.8)}
 }
 // ---- what happens out there
 beside(p,look){ // the car you are standing next to and looking at
  let best=null,bd=1.15;for(const c of this.cars){const {x,z,d}=this.near(c,p),dx=x-p.x,dz=z-p.z,to=Math.hypot(c.x-p.x,c.z-p.z)||1;if(d<bd&&((dx*look.x+dz*look.z)/(d||1)>.35||((c.x-p.x)*look.x+(c.z-p.z)*look.z)/to>.5)){bd=d;best=c}}return best
 }
 lock(c,p,ok){ // where its driver's door lock is, and where to crouch to get at it. Your side of the car first.
  const [y,z]=LOCK[c.k],ray=new T.Raycaster;c.c.updateMatrixWorld(true);const sides=[1,-1].map(s=>{const n=new T.Vector3(s,0,0).transformDirection(c.c.matrixWorld);return {n,o:c.c.localToWorld(new T.Vector3(s*3,y,z))}}).sort((a,b)=>a.o.distanceToSquared(p)-b.o.distanceToSquared(p))
  for(const {n,o} of sides){ray.set(o,n.clone().negate());const h=ray.intersectObject(c.c,true)[0];if(!h)continue;for(const d of [.56,.5,.62,.45]){const x=h.point.x+n.x*d,q=h.point.z+n.z*d;if(ok(x,q))return {at:h.point.clone(),x,z:q,n}}}return null
 }
 floor(x,z){return this.pave.some(([a,b,c,d])=>x<=a&&x>=b&&z>=c&&z<=d)||x>FX?0:ROAD}
 hit(from,dir,reach,power,sfx){ // clouting a car: it rocks, and usually it complains
  for(const c of this.cars)for(let d=.3;d<reach;d+=.12){const x=from.x+dir.x*d,y=from.y+dir.y*d,z=from.z+dir.z*d;if(y>c.h+.05||y<ROAD||this.near(c,{x,z}).d>.06)continue
   const a=c.c.rotation.y,lx=dir.x*Math.cos(a)-dir.z*Math.sin(a),lz=dir.x*Math.sin(a)+dir.z*Math.cos(a);c.vz-=lx*power*.075;c.vx+=lz*power*.03;sfx.car?.(power);if(power>3)this.ring(c,sfx);return {x,y,z}}
  return null
 }
 step(dt,clock,near,sfx,air=1){this.sky.position.copy(near)
  for(const c of this.cars){if(Math.abs(c.ax)+Math.abs(c.az)+Math.abs(c.vx)+Math.abs(c.vz)>1e-4){c.vx+=(-150*c.ax-4.5*c.vx)*dt;c.vz+=(-120*c.az-4*c.vz)*dt;c.ax+=c.vx*dt;c.az+=c.vz*dt;c.body.rotation.set(c.ax,0,c.az)}
   if(c.alarm>0){const was=c.alarm;c.alarm-=dt;const on=c.alarm>0&&c.alarm%.8<.4,v=Math.max(0,1-Math.hypot(near.x-c.x,near.z-c.z)/42)**1.6*(.16+.84*air);c.voice?.volume(v);if(!c.voice&&Math.floor(was*2)!==Math.floor(c.alarm*2)&&c.alarm>0)sfx.alarm?.(v,on);if(c.alarm<=0){c.voice?.stop();c.voice=null}if(on!==c.on){c.on=on;for(const q of c.lights)q.material=on?this.flash:M.o_optics}}}
 }
 get flash(){if(!this._f){const m=this._f=M.o_optics.clone();m.emissive=new T.Color(0xff9a2a);m.emissiveMap=m.map;m.emissiveIntensity=2.4;m.envMap=this.env;this.mats.push(m)}return this._f}
 light(k){if(Math.abs(k-this.k)<.004)return;this.k=k;for(const m of this.mats)m.envMapIntensity=(GRIM?1.7:1.45)*(1-k)+(GRIM?1.0:.95)*k}
}
// the lobby's end wall, seen from inside, with the way out in the middle
export function endWall(b,B){
 if(modern){ // glass either side of a sliding entrance. The frame around it belongs to the building outside.
  const white=0xd6d9dc;for(const s of [-1,1]){b.box(X0-.1,.23,s*3.16,.2,.46,2.7,COL.wall,'matte');b.box(X0-.1,.475,s*3.16,.26,.03,2.7,white,'satin');b.box(X0-.02,1.72,s*4.47,.06,2.55,.06,white,'satin')}
  b.box(X0-.15,2.9,0,.3,.2,9,COL.wall,'matte');b.box(X0-.15,.003,0,.34,.01,3.6,0x55585c,'metal')
  b.at(X0-.17,0,0,PI/2,()=>put(b,'slide_fixed'))
  B.wall(FX,X0,-4.5,-1.82);B.wall(FX,X0,1.82,4.5);for(const s of [-1,1])B.wall(X0-.23,X0-.1,s*1.03,s*1.82,2.5,true);B.extra.push([FX,X0,2.46,3,-1.85,1.85])
  const leaves=[['slide_l',-1],['slide_r',1]].map(([k,s])=>{const n=new Builder(B.group);put(n,k);n.done(false);n.g.rotation.y=PI/2;n.g.children.forEach(m=>{m.matrixAutoUpdate=true;m.receiveShadow=true;if(m.material.transparent)m.renderOrder=3});return [n.g,s]})
  const d={g:B.group,x:X0-.17,z:0,w:2.16,axis:'z',travel:.8,cx:X0-.15,cz:0,open:0,leaves,way:true};B.doors.push(d);B.setDoor(d,0);return
 }
 const D=X0-FX-.02,cx=X0-D/2,part=(z0,z1,y0,y1)=>{if(y1-y0<.01||z1-z0<.01)return;if(!GRIM)return b.box(cx,(y0+y1)/2,(z0+z1)/2,D,y1-y0,z1-z0,COL.wall,'matte');const lo=Math.min(y1,1.24),hi=Math.max(y0,1.24);if(lo>y0)b.box(cx,(y0+lo)/2,(z0+z1)/2,D,lo-y0,z1-z0,0x5f6d58,'plaster');if(y1>hi)b.box(cx,(hi+y1)/2,(z0+z1)/2,D,y1-hi,z1-z0,0xa8a082,'plaster')},w=.98
 part(-w,w,2.36,3);for(const s of [-1,1]){const q=(a,c,y0,y1)=>part(Math.min(s*a,s*c),Math.max(s*a,s*c),y0,y1);q(w,1.95,0,3);q(4.05,4.5,0,3);q(1.95,4.05,0,1.0);q(1.95,4.05,2.94,3)
  b.box(X0+.006,.05,s*(w+4.5)/2,.012,.1,4.5-w,COL.ink,'matte');b.box(X0-.05,1.015,s*3,.2,.03,2.2,GRIM?0x4a463c:COL.pale,'satin')
  if(GRIM)for(let z=2.05;z<4.02;z+=.19)b.cyl(X0-.06,1.97,s*z,.022,1.92,COL.ink,'metal')}
 for(const z of [-.955,.955])b.box(cx,1.18,z,D+.02,2.36,.05,GRIM?0x2c2b27:0x3b4452,'satin');b.box(cx,2.34,0,D+.02,.05,1.96,GRIM?0x2c2b27:0x3b4452,'satin');b.box(cx,.004,0,D+.1,.012,1.86,0x55585c,'metal')
 B.wall(FX,X0,-4.5,-.95);B.wall(FX,X0,.95,4.5);B.extra.push([FX,X0,2.32,3,-1,1])
 const leaves=[['door_a',1],['door_b',-1]].map(([k,s])=>{const n=new Builder(B.group);put(n,k,s*.465,0,0);n.done(true);n.g.children.forEach(m=>{m.matrixAutoUpdate=true;m.receiveShadow=true});return [n.g,s]})
 const d={g:B.group,x:X0-.16,z:0,w:1.86,swing:true,cx:X0-.15,cz:0,open:0,leaves,way:true};B.doors.push(d);B.setDoor(d,0)
}
export const swing=(o,v)=>{const e=v*v*(3-2*v),f=e*1.72;for(const [g,s] of o.leaves){g.position.set(o.x-Math.sin(f)*.465,0,o.z+s*(.93-Math.cos(f)*.465));g.rotation.y=PI/2+s*f}}
