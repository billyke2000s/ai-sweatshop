// Punches as hand positions, worked out from a guard, a straight, a hook and an uppercut.
// Every row is one frame at 30 a second: left then right hand, each as wrist, fingers, across the knuckles, elbow.
const GUARD=[-.15,-.2,-.17, .42,.86,-.1, -.2,.32,.93, -.5,-.86,-.1],STRAIGHT=[-.07,-.19,-.6, .08,.02,-1, .96,.22,.1, -.72,-.68,-.05],HOOK=[.0,-.17,-.5, .9,.05,-.42, .4,.2,.88, -.95,-.2,-.2],DIP=[-.2,-.42,-.12, .2,.5,-.84, -.5,.75,.4, -.4,-.9,.1],UPPER=[-.05,.17,-.6, -.1,.98,-.1, .95,.2,.15, -.5,-.6,-.6]
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)},mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u),flip=a=>a.map((v,i)=>i%3?v:-v)
const near=(f,at,out,back)=>f<at?ease(1-(at-f)/out):ease(1-(f-at)/back) // 1 when it lands, gone again either side
function rows(n,hits,out,back,extra){
 return Array.from({length:n},(_,f)=>['L','R'].flatMap(side=>{
  let a=[...GUARD];const other=Math.max(0,...hits.filter(h=>h[1]!==side).map(h=>near(f,h[0],out,back)));a[2]+=.05*other;a[1]+=.02*other
  for(const [at,s,hook] of hits)if(s===side)a=mix(a,hook?HOOK:STRAIGHT,near(f,at,out,back))
  if(extra)a=extra(a,side,f);return side==='L'?a:flip(a)}))
}
const Q=[[15,'L'],[21,'R'],[28,'L',true],[35,'R',true]],F=[[26,'R'],[31,'L'],[36,'R'],[41,'L'],[46,'R'],[51,'L'],[56,'R'],[61,'L'],[66,'R'],[71,'L']],bare=h=>h.map(([a,b])=>[a,b])
export const QUAD={rows:rows(66,Q,5.5,8),hits:bare(Q)}
export const RAPID={rows:rows(137,F,4.5,5.5,(a,side,f)=>side==='L'?a:mix(mix(a,DIP,f<82?ease((f-72)/9):ease(1-(f-82)/6)),UPPER,f<89.5?ease((f-83)/6.5):ease(1-(f-93)/12))),hits:bare(F),from:22,loop:[41,61],peaks:[31,41,51,61,71],windup:71,upper:89.5,end:103}
