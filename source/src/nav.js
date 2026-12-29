// Finding a way round things on foot. The floor is a grid of 20 cm squares.
const S=.2,R=.25,near=.17
export class Nav{
 constructor(solid,x0,x1,z0,z1){
  this.x0=x0;this.z0=z0;this.w=Math.ceil((x1-x0)/S);this.h=Math.ceil((z1-z0)/S);const n=this.w*this.h;this.fixed=new Uint8Array(n);this.dyn=new Uint8Array(n);this.g=new Float32Array(n);this.from=new Int32Array(n);this.seen=new Uint32Array(n);this.shut=new Uint32Array(n);this.run=0;this.marked=[]
  for(const s of solid)if(s[4]>.12){this.mark(this.fixed,s[0],s[1],s[2],s[3],R,2);this.mark(this.fixed,s[0],s[1],s[2],s[3],R+near,1)}
 }
 mark(a,x0,x1,z0,z1,r,v,log){const i0=Math.max(0,Math.ceil((x0-r-this.x0)/S-.5)),i1=Math.min(this.w-1,Math.floor((x1+r-this.x0)/S-.5)),j0=Math.max(0,Math.ceil((z0-r-this.z0)/S-.5)),j1=Math.min(this.h-1,Math.floor((z1+r-this.z0)/S-.5));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*this.w+i;if(a[k]<v){a[k]=v;log?.push(k)}}}
 things(list){ // whatever is lying about at the moment: [x0,x1,z0,z1]
  for(const k of this.marked)this.dyn[k]=0;this.marked.length=0;for(const [a,b,c,d] of list){this.mark(this.dyn,a,b,c,d,R-.03,2,this.marked);this.mark(this.dyn,a,b,c,d,R+near-.05,1,this.marked)}
 }
 cell(x,z){const i=Math.floor((x-this.x0)/S),j=Math.floor((z-this.z0)/S);return i<0||j<0||i>=this.w||j>=this.h?-1:j*this.w+i}
 at(k){return {x:this.x0+(k%this.w+.5)*S,z:this.z0+((k/this.w|0)+.5)*S}}
 cost(k){return Math.max(this.fixed[k],this.dyn[k])}
 open(x,z){const k=this.cell(x,z);return k>=0&&this.cost(k)<2}
 clear(a,b){const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/(S*.5));for(let i=1;i<=n;i++)if(!this.open(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;return true}
 // the way there, or to the closest spot that can be reached. {path, reached}
 find(a,b){
  const s=this.cell(a.x,a.z),e=this.cell(b.x,b.z);if(s<0)return {path:[],reached:false};const w=this.w,run=++this.run,ex=e<0?0:e%w,ej=e<0?0:e/w|0,ax=s%w,aj=s/w|0,H=k=>{const i=Math.abs(k%w-ex),j=Math.abs((k/w|0)-ej);return Math.max(i,j)+.414*Math.min(i,j)}
  const hk=[],hf=[],push=(k,f)=>{let i=hk.length;while(i>0){const p=(i-1)>>1;if(hf[p]<=f)break;hk[i]=hk[p];hf[i]=hf[p];i=p}hk[i]=k;hf[i]=f},pop=()=>{const top=hk[0],k=hk.pop(),f=hf.pop(),n=hk.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&hf[c+1]<hf[c])c++;if(hf[c]>=f)break;hk[i]=hk[c];hf[i]=hf[c];i=c}hk[i]=k;hf[i]=f}return top}
  this.g[s]=0;this.seen[s]=run;this.from[s]=-1;push(s,H(s));let best=s,bh=H(s)
  while(hk.length){const k=pop();if(this.shut[k]===run)continue;this.shut[k]=run;const h=H(k);if(h<bh&&this.cost(k)<2){bh=h;best=k}if(k===e)break;const i=k%w,j=k/w|0
   for(let dj=-1;dj<2;dj++)for(let di=-1;di<2;di++){if(!di&&!dj)continue;const x=i+di,y=j+dj;if(x<0||y<0||x>=w||y>=this.h)continue;const q=y*w+x;if(this.shut[q]===run)continue;let c=this.cost(q);if(c===2){if(Math.hypot(x-ax,y-aj)*S>.75)continue;c=12} // standing in a mess: step out of it
    if(di&&dj&&c<2&&(this.cost(j*w+x)===2||this.cost(y*w+i)===2))continue;const g=this.g[k]+(di&&dj?1.414:1)*(1+c*.7);if(this.seen[q]===run&&g>=this.g[q])continue;this.g[q]=g;this.seen[q]=run;this.from[q]=k;push(q,g+H(q))}}
  const pts=[];for(let k=best;k!==-1&&k!==s;k=this.from[k])pts.push(this.at(k));pts.reverse();const reached=best===e;if(reached&&pts.length)pts[pts.length-1]={x:b.x,z:b.z}
  const out=[];let p={x:a.x,z:a.z},i=0;while(i<pts.length){let j=pts.length-1;while(j>i&&!this.clear(p,pts[j]))j--;out.push(p=pts[j]);i=j+1} // pull the string tight
  return {path:out,reached,end:pts.at(-1)||{x:a.x,z:a.z}}
 }
}
