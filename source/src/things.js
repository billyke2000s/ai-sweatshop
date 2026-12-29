// The things you carry, the leaky buckets, and how water behaves.
import * as T from 'three'
import {Builder,M,COL,GRIM,HEAD,BODY,canvas,texture} from './kit.js'
const PI=Math.PI,p2=a=>a.map(q=>new T.Vector2(...q)),lathe=(a,n=28)=>new T.LatheGeometry(p2(a),n)

export function makeMallet(){ // the head runs front to back, so a rubber face meets whatever you hit
 const b=new Builder,Y=.24,blk=0x1d2128,org=0xe88a2e
 b.geo(lathe([[0,-.42],[.017,-.42],[.021,-.405],[.02,-.2],[.0145,-.08],[.014,.05],[.0165,.17],[.016,.318],[0,.318]],20),0,0,0,1,1,1.12,0xb98a55,'satin')
 b.geo(lathe([[.0215,-.408],[.0245,-.39],[.023,-.3],[.0245,-.21],[.0195,-.19]],20),0,0,0,1,1,1.12,blk,'cloth');for(let i=0;i<6;i++)b.geo(new T.TorusGeometry(.0238,.0022,6,20),0,-.375+i*.03,0,1,1.12,1,0x32373f,'satin',PI/2)
 b.geo(lathe([[.052,-.098],[.0575,-.09],[.0605,-.05],[.0605,.05],[.0575,.09],[.052,.098]],32),0,Y,0,1,1,1,blk,'satin',PI/2)
 for(const s of [-1,1]){ // rounded rubber ends, one closed shape each
  b.geo(lathe([[.05,.09],[.064,.092],[.0675,.1],[.0675,.128],[.064,.139],[.054,.145],[0,.147]],32),0,Y,0,1,1,1,org,'satin',s*PI/2);b.geo(new T.TorusGeometry(.0605,.0035,8,32),0,Y,s*.084,1,1,1,0x8c9096,'metal')}
 b.cyl(0,Y+.059,0,.046,.012,0x8c9096,'metal',0,0,0,20);b.cyl(0,Y-.06,0,.046,.014,0x8c9096,'metal',0,0,0,20);b.box(0,.3185,0,.005,.002,.026,0x5d4327,'satin')
 return b.done()
}

let label;function hornLabel(){ // wraps right round the can
 if(label)return label;const c=canvas(1024,360);c.fillStyle='#f3ead4';c.fillRect(0,0,1024,360);c.fillStyle='#17191d';c.fillRect(0,0,1024,64);c.fillRect(0,300,1024,60);for(let i=0;i<34;i++){c.fillStyle='#f2b632';c.beginPath();c.moveTo(i*62,300);c.lineTo(i*62+30,300);c.lineTo(i*62+2,360);c.lineTo(i*62-28,360);c.fill()}
 c.textAlign='center';c.textBaseline='middle';for(const x of [256,768]){c.fillStyle='#f3ead4';c.font=`600 40px ${BODY}`;c.fillText('MORALE BOOSTER',x,35);c.fillStyle='#b32a1e';c.font=`600 112px ${HEAD}`;c.fillText('AIR HORN',x,132);c.fillStyle='#17191d';c.font=`600 34px ${BODY}`;c.fillText('Aim at staff. Press.',x,216)}
 const t=texture(c);return label=new T.MeshStandardMaterial({map:t,roughness:.4})
}
let can;export function makeHorn(){
 const b=new Builder,red=0xc22c1e,white=0xe9e4d6,dark=0x17191d
 b.geo(lathe([[0,-.185],[.026,-.185],[.0325,-.18],[.034,-.172],[.034,.0],[.0325,.012],[.026,.026],[.0165,.034],[.0165,.04],[0,.04]],32),0,0,0,1,1,1,red,'gloss')
 for(const y of [-.171,.002])b.geo(new T.TorusGeometry(.0342,.0022,8,32),0,y,0,1,1,1,0xc9ccd0,'metal',PI/2)
 b.geo(lathe([[.012,.034],[.021,.036],[.0225,.044],[.02,.058],[.0165,.07],[.0165,.085],[0,.085]],24),0,0,0,1,1,1,white,'gloss')
 // sound box, with a ribbed cap on the back
 const Y=.098,Z=.006;b.geo(lathe([[0,-.026],[.012,-.026],[.026,-.022],[.0305,-.016],[.0305,.014],[.0275,.022],[.02,.026],[0,.026]],32),0,Y,Z,1,1,1,white,'gloss',PI/2)
 for(let i=0;i<20;i++){const a=i/20*2*PI;b.box(Math.cos(a)*.0302,Y+Math.sin(a)*.0302,Z+.004,.003,.003,.02,0xcfc8b6,'gloss',0,0,a)}b.geo(new T.TorusGeometry(.016,.0022,8,26),0,Y,Z+.026,1,1,1,red,'gloss');b.ball(0,Y,Z+.025,.014,.014,.006,red,'gloss')
 // the trumpet: a proper flare, rolled lip, dark throat
 const out=[],inn=[];for(let i=0;i<=16;i++){const u=i/16,z=.018+u*.142,r=.0085+.0425*(Math.exp(u*3.1)-1)/(Math.exp(3.1)-1)+.006*u;out.push([r,z]);inn.unshift([Math.max(.004,r-.0026),z])}
 b.geo(lathe([...out,[.0592,.1625],[.0585,.165],[.0555,.1645],...inn.slice(1)],36),0,Y,0,1,1,1,white,'gloss',-PI/2);b.cyl(0,Y,-.03,.012,.002,dark,'matte',PI/2,0,0,16)
 // press here
 b.soft(0,Y+.034,.006,.021,.014,.03,white,'gloss',.004);b.soft(0,Y+.0425,.007,.017,.01,.024,red,'gloss',.004)
 const g=b.done(),m=new T.Mesh(can??=new T.CylinderGeometry(.03435,.03435,.15,36,1,true),hornLabel());can.userData.keep=true;m.position.y=-.085;m.rotation.y=PI/2-.78;m.updateMatrix();g.add(m);g.userData.label=m;return g
}

// ---------- water ----------
const W={blue:0x3d95cf,puddle:0x2f7fae};export const WATER=W
let surf;export function makeWater(radius){ // a bucket's surface: ripples run out from every drip
 const m=new T.ShaderMaterial({uniforms:{t:{value:0},hit:{value:-9},slosh:{value:0},lamp:{value:GRIM?.8:1}},
  vertexShader:`varying vec2 q;varying vec3 e,N;uniform float t,slosh;void main(){q=uv*2.-1.;vec3 p=position;p.y+=slosh*.03*sin(t*9.+q.x*2.6);vec4 w=modelViewMatrix*vec4(p,1.);e=-w.xyz;N=normalMatrix*vec3(0.,1.,0.);gl_Position=projectionMatrix*w;}`,
  fragmentShader:`varying vec2 q;varying vec3 e,N;uniform float t,hit,slosh,lamp;
void main(){float r=length(q),a=t-hit,k=exp(-a*1.5)*step(0.,a);
 float ring=sin(r*24.-a*17.)*k*smoothstep(a*1.5+.1,a*1.5-.35,r);
 vec2 w=q+.16*vec2(sin(q.y*5.+t*1.1),cos(q.x*4.6-t*.9));float idle=sin(w.x*6.+t*.8)*sin(w.y*6.4-t*.7)*.2+sin(w.x*9.+w.y*4.+t*5.)*slosh*.45;
 float h=ring*.75+idle;vec2 g=vec2(dFdx(h),dFdy(h));
 vec3 n=normalize(normalize(N)+vec3(-g*2.2,0.)),v=normalize(e);float f=pow(1.-max(0.,dot(n,v)),3.);
 vec3 c=mix(vec3(.012,.13,.30),vec3(.05,.42,.72),.45+.55*h);
 c+=vec3(.35,.62,.78)*smoothstep(.12,.62,h)*.42+vec3(.5,.68,.8)*f*.6;
 c+=vec3(1.,.95,.8)*pow(max(0.,dot(reflect(-v,n),normalize(vec3(.25,.9,.35)))),46.)*.9;
 c=mix(c,vec3(.01,.06,.12),smoothstep(.86,1.,r)*.75);
 gl_FragColor=vec4(c*lamp,1.);
 #include <colorspace_fragment>
}`})
 surf??=(()=>{const g=new T.CircleGeometry(1,28).rotateX(-PI/2);g.userData.keep=true;return g})();const w=new T.Mesh(surf,m);w.scale.set(radius,1,radius);return w
}
export function bucketShape(b,x,z){
 b.cyl(x,.016,z,.228,.024,0x4a5358,'satin',0,0,0,28);b.geo(lathe([[.112,.004],[.116,.01],[.118,.03],[.151,.288],[.156,.292],[.157,.299],[.152,.302],[.147,.298],[.113,.028]],28),x,0,z,1,1,1,0x8a959b,'metal')
 for(const [y,r] of [[.1,.1275],[.215,.1425]])b.geo(new T.TorusGeometry(r,.0026,6,28),x,y,z,1,1,1,0x79848a,'metal',PI/2)
 b.geo(new T.TorusGeometry(.153,.0036,6,20,PI),x,.283,z,1,1,.95,0x5c666b,'metal',PI/2-.12);for(const s of [-1,1])b.soft(x+s*.153,.272,z,.014,.034,.03,0x6b757b,'metal',.004)
}
export function makePuddle(tex){ // wet floor: mostly see-through, darker underneath, bright where it catches a light
 return new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,uniforms:{map:{value:tex},t:{value:0},hit:{value:-9},fade:{value:1},at:{value:new T.Vector2},lamp:{value:GRIM?.8:1}},
  vertexShader:`varying vec2 q;varying vec3 w;uniform float t;void main(){q=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`uniform sampler2D map;varying vec2 q;varying vec3 w;uniform float t,hit,fade,lamp;uniform vec2 at;
void main(){float a=texture2D(map,q).a,edge=smoothstep(.3,.42,a);if(edge<.01)discard;float rim=1.-smoothstep(.42,.7,a);
 float d=length(w.xz-at),s=t-hit,ring=sin(d*42.-s*15.)*exp(-s*1.7)*step(0.,s)*smoothstep(s*.75+.06,s*.75-.2,d);
 vec2 p=w.xz*3.+.5*vec2(sin(w.z*4.+t*.7),cos(w.x*3.7-t*.6));float h=sin(p.x*1.9+t*.5)*sin(p.y*2.1-t*.45)*.5+ring;vec2 g=vec2(dFdx(h),dFdy(h));
 vec3 n=normalize(vec3(-g.x*2.6,1.,g.y*2.6)),v=normalize(cameraPosition-w),r=reflect(-v,n);float f=pow(1.-max(0.,dot(n,v)),3.);
 float glint=smoothstep(.55,.95,sin(r.x*5.+w.x*.6)*sin(r.z*5.+w.z*.6))*.5+pow(max(0.,dot(r,normalize(vec3(.2,.9,-.3)))),60.);
 vec3 c=vec3(.02,.16,.27)+vec3(.10,.30,.42)*(.35+.4*h)+vec3(.55,.75,.86)*(f*.55+glint*.42+max(0.,ring)*.5)+vec3(.12,.24,.3)*rim;
 gl_FragColor=vec4(c*lamp,edge*fade*(.46+.3*f+.22*glint+.12*rim));
 #include <colorspace_fragment>
}`})
}
const ZERO=new T.Matrix4().makeScale(0,0,0),m4=new T.Matrix4,qq=new T.Quaternion,va=new T.Vector3,vb=new T.Vector3,Z=new T.Vector3(0,0,1)
export class Arcs{ // jagged blue sparks between two points, redrawn about twenty times a second
 constructor(scene){
  this.N=120;this.mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xa8e4ff,fog:false,toneMapped:false}),this.N);this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(this.mesh);this.jobs=[];this.wait=0;this.n=0
 }
 add(secs,pairs){this.jobs.push({t:secs,pairs})} // pairs: gives back a list of [from, to]
 bolt(a,b){
  const n=8,far=a.distanceTo(b),from=a.clone(),to=new T.Vector3
  for(let i=1;i<=n&&this.n<this.N;i++){
   to.lerpVectors(a,b,i/n);if(i<n){const k=far*.13+.02;to.x+=(Math.random()-.5)*k;to.y+=(Math.random()-.5)*k;to.z+=(Math.random()-.5)*k}
   va.subVectors(to,from);const l=va.length()||1e-4,w=.004+Math.random()*.006;qq.setFromUnitVectors(Z,va.multiplyScalar(1/l));m4.compose(vb.lerpVectors(from,to,.5),qq,va.set(w,w,l));this.mesh.setMatrixAt(this.n++,m4);from.copy(to)
  }
 }
 step(dt){
  if(!this.jobs.length){this.mesh.visible=false;return}
  for(const j of this.jobs)j.t-=dt;this.jobs=this.jobs.filter(j=>j.t>0);if((this.wait-=dt)>0)return;this.wait=.05
  this.n=0;for(const j of this.jobs)for(const [a,b] of j.pairs())this.bolt(a,b)
  this.mesh.count=this.n;this.mesh.visible=this.n>0;this.mesh.instanceMatrix.needsUpdate=true
 }
}
export class Splash{ // one small batch of droplets and a few spreading rings, shared by the whole building
 constructor(scene){
  this.N=96;this.mesh=new T.InstancedMesh(new T.SphereGeometry(.5,7,5),new T.MeshStandardMaterial({color:0x6fc3ee,emissive:GRIM?0x123c56:0x0d3850,roughness:.08,transparent:true,opacity:.88}),this.N);this.mesh.frustumCulled=false;this.mesh.count=this.N;scene.add(this.mesh)
  this.d=Array.from({length:this.N},(_,i)=>{this.mesh.setMatrixAt(i,ZERO);return {on:false,p:new T.Vector3,v:new T.Vector3,s:0}});this.i=0
  const c=canvas(96,96);c.lineWidth=5;for(const [r,a] of [[42,.95],[30,.45]]){c.strokeStyle=`rgba(205,236,250,${a})`;c.beginPath();c.arc(48,48,r,0,7);c.stroke()}const t=texture(c),g=new T.PlaneGeometry(1,1).rotateX(-PI/2)
  this.rings=Array.from({length:12},()=>{const m=new T.Mesh(g,new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6}));m.visible=false;m.renderOrder=3;scene.add(m);return {m,t:9,k:1}});this.r=0
 }
 ring(x,y,z,k=.2){const r=this.rings[this.r++%this.rings.length];r.t=0;r.k=k;r.m.position.set(x,y,z);r.m.visible=true}
 burst(at,n,power,dir,size=.012){for(let i=0;i<n;i++){const d=this.d[this.i++%this.N],a=Math.random()*2*PI,o=(.35+Math.random()*.65)*power;d.on=true;d.s=size*(.45+Math.random()*1.1);d.floor=.004;d.p.copy(at).add(va.set(Math.cos(a)*.03,0,Math.sin(a)*.03));d.v.set(Math.cos(a)*o*.55+(dir?.x||0)*Math.random(),o*(1+Math.random()*.6)+(dir?.y||0)*Math.random(),Math.sin(a)*o*.55+(dir?.z||0)*Math.random())}}
 step(dt){
  let any=false;for(let i=0;i<this.N;i++){const d=this.d[i];if(!d.on)continue;any=true;d.v.y-=9.8*dt;d.p.addScaledVector(d.v,dt);if(d.p.y<d.floor){d.on=false;this.mesh.setMatrixAt(i,ZERO);if(Math.random()<.35)this.ring(d.p.x,.012,d.p.z,.05+d.s*7);continue}
   const v=d.v.length();m4.compose(d.p,qq.setFromUnitVectors(Z,va.copy(d.v).multiplyScalar(1/(v||1))),vb.set(d.s,d.s,d.s*(1+Math.min(2,v*.45))));this.mesh.setMatrixAt(i,m4)}
  if(any||this.was)this.mesh.instanceMatrix.needsUpdate=true;this.was=any
  for(const r of this.rings)if(r.m.visible){r.t+=dt*1.9;if(r.t>1){r.m.visible=false;continue}r.m.scale.setScalar(r.k*(.25+r.t*.95));r.m.material.opacity=(1-r.t)*.8}
 }
}
