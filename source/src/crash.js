// Bending cars. Each car that is hit gets a frame of points joined by beams (the "node and beam" idea BeamNG and Rigs of Rods describe in public).
// A beam pushed past its limit stays bent. The car's real model is hung on that frame. All of this code was written here: none of it is theirs.
import * as T from 'three'
const V=T.Vector3,clamp=T.MathUtils.clamp,NX=5,NY=4,NZ=10,N=NX*NY*NZ,id=(i,j,k)=>i+NX*(j+NY*k),STEPS=10
const v=new V,m1=new V,m=new T.Matrix4,qt=new T.Quaternion,ONE=new V(1,1,1),UP=new V(0,1,0)
export const crushOf=k=>clamp((k-1.8)*.088,0,.95) // how far the metal gives, in metres, for a knock of k metres a second
export const CRUSH=.13 // seconds it takes
const ridge=(x,y,z)=>{const a=Math.sin(x*1.9+y*3.1+z*5.3)+Math.sin(y*4.7-x*2.7+z*2.2);return Math.abs(a)-.8}
// cut long triangles up, so big flat panels have something to fold. Edges are judged by length alone, so neighbours always agree and no gaps open
function finer(g,most=.17,cap=15000){
 const src=['position','uv','normal','color'].map(n=>[n,g.attributes[n].itemSize,Array.from(g.attributes[n].array)]),P=src[0][2];let ix=Array.from(g.index.array)
 for(let pass=0;pass<4&&ix.length/3<cap;pass++){
  const mid=new Map,out=[];const half=(a,b)=>{const k=a<b?a*1e6+b:b*1e6+a;let n=mid.get(k);if(n===undefined){n=P.length/3;for(const [,s,A] of src)for(let i=0;i<s;i++)A.push((A[a*s+i]+A[b*s+i])/2);mid.set(k,n)}return n}
  const long=(a,b)=>Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2])>most;let cut=0
  for(let i=0;i<ix.length;i+=3){let a=ix[i],b=ix[i+1],c=ix[i+2],x=long(a,b),y=long(b,c),z=long(c,a),n=x+y+z;if(!n){out.push(a,b,c);continue}cut++
   if(n===3){const d=half(a,b),e=half(b,c),f=half(c,a);out.push(a,d,f,d,b,e,f,e,c,d,e,f);continue}
   while(n===1?!x:z){[a,b,c]=[b,c,a];[x,y,z]=[y,z,x]} // turn it until the long edges come first
   const d=half(a,b);if(n===1)out.push(a,d,c,d,b,c);else{const e=half(b,c);out.push(d,b,e,a,d,e,a,e,c)}}
  ix=out;if(!cut)break}
 const o=new T.BufferGeometry;for(const [n,s,A] of src)o.setAttribute(n,new T.BufferAttribute(new Float32Array(A),s));o.setIndex(new T.BufferAttribute(new Uint32Array(ix),1));return o
}
class Skin{ // one of the car's meshes, hung on the frame
 constructor(mesh,w){
  this.mesh=mesh;this.old=mesh.geometry;const g=this.g=finer(mesh.geometry),P=g.attributes.position,n=P.count;P.setUsage(T.DynamicDrawUsage);g.attributes.normal.setUsage(T.DynamicDrawUsage)
  this.p0=P.array.slice();this.n0=g.attributes.normal.array.slice();this.c0=g.attributes.color.array.slice();this.weld=new Int32Array(n);const seen=new Map
  for(let i=0;i<n;i++){const k=Math.round(this.p0[i*3]*1000)+','+Math.round(this.p0[i*3+1]*1000)+','+Math.round(this.p0[i*3+2]*1000);let q=seen.get(k);if(q===undefined)seen.set(k,q=seen.size);this.weld[i]=q}
  this.W=seen.size;this.at=new Int16Array(n*8);this.by=new Float32Array(n*8)
  for(let i=0;i<n;i++)w.where(this.p0[i*3],this.p0[i*3+1],this.p0[i*3+2],this.at,this.by,i*8)
  this.s0=this.smooth(this.p0);this.nw=new Float32Array(this.W*3);this.strain=new Float32Array(n)
  // separate parts, by what is joined to what
  const par=Array.from({length:this.W},(_,i)=>i),f=a=>{while(par[a]!==a)a=par[a]=par[par[a]];return a},ix=g.index.array;for(let i=0;i<ix.length;i+=3){const a=f(this.weld[ix[i]]);par[f(this.weld[ix[i+1]])]=a;par[f(this.weld[ix[i+2]])]=f(a)}
  const by=new Map;for(let i=0;i<ix.length;i+=3){const r=f(this.weld[ix[i]]);let q=by.get(r);if(!q)by.set(r,q={tris:[],box:new T.Box3});q.tris.push(i);for(let k=0;k<3;k++)q.box.expandByPoint(v.fromArray(this.p0,ix[i+k]*3))}this.parts=[...by.values()]
  for(const q of this.parts){q.mid=q.box.getCenter(new V);q.size=q.box.getSize(new V)}
 }
 smooth(p){const n=new Float32Array(this.W*3),ix=this.g.index.array,w=this.weld;for(let i=0;i<ix.length;i+=3){const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3,x1=p[b]-p[a],y1=p[b+1]-p[a+1],z1=p[b+2]-p[a+2],x2=p[c]-p[a],y2=p[c+1]-p[a+1],z2=p[c+2]-p[a+2],x=y1*z2-z1*y2,y=z1*x2-x1*z2,z=x1*y2-y1*x2;for(let k=0;k<3;k++){const q=w[ix[i+k]]*3;n[q]+=x;n[q+1]+=y;n[q+2]+=z}}
  for(let i=0;i<n.length;i+=3){const l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l}return n}
 bend(w,glass){
  const P=this.g.attributes.position.array,M=this.g.attributes.normal.array,C=this.g.attributes.color.array,n=P.length/3,{D,S}=w,s0=this.s0,q=w.seed
  for(let i=0;i<n;i++){let x=0,y=0,z=0,s=0;for(let k=i*8;k<i*8+8;k++){const b=this.by[k];if(!b)continue;const a=this.at[k];x+=D[a*3]*b;y+=D[a*3+1]*b;z+=D[a*3+2]*b;s+=S[a]*b}
   const X=this.p0[i*3],Y=this.p0[i*3+1],Z=this.p0[i*3+2];this.strain[i]=s;if(!glass&&s>.012){const u=this.weld[i]*3,h=Math.min(.065,(s-.012)*.34)*(ridge(X*2.3+q,Y*2.6,Z*2.4)*.75+ridge(X*5.7,Y*6.1+q,Z*5.9)*.4);x+=s0[u]*h;y+=s0[u+1]*h;z+=s0[u+2]*h;const d=1-Math.min(.62,s*1.5)*(ridge(X*9+q,Y*11,Z*8)>-.1?1:.3);C[i*3]=this.c0[i*3]*d;C[i*3+1]=this.c0[i*3+1]*d;C[i*3+2]=this.c0[i*3+2]*d}
   P[i*3]=X+x;P[i*3+1]=Math.max(.04,Y+y);P[i*3+2]=Z+z}
  const now=this.smooth(P);for(let i=0;i<n;i++){const u=this.weld[i]*3,x=this.n0[i*3]+now[u]-s0[u],y=this.n0[i*3+1]+now[u+1]-s0[u+1],z=this.n0[i*3+2]+now[u+2]-s0[u+2],l=Math.hypot(x,y,z)||1;M[i*3]=x/l;M[i*3+1]=y/l;M[i*3+2]=z/l}
  for(const k of ['position','normal','color'])this.g.attributes[k].needsUpdate=true
 }
 hurt(part){const ix=this.g.index.array;let s=0;for(const t of part.tris)s=Math.max(s,this.strain[ix[t]]);return s}
 drop(part,keep){ // take a part off. With keep, hand back a copy of it to throw about
  const ix=this.g.index.array;part.gone=true;let g=null;if(keep){const src=this.g.toNonIndexed?new T.BufferGeometry:null,A=this.g.attributes;for(const k in A){const s=A[k].itemSize,a=new Float32Array(part.tris.length*3*s);let o=0;for(const t of part.tris)for(let j=0;j<3;j++)for(let e=0;e<s;e++)a[o++]=A[k].array[ix[t+j]*s+e];src.setAttribute(k,new T.BufferAttribute(a,s))}src.computeBoundingBox();const c=src.boundingBox.getCenter(new V);src.translate(-c.x,-c.y,-c.z);g={g:src,at:c}}
  for(const t of part.tris)ix[t+1]=ix[t+2]=ix[t];this.g.index.needsUpdate=true;return g
 }
}
export class Wreck{
 constructor(c){
  this.c=c;this.seed=(c.home[0]*3.7+c.home[1]*1.3)%6;const hx=this.hx=c.W+.09,hz=this.hz=c.L+.07,y0=this.y0=.14,y1=this.y1=c.hi;this.R=new Float32Array(N*3);this.X=new Float32Array(N*3);this.O=new Float32Array(N*3);this.U=new Float32Array(N*3);this.D=new Float32Array(N*3);this.S=new Float32Array(N);this.fix=new Uint8Array(N);this.cnt=new Uint8Array(N)
  for(let k=0;k<NZ;k++)for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){const a=id(i,j,k);this.R[a*3]=-hx+2*hx*i/(NX-1);this.R[a*3+1]=y0+(y1-y0)*j/(NY-1);this.R[a*3+2]=-hz+2*hz*k/(NZ-1);if(k>3&&k<6&&j<2&&i===2)this.fix[a]=1}
  this.X.set(this.R);const B=[],E=[];const add=(i,j,k,a,b,c,s)=>{const x=i+a,y=j+b,z=k+c;if(x<0||y<0||z<0||x>=NX||y>=NY||z>=NZ)return;const p=id(i,j,k),q=id(x,y,z);B.push(p,q);const l=Math.hypot(this.R[p*3]-this.R[q*3],this.R[p*3+1]-this.R[q*3+1],this.R[p*3+2]-this.R[q*3+2]),end=Math.abs((k+z)/2-(NZ-1)/2)/((NZ-1)/2),cab=clamp((end-.3)/.3,0,1);E.push(l,l,s,.085-.06*cab) // the cabin is stronger than either end
   if(s===1){this.cnt[p]++;this.cnt[q]++}}
  for(let k=0;k<NZ;k++)for(let j=0;j<NY;j++)for(let i=0;i<NX;i++){for(const [a,b,c] of [[1,0,0],[0,1,0],[0,0,1]])add(i,j,k,a,b,c,1);for(const [a,b,c] of [[1,1,0],[1,-1,0],[1,0,1],[1,0,-1],[0,1,1],[0,1,-1]])add(i,j,k,a,b,c,.55);for(const [a,b,c] of [[1,1,1],[1,1,-1],[1,-1,1],[-1,1,1]])add(i,j,k,a,b,c,.35);for(const [a,b,c] of [[2,0,0],[0,0,2]])add(i,j,k,a,b,c,.25)}
  this.B=new Int16Array(B);this.E=new Float32Array(E);this.t=9;this.harm=0;this.hurt=0;this.nose=0;this.toe=0
  this.skins=c.body.children.filter(q=>q.isMesh).map(q=>new Skin(q,this));this.glass=this.skins.find(s=>s.mesh.material===c.pane);this.lamps=this.skins.filter(s=>c.lights.includes(s.mesh));this.shell=this.skins.find(s=>s!==this.glass&&!this.lamps.includes(s))
  this.loose=this.shell.parts.filter(p=>{const s=Math.max(p.size.x,p.size.y,p.size.z);return s<.42&&p.tris.length<400&&(Math.abs(p.mid.x)>c.W*.78&&p.mid.y>c.hi*.55&&p.tris.length>30||Math.abs(p.mid.z)>c.L*.86)})
  this.on=false
 }
 wear(){if(this.on)return;this.on=true;for(const s of this.skins)s.mesh.geometry=s.g;for(const s of this.skins)s.mesh.frustumCulled=false}
 where(x,y,z,at,by,o){const u=clamp((x+this.hx)/(2*this.hx),0,.9999)*(NX-1),w=clamp((y-this.y0)/(this.y1-this.y0),0,.9999)*(NY-1),q=clamp((z+this.hz)/(2*this.hz),0,.9999)*(NZ-1),i=u|0,j=w|0,k=q|0,a=u-i,b=w-j,c=q-k;let n=o;for(let f=0;f<2;f++)for(let e=0;e<2;e++)for(let d=0;d<2;d++){at[n]=id(i+d,j+e,k+f);by[n++]=(d?a:1-a)*(e?b:1-b)*(f?c:1-c)}}
 shift(x,y,z,out=new V){const a=this._a??=new Int16Array(8),b=this._b??=new Float32Array(8);this.where(x,y,z,a,b,0);out.set(0,0,0);for(let i=0;i<8;i++){out.x+=this.D[a[i]*3]*b[i];out.y+=this.D[a[i]*3+1]*b[i];out.z+=this.D[a[i]*3+2]*b[i]}return out}
 // d: which way the car was going, in its own space. boxes: what is there, as {half, m} with m taking the car's space to the box's
 hit(d,k,depth,boxes){
  this.wear();this.t=0;this.k=k;this.depth=depth;this.d=d.clone();this.boxes=boxes.map(b=>({A:b.m.elements.slice(),h:b.half,e:d.clone().transformDirection(b.m)}));this.fresh=true
  // Sample the existing dent against the obstacle. Only loaded corners buckle.
  let moment=0,load=0
  const reach=Math.min(.36,depth+.12),point=new V
  for(let i=0;i<N*3;i+=3){
   if(this.fix[i/3])continue
   let pressure=0
   for(const box of boxes){
    point.fromArray(this.X,i).addScaledVector(d,reach).applyMatrix4(box.m)
    const h=box.half
    if(Math.abs(point.y)>h.y+.08)continue
    const gap=Math.max(Math.abs(point.x)-h.x,Math.abs(point.z)-h.z)
    pressure=Math.max(pressure,clamp((.22-gap)/.32,0,1))
   }
   load+=pressure
   moment+=pressure*(this.X[i]*d.z-this.X[i+2]*d.x)
   // Compressed upper panels lift while the lower rails stay planted.
   if(this.R[i+1]>this.y0+.25*(this.y1-this.y0))
    this.U[i+1]+=Math.min(4,k*.3)*pressure
  }
  this.arm=load?moment/load:0
 }
 step(dt){ // true while it is still moving
  if(this.t>.55)return false;if(dt<=0)return true;const steps=Math.max(1,Math.round(dt*60*STEPS)),h=dt/steps,{X,O,U,B,E,R,fix}=this,nb=B.length/2
  for(let n=0;n<steps;n++){this.t+=h;const u=clamp(this.t/CRUSH,0,1),adv=this.depth*(1-(1-u)*(1-u)),d=this.d
   for(let i=0;i<N*3;i++){O[i]=X[i];X[i]+=U[i]*h}
   if(this.t<CRUSH*1.6)for(const {A,h:H,e} of this.boxes){const lx=H.x+(Math.abs(e.x)<.5?.16:0),lz=H.z+(Math.abs(e.z)<.5?.16:0),ly=H.y;for(let a=0;a<N;a++){if(fix[a])continue;const i=a*3,px=X[i]+d.x*adv,py=X[i+1],pz=X[i+2]+d.z*adv,x=A[0]*px+A[4]*py+A[8]*pz+A[12];if(x>lx||x<-lx)continue;const z=A[2]*px+A[6]*py+A[10]*pz+A[14];if(z>lz||z<-lz)continue;const y=A[1]*px+A[5]*py+A[9]*pz+A[13];if(y>ly||y<-ly)continue
     const s=Math.min(Math.abs(e.x)>.01?(e.x>0?x+lx:x-lx)/e.x:9,Math.abs(e.z)>.01?(e.z>0?z+lz:z-lz)/e.z:9);if(s<adv+.12){X[i]-=d.x*s;X[i+2]-=d.z*s}}}
   for(let b=0;b<nb;b++){const p=B[b*2],q=B[b*2+1],i=p*3,j=q*3,o=b*4,x=X[j]-X[i],y=X[j+1]-X[i+1],z=X[j+2]-X[i+2],l=Math.sqrt(x*x+y*y+z*z)||1e-6;let r=E[o+1];const st=(l-r)/r,lim=E[o+3];if(st>lim||st<-lim){// Crushed braces lose stiffness and retain more of the fold on later hits.
     const buckle=clamp(1-r/E[o],0,.65);r+=(l-r*(1+(st>0?lim:-lim)))*(.4+buckle*.6);E[o+1]=r=clamp(r,E[o]*.3,E[o]*1.35)}
    const wp=fix[p]?0:1,wq=fix[q]?0:1,w=wp+wq;if(!w)continue;const c=(l-r)/l*E[o+2]*.8*Math.min(1,r/E[o]+.18)/w;if(wp){X[i]+=x*c;X[i+1]+=y*c;X[i+2]+=z*c}if(wq){X[j]-=x*c;X[j+1]-=y*c;X[j+2]-=z*c}}
   const f=this.t<CRUSH?.97:.86;for(let i=0;i<N*3;i++)U[i]=fix[i/3|0]?0:clamp((X[i]-O[i])/h*f,-16,16)}
  if(this.t>.55)U.fill(0);this.show();return true
 }
 show(){const {S,D,X,R,B,E,c}=this;S.fill(0);for(let b=0;b<B.length/2;b++){if(E[b*4+2]!==1)continue;const s=Math.abs(E[b*4+1]/E[b*4]-1);S[B[b*2]]+=s/this.cnt[B[b*2]];S[B[b*2+1]]+=s/this.cnt[B[b*2+1]]}for(let i=0;i<N*3;i++)D[i]=X[i]-R[i]
  for(const s of this.skins)s.bend(this,s===this.glass);let sum=0,nose=0;for(let a=0;a<N;a++){sum+=S[a];if(this.R[a*3+2]*c.front>this.hz*.55)nose=Math.max(nose,S[a])}this.hurt=sum/N;this.nose=nose
  // wheels go with the corner they are bolted to
  this.toe=0;for(const w of c.wheel||[]){w.at??=w.hub.position.clone();const q=this.shift(w.at.x,w.at.y,w.at.z,v);{const e=Math.sign(w.at.z),in_=this.shift(w.at.x,w.at.y,c.L*.97*e,m1),push=Math.max(0,-in_.z*e),room=c.L-Math.abs(w.at.z)-(c.wheelR||.3);w.hub.position.set(w.at.x+q.x*.75,w.at.y+Math.max(0,q.y*.25),w.at.z+(Math.abs(q.z)>push-room?q.z:-e*Math.max(0,push-room)*1.05))};w.bend=clamp(q.x*1.4-q.z*Math.sign(w.at.x)*.9,-.4,.4);w.lean=clamp(-q.x*1.5+Math.sign(w.at.x)*Math.hypot(q.x,q.z)*.7,-.32,.32);w.hub.rotation.z=w.lean;if(w.steers)this.toe+=w.bend/2}
 }
 // what breaks. Gives back what flew off, for Bits to throw
 breaks(){
  const out={glass:[],parts:[],lamps:0};if(this.t<.045)return out;const s=this.glass;if(s)for(const p of s.parts){if(p.gone)continue;const n=s.hurt(p);if(n>.032||this.k>7.5&&n>.013){const ix=s.g.index.array,P=s.g.attributes.position.array;for(let i=0;i<Math.min(70,p.tris.length*3);i++){const t=p.tris[Math.random()*p.tris.length|0];let a=Math.random(),b=Math.random();if(a+b>1){a=1-a;b=1-b}const o=ix[t]*3,q=ix[t+1]*3,r=ix[t+2]*3;out.glass.push(new V(P[o]+(P[q]-P[o])*a+(P[r]-P[o])*b,P[o+1]+(P[q+1]-P[o+1])*a+(P[r+1]-P[o+1])*b,P[o+2]+(P[q+2]-P[o+2])*a+(P[r+2]-P[o+2])*b))}s.drop(p)}}
  for(const l of this.lamps)for(const p of l.parts)if(!p.gone&&!p.dark&&l.hurt(p)>.04){p.dark=true;out.lamps++;const C=l.c0,ix=l.g.index.array,A=l.g.attributes.color.array;for(const t of p.tris)for(let k=0;k<3;k++)for(let e=0;e<3;e++)A[ix[t+k]*3+e]=C[ix[t+k]*3+e]*=.55;l.g.attributes.color.needsUpdate=true;for(let i=0;i<14;i++)out.glass.push(p.mid.clone().add(this.shift(p.mid.x,p.mid.y,p.mid.z)).add(v.set((Math.random()-.5)*p.size.x,(Math.random()-.5)*p.size.y,(Math.random()-.5)*p.size.z)))}
  for(const p of this.loose)if(!p.gone&&(this.shell.hurt(p)>.05||this.shift(p.mid.x,p.mid.y,p.mid.z,v).length()>.14))out.parts.push(this.shell.drop(p,true))
  return out
 }
 // its outline now, in three strips, so it can roll right up to what it hit
 boxes3(){const {X,c}=this,o=[];for(const [cols,x0,x1] of [[[0,1],-1,-.34],[[2],-.34,.34],[[3,4],.34,1]]){let a=9,b=-9,l=9,r=-9;for(const i of cols)for(let j=0;j<2;j++){a=Math.min(a,X[id(i,j,0)*3+2]);b=Math.max(b,X[id(i,j,NZ-1)*3+2])}for(let k=2;k<NZ-2;k++)for(let j=0;j<2;j++){l=Math.min(l,X[id(0,j,k)*3]);r=Math.max(r,X[id(NX-1,j,k)*3])}o.push([x0<-.9?clamp(l+.09,-c.W,-.4):x0*c.W,x1>.9?clamp(r-.09,.4,c.W):x1*c.W,clamp(a+.07,-c.L,-.5),clamp(b-.07,.5,c.L)])}return o}
 mend(){if(!this.on)return;for(const s of this.skins){s.mesh.geometry=s.old;s.mesh.frustumCulled=true;s.g.dispose()}for(const w of this.c.wheel||[]){if(w.at)w.hub.position.copy(w.at);w.bend=w.lean=0;w.hub.rotation.z=0}this.c.wreck=null}
}
// glass and broken bits. One small set for the whole street
export class Bits{
 constructor(scene,floor){this.scene=scene;this.floor=floor;this.n=420;this.i=0;this.list=[];this.parts=[]
  const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,-.4,.5,0,-.3,.05,0,.5,-.5,.12,-.4,.5,.12,-.3,.05,.12,.5],3));g.setIndex([0,1,2,5,4,3,0,3,4,0,4,1,1,4,5,1,5,2,2,5,3,2,3,0]);g.computeVertexNormals()
  this.mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.12,metalness:.1,fog:false});const q=this.mesh=new T.InstancedMesh(g,this.mat,this.n);q.frustumCulled=false;q.userData.live=true;q.instanceMatrix.setUsage(T.DynamicDrawUsage);m.makeScale(0,0,0);for(let i=0;i<this.n;i++){q.setMatrixAt(i,m);q.setColorAt(i,new T.Color(1,1,1))}scene.add(q)
 }
 throw(p,vel,size,color,flat=1){const i=this.i++%this.n;this.list[i]={i,p:p.clone(),v:vel.clone(),r:new T.Euler(Math.random()*6,Math.random()*6,Math.random()*6),w:new V((Math.random()-.5)*24,(Math.random()-.5)*24,(Math.random()-.5)*24),s:size,f:flat,t:0};this.mesh.setColorAt(i,color);this.mesh.instanceColor.needsUpdate=true}
 part(g,mat,at,q,vel){const o=new T.Mesh(g,mat);o.castShadow=o.receiveShadow=true;o.userData.live=true;o.position.copy(at);o.quaternion.copy(q);this.scene.add(o);this.parts.push({o,v:vel,w:new V((Math.random()-.5)*14,(Math.random()-.5)*14,(Math.random()-.5)*14),t:0,h:Math.min(...g.boundingBox.getSize(new V).toArray())/2})}
 step(dt){let any=false
  for(const b of this.list){if(!b||b.done)continue;any=true;b.t+=dt;if(!b.rest){b.v.y-=9.8*dt;b.p.addScaledVector(b.v,dt);b.r.x+=b.w.x*dt;b.r.y+=b.w.y*dt;b.r.z+=b.w.z*dt;const f=this.floor(b.p.x,b.p.z)+.006;if(b.p.y<f){b.p.y=f;if(Math.abs(b.v.y)<.7){b.rest=true;b.r.x=b.r.z=0}else{b.v.y*=-.32;b.v.x*=.6;b.v.z*=.6;b.w.multiplyScalar(.5)}}}
   else if(b.t<28)continue;const k=b.t>28?Math.max(0,1-(b.t-28)):1;if(!k)b.done=true;m.compose(b.p,qt.setFromEuler(b.r),v.set(b.s*k,b.s*k*b.f,b.s*k));this.mesh.setMatrixAt(b.i,m);this.mesh.instanceMatrix.needsUpdate=true}
  this.mesh.visible=any
  for(const b of this.parts){b.t+=dt;if(!b.rest){b.v.y-=9.8*dt;b.o.position.addScaledVector(b.v,dt);b.o.rotation.x+=b.w.x*dt;b.o.rotation.y+=b.w.y*dt;b.o.rotation.z+=b.w.z*dt;const f=this.floor(b.o.position.x,b.o.position.z)+b.h;if(b.o.position.y<f){b.o.position.y=f;if(Math.abs(b.v.y)<.8)b.rest=true;else{b.v.y*=-.35;b.v.x*=.65;b.v.z*=.65;b.w.multiplyScalar(.45)}}}if(b.t>45)b.end=true}
  if(this.parts.some(b=>b.end))this.parts=this.parts.filter(b=>{if(b.end){this.scene.remove(b.o);b.o.geometry.dispose()}return !b.end})
 }
 warm(p){this.throw(p,new V,.001,new T.Color(1,1,1));this.list[(this.i-1)%this.n].t=27.5;this.mesh.visible=true} // drawn once while the screen is dark, or the first crash freezes the picture
 clear(){for(const b of this.list)if(b&&!b.done)b.t=29,b.rest=true;for(const b of this.parts)b.end=true;this.step(0);this.mesh.visible=false}
}
