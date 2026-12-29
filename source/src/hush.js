// Who may talk, and when. Everybody shares one floor: staff, HR, meetings and your own voice. A line never starts until the one before it has ended.
// Everybody you do something to waits their turn and then says their piece. Real news ("On it", a finished job, a meeting, HR) goes ahead of them.
// Only remarks nobody asked for (QUIET) are dropped if anybody is talking or it is too soon.
// It runs on real time, like the sound does, and not on the office clock.
export const QUIET={tidy:60,mutter:60} // seconds of peace before each kind of throwaway line
const ASKED=20,GAP=.4,SLOW=25 // press the same person again within ASKED and they only show their bubble. SLOW: how long a voice may take to arrive
export const guess=t=>Math.min(18,Math.max(1.8,t.length*.062+.9))
export class Floor{
 constructor(play,stop,time=()=>performance.now()/1000){Object.assign(this,{play,stop,time,line:null,queue:[],free:0,last:-99,told:new Map})}
 get busy(){return this.shut||!!this.line||this.queue.length>0||this.time()<this.free}
 has(id){return this.line?.id===id||this.queue.some(q=>q.id===id)}
 // q: id, text, wait (how many seconds it may wait for its turn, 0 is now or never), chat (a remark, so news goes first), still() (is it still true?), began(seconds).
 // Gives back about how many seconds until it has been said, or 0 if it will not be
 ask(q){
  const t=this.time();if(this.line?.id===q.id&&this.line.text===q.text||this.queue.some(o=>o.id===q.id&&o.text===q.text))return this.left()
  if(!this.busy){this.start(q);return this.left()}
  if(!(q.wait>0))return 0
  q.till=t+q.wait;const i=q.chat?-1:this.queue.findIndex(o=>o.chat);this.queue.splice(i<0?this.queue.length:i,0,q);return this.left()
 }
 left(){const L=this.line;return (L?Math.max(.3,L.end-this.time()):0)+this.queue.reduce((s,q)=>s+GAP+guess(q.text),0)}
 start(q){
  const L=this.line=q,t=this.time(),lasts=d=>{if(this.line===L){L.end=this.time()+d;L.limit=L.end+(L.loud?1.5:0);q.began?.(d)}};L.loud=true
  L.end=t+guess(q.text);L.limit=t+SLOW
  const d=this.play(q,{begin:lasts,end:()=>{L.done=true},mute:s=>{L.loud=false;lasts(s||guess(q.text))}})
  if(L.loud&&L.limit===t+SLOW){L.end=t+(d||guess(q.text));q.began?.(d||guess(q.text))} // the sound is on its way
 }
 step(){
  const t=this.time(),L=this.line;if(L&&(L.done||t>=L.limit)){if(!L.done&&L.loud)this.stop();this.line=null;this.free=t+GAP;this.last=t}
  this.queue=this.queue.filter(q=>t<q.till&&(!q.still||q.still()));if(!this.shut&&!this.line&&this.queue.length&&t>=this.free)this.start(this.queue.shift())
 }
 // Room for one more remark? One each, and bystanders (many) only while the queue is short
 room(id,many){return !this.has(id)&&(!many||this.queue.length<many)}
 shush(on){this.shut=on;if(on&&this.line){if(this.line.loud)this.stop();this.line=null}} // the microphone is on, so the room goes quiet and news waits
 forget(id){this.queue=this.queue.filter(q=>q.id!==id)}
 may(kind){const t=this.time();if(this.busy||t-this.last<QUIET[kind])return false;this.last=t;return true} // saying yes also books the turn
 fresh(id){const t=this.time();if(t-(this.told.get(id)??-99)<ASKED)return false;this.told.set(id,t);return true}
}
