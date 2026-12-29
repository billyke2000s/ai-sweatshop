// Smoke and steam. Kenney's free smoke pictures, lit and thinned out here, all drawn in one go.
import * as T from 'three'
import {unpack} from './outside.js'
const V=T.Vector3,N=240,v=new V;let map=null
export async function loadSmoke(){map=(await unpack('smoke')).tex.smoke_n;map.wrapS=map.wrapT=T.ClampToEdgeWrapping}
export class Smoke{
 constructor(scene){this.list=[];this.wind=new V(.35,0,.22);this.t=0
  const g=this.g=new T.InstancedBufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);this.a=new T.InstancedBufferAttribute(new Float32Array(N*4),4);this.b=new T.InstancedBufferAttribute(new Float32Array(N*4),4);this.c=new T.InstancedBufferAttribute(new Float32Array(N*4),4);for(const [k,q] of [['at',this.a],['how',this.b],['tint',this.c]]){q.setUsage(T.DynamicDrawUsage);g.setAttribute(k,q)}g.instanceCount=0
  this.mesh=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:map},sun:{value:new V(.45,.8,.4).normalize()},sky:{value:1}},
   vertexShader:`attribute vec4 at,how,tint;varying vec2 uvw;varying vec4 col;varying float thin,near,low;varying vec2 turn;uniform vec3 sun;varying vec3 light;
    void main(){float c=cos(how.x),s=sin(how.x);vec4 p=viewMatrix*vec4(at.xyz,1.);vec2 q=vec2(position.x*c-position.y*s,position.x*s+position.y*c)*at.w;p.xy+=q;gl_Position=projectionMatrix*p;
     uvw=(position.xy*.5+.5+vec2(mod(how.y,4.),floor(how.y/4.)))/4.;col=tint;thin=how.z;near=smoothstep(.2,1.5,-p.z);turn=vec2(c,s);light=(viewMatrix*vec4(sun,0.)).xyz;low=(at.y+q.y+.1)/.35;}`,
   fragmentShader:`uniform sampler2D map;uniform float sky;varying vec2 uvw;varying vec4 col;varying float thin,near,low;varying vec2 turn;varying vec3 light;
    void main(){vec3 t=texture2D(map,uvw).rgb;float d=smoothstep(thin*.6,thin*.6+.85,t.r);float a=d*col.a*near*clamp(low,0.,1.);if(a<.004)discard;vec2 n=t.gb*2.-1.;n=vec2(n.x*turn.x-n.y*turn.y,n.x*turn.y+n.y*turn.x);vec3 w=normalize(vec3(n,.75));
     float l=dot(w,normalize(light))*.5+.5;gl_FragColor=vec4(col.rgb*sky*(.42+.78*l*l+.12*(1.-d)),a);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`}));this.mesh.frustumCulled=false;this.mesh.renderOrder=4;this.mesh.visible=false;this.mesh.userData.live=true
  this.mesh.isLine2=true // the shading pass skips lines. Without this it treats every puff as a solid square and draws a dark patch behind it
  scene.add(this.mesh)
 }
 // dark: 0 steam, 1 black. thick: how much of it you can see
 puff(p,vel,size,dark=0,thick=.5,life=2.6){if(this.list.length>=N)this.list.shift();const k=.92+Math.random()*.16,s=T.MathUtils.lerp(.86,.045,Math.pow(dark,.55))*k;this.list.push({p:p.clone(),v:vel.clone(),s:size,r:Math.random()*6.3,w:(Math.random()-.5)*.7,n:Math.random()*16|0,t:0,life:life*(.8+Math.random()*.4),k:thick,c:[s,s,s*(1.02-.02*dark)],q:Math.random()*9})}
 step(dt,cam){this.t+=dt;const L=this.list;if(!L.length){this.mesh.visible=false;return}
  for(const s of L){s.t+=dt;const f=Math.exp(-1.5*dt),t=this.t*.9+s.q;s.v.x=s.v.x*f+(this.wind.x+Math.sin(t*1.7+s.p.y*2.1)*.24)*(1-f);s.v.z=s.v.z*f+(this.wind.z+Math.cos(t*1.3+s.p.y*1.7)*.24)*(1-f);s.v.y=s.v.y*Math.exp(-.45*dt)+.12*dt;s.p.addScaledVector(s.v,dt);s.r+=s.w*dt*Math.exp(-s.t*.5);s.d=s.p.distanceToSquared(cam)}
  this.list=L.filter(s=>s.t<s.life).sort((a,b)=>b.d-a.d);let i=0;for(const s of this.list){const u=s.t/s.life;this.a.setXYZW(i,s.p.x,s.p.y,s.p.z,s.s*(.5+3.4*Math.pow(u,.7)));this.b.setXYZW(i,s.r,s.n,u*.85,0);this.c.setXYZW(i,...s.c,s.k*Math.min(1,s.t*5)*Math.pow(1-u,.9));i++}
  this.g.instanceCount=i;this.a.needsUpdate=this.b.needsUpdate=this.c.needsUpdate=true;this.mesh.visible=i>0}
 clear(){for(const s of this.list)s.life=Math.min(s.life,s.t+.6)}
}
