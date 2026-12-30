import {api,LABEL,TINT,ago} from './data.js'
import {setVolume,sound,hush} from './audio.js'
import {TOURTALK} from './lines.js'
import {GRIM} from './kit.js'
import * as M from './main.js'
import {canHear,FAULTS,listen,mics,online} from './mic.js'
import {picturesOf,lineUp,nowOf,tally,took,jobName,covering,EMPTY,nobody} from './wall.js'
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e}
export const VERSION='8.28'
export const QUESTIONS={progress:['Progress','Where are we up to?'],blockers:['Blockers','What is holding you up?'],review:['Code review','What would you fix first?'],challenge:['Challenge','Why should we do it your way?'],praise:['Praise','Good work. What are you proud of?']}
export function makeUI({G,store,$,touch}){
 let page='',arg=null,busy=false;const P=$('panel');let into=P // the part of the panel things are added to
 const show=(name,a)=>{deaf();page=name;arg=a;M.unlock();P.hidden=false;P.className='';P.textContent='';into=P;const x=el('button','','✕');x.id='x';x.setAttribute('aria-label','Close');x.onclick=()=>ui.close();P.append(x);P.scrollTop=0}
 const add=(...n)=>{into.append(...n);return n[0]},btn=(t,fn,c='')=>{const b=el('button','btn '+c,t);b.type='button';b.onclick=fn;return b},btns=(...b)=>{const d=el('div','btns');d.append(...b);return add(d)}
 const field=(label,value='',opt={})=>{const l=el('label','',label),i=el(opt.area?'textarea':'input');i.value=value||'';if(opt.hint)i.placeholder=opt.hint;if(opt.max)i.maxLength=opt.max;l.append(i);add(l);return i}
 const tick=(label,on)=>{const l=el('label','tick'),i=el('input');i.type='checkbox';i.checked=!!on;l.append(i,el('span','',label));add(l);return i}
 const choice=(label,opts,v)=>{const l=el('label','',label),s=el('select');for(const [k,t] of opts){const o=el('option','',t);o.value=k;s.append(o)}s.value=v;l.append(s);add(l);return s}
 const modelLabel=(tool,value)=>G.models?.[tool]?.[value]||value||'Provider default'
 const aiDetails=(w,meeting=false)=>{
  if(!live()||!['claude','codex'].includes(w.tool))return
  const wrap=el('div','ai-models'+(meeting?' ai-meeting':''));wrap.dataset.aiWorker=w.id;add(wrap)
  if(meeting)wrap.append(el('b','ai-person',w.name))
  const controls=el('div','ai-model-controls');wrap.append(controls)
  for(const tool of w.tool==='claude'?['claude','codex']:['codex']){
   const list=Object.entries(G.models?.[tool]||{}),current=w.aiPrefs?.[tool]||'',global=G.setup?.[tool+'Model']||''
   if(current&&!list.some(([k])=>k===current))list.push([current,current+' (unlisted)'])
   const title=tool===w.tool?(tool==='claude'?'Claude':'AI model'):'ChatGPT fallback'
   const l=el('label','ai-model-field'),s=el('select');l.append(el('span','',title));s.dataset.aiProvider=tool;s.setAttribute('aria-label',title+' - '+w.name)
   for(const [key,label] of [['',global?'Office default: '+modelLabel(tool,global):'Office default'],...list]){const o=el('option','',label);o.value=key;s.append(o)}
   s.value=current;s.title='Model for '+w.name+'. Office default uses the global preference or provider default.';l.append(s);controls.append(l)
   s.onchange=async()=>{const previous=w.aiPrefs?.[tool]||'',value=s.value;s.disabled=true;try{const r=await api.act({op:'worker_model',id:w.id,tool,model:value});w.aiPrefs=r.aiPrefs;M.note('Model saved for '+w.name)}catch(e){s.value=previous;M.note(e.message)}finally{s.disabled=false}}
  }
  const status=w.aiRun||{}
  if(status.tool){const name=status.tool==='claude'?'Claude':'ChatGPT',actual=!!status.actual,tag=el('span','ai-model-status',(status.busy?'Running':'Last used')+': '+name+' / '+modelLabel(status.tool,status.actual||status.requested)+(actual?'':' (requested)'));tag.title=actual?'Provider-reported model':'Requested model only; provider has not reported the actual model. New selections affect the next job or reply.';wrap.append(tag)}
 }
 const state=w=>{const s=el('div','state');s.style.color=TINT[w.state];s.append(el('i'),el('span','',w.branch&&w.state==='ready'?'Awaiting merge':LABEL[w.state]||w.state));return s}
 const row=(a,b,c,fn,tint)=>{const r=el('button','row');r.type='button';r.append(el('b','',a),Object.assign(el('em','',c||''),{style:'color:'+(tint||'#aab6c8')}),el('span','',b||''));r.onclick=fn;return r}
 const err=el('p','err');const run=async(body,after)=>{if(busy)return;busy=true;err.textContent='';try{
  if(body.op==='hire'&&body.name.trim()){
   const key=n=>n.trim().replace(/\s+/g,' ').toLowerCase()
   if(G.projects.some(p=>p.workers.some(w=>key(w.name)===key(body.name))))throw Error('That name is taken. Pick another or leave it blank.')
  }
  const r=await api.act(body);M.setData(await api.state());after?.(r)}catch(e){err.textContent=e.message;into.append(err);err.scrollIntoView({block:'nearest'})}finally{busy=false}}
 const toolList=()=>[['claude','Claude'],['codex','ChatGPT (Codex)']].filter(t=>G.tools[t[0]])
 const live=()=>G.mode==='live',linkOf=k=>G.link?.[k]?.state||(G.tools[k]?'ready':'missing'),LINKS={ready:['Connected',TINT.ready],missing:['Not set up',TINT.stuck],'signed-out':['Sign in needed',TINT.stuck],checking:['Checking',TINT.idle],unsure:['Not sure',TINT.queued]}
 const dashKey=()=>JSON.stringify([G.mode,G.projects.map(q=>[q.id,q.name,q.workers.map(w=>[w.id,w.name,w.title,w.state])])])
 // the jobs you can hire for come from the server, once
 let JOBS=null;const jobList=async()=>JOBS?.length?JOBS:JOBS=await api.jobs().catch(()=>[]),jobOf=w=>JOBS?.find(j=>j.id===w.job),POWER={look:'Only looks',test:'Tests, changes nothing',build:'Can change files'},GROUPS={Plan:'Think it through',Build:'Make it',Check:'Test it'}
 const photo=(q,cls='shot')=>{const f=el('figure',cls),i=el('img');i.alt=(q.who?q.who+': ':'')+q.text;i.src=q.src;i.loading='lazy';i.onerror=()=>f.remove();f.append(i,el('figcaption','',(q.who?q.who+'. ':'')+(q.text||'')));f.lastChild.append(el('small','',q.live?'Happening now':ago(q.at)));f.onclick=()=>f.classList.toggle('big');return f}
 const album=L=>{if(!L.length)return;const d=el('div','album');for(const q of L)d.append(photo(q,'pic'));add(d)}
 const previewKey=()=>JSON.stringify(G.projects.map(q=>[q.id,q.workers.filter(w=>w.state==='working').map(w=>[w.id,w.live,w.roll?.at(-1)?.n,w.steps?.at(-1)?.at])]))
 const boardSig=q=>JSON.stringify([q.memory,G.out,q.team,q.launch,q.look,q.workers.map(w=>[w.id,w.state,w.live,w.roll?.at(-1)?.n,w.clash,w.branch,w.cover,w.steps?.length,w.steps?.at(-1)?.at])])
 const linkSig=k=>JSON.stringify({...G.link?.[k],at:0,busy:0,out:G.out?.[k]?.back})
 // Say it. ear is whoever is listening now. With the listener on this PC (G.ears) words come from mic.js; without it, from the browser's own service
 let ear=null,woke=-1e9;const deaf=()=>{ear?.drop();ear=null}
 function dictate(box){
  const own=G.ears&&canHear(),S=window.isSecureContext&&(window.SpeechRecognition||window.webkitSpeechRecognition);if(!own&&!S){if(touch&&!window.isSecureContext)box.parentNode.after(el('p','hint','To talk instead of typing, use the microphone on your phone\'s keyboard.'));return null}
  if(own&&performance.now()-woke>60000){woke=performance.now();api.act({op:'listen',id:'warm',pcm:'',end:true}).catch(()=>{})} // it takes a few seconds to wake, so it starts when the box appears
  const strip=el('div','ear'),bar=el('div','level'),fill=el('i'),line=el('p'),tell=(t,bad)=>{line.textContent=t;line.className=bad?'bad':''};bar.append(fill);strip.append(bar,line);strip.hidden=true;line.setAttribute('role','status');box.parentNode.after(strip)
  let me=null,base='',wrote='',loud=0,since=0,heard=0,pick=null;const b=btn('🎤 Say it',()=>me?finish():start())
  const put=t=>{if(!me)return;if(!box.isConnected||box.value!==wrote){halt();tell('Stopped listening, because you changed the words.');return} // your own typing wins
   if(t&&t!==me.last){me.last=t;heard=performance.now();tell('Listening. Press Stop when you are done.')}box.value=wrote=(base&&t?base+' '+t:base||t).trimStart();box.scrollTop=box.scrollHeight}
  const rest=()=>{clearInterval(me?.timer);if(ear===me)ear=null;me=null;fill.style.width='0';b.textContent='🎤 Say it';b.disabled=false;b.classList.remove('on');bar.hidden=true;M.shush(false)}
  const halt=()=>{me?.src?.drop();rest()},broke=e=>{rest();tell(FAULTS[e.name]||e.message||'That did not work. Press Say it to try again.',true)}
  const finish=async()=>{const m=me;if(!m)return;if(!m.src){halt();tell('Stopped.');return}if(!m.ending){m.ending=true;clearInterval(m.timer);b.disabled=true;b.textContent='Catching the last words';m.ends=m.src.stop()}await m.ends;if(me===m){const t=m.last;rest();tell(t?'Check the words, then carry on.':'I did not hear any words.',!t)}}
  const choose=async now=>{const L=await mics().catch(()=>[]);if(L.length<2||!box.isConnected)return;pick?.remove();const l=el('label','','Microphone'),s=el('select');for(const d of L){const o=el('option','',d.label||'Microphone');o.value=d.deviceId;s.append(o)}const at=L.find(d=>d.deviceId===now)||L.find(d=>now==='default'&&me?.src?.name?.endsWith(d.label));if(at)s.value=at.deviceId;else{const o=el('option','','Pick a microphone');o.value='';o.disabled=o.selected=true;s.prepend(o)}
   s.onchange=async()=>{store.set('mic',s.value);if(me)await finish();start()};l.append(s);strip.append(l);pick=l}
  const start=async()=>{
   if(me)return;deaf();err.remove();base=box.value.trim();wrote=box.value;loud=0;heard=since=performance.now();strip.hidden=false;bar.hidden=false;b.textContent='■ Stop';b.classList.add('on');M.shush(true);tell('Asking for the microphone. If the browser asks, press Allow.')
   const m=me=ear={last:'',drop:halt}
   try{
    const src=own?await listen({mic:store.get('mic',''),send:q=>api.act(q),words:t=>{if(me===m)put(t)},level:v=>{if(me!==m)return;loud=Math.max(loud,v);fill.style.width=Math.min(100,Math.sqrt(v)*115)+'%'},fault:e=>{if(me===m)broke(e)}}):await online(S,{words:t=>{if(me===m)put(t)},fault:e=>{if(me===m)broke(e)}})
    if(me!==m){src.drop();return}
    m.src=src;since=heard=performance.now();tell(own?'Listening. Start talking.':'Listening with the browser\'s own service. If nothing appears, double-click "Add listening" in the Obskyra Studio folder.')
    if(own){choose(src.device);m.timer=setInterval(()=>{const t=performance.now();if(!box.isConnected)return halt();if(!m.last&&loud<.01&&t-since>3000)tell('No sound from '+(src.name||'this microphone')+'. Pick a different microphone below.',true);else if(t-heard>45000)finish()},500)}
   }catch(e){if(me===m)broke(e)}
  }
  b.finish=()=>me?finish():Promise.resolve();return b}
 const ui={
  showing:id=>page==='worker'&&arg===id,
  open:()=>!$('launch').hidden?'launch':page,
  close(){if(!$('launch').hidden){$('launch').hidden=true;$('launch').querySelector('iframe').src='about:blank';return}deaf();page='';P.hidden=true;P.textContent='';if(!touch)M.lock()},
  refresh(){if(ear)return;if(page==='previews'&&P.dataset.k!==previewKey()&&!P.querySelector('.big')){const y=P.scrollTop;ui.previews();P.scrollTop=y;return}if(page==='dashboard'){if(dashKey()!==P.dataset.k){const y=P.scrollTop;ui.dashboard(arg);P.scrollTop=y}}else if(page==='worker'){const a=document.activeElement;if(P.contains(a)&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))return;const w=M.findWorker(arg);if(!w)return ui.close();const k=JSON.stringify([w.state,w.aiPrefs,w.aiRun,w.deployment,w.notes,w.shot,w.stamp,w.branch,w.clash,w.job,w.live,w.cover,G.out?.claude?.back,w.undo,w.roll?.at(-1)?.n,w.steps?.at(-1)?.at]);if(k!==P.dataset.k&&!P.querySelector('textarea')?.value){const parts=()=>[P,...P.querySelectorAll('.left,.side')],y=parts().map(n=>n.scrollTop);ui.worker(arg);parts().forEach((n,i)=>n.scrollTop=y[i]||0)}}else if(page==='board'){const q=G.projects.find(p=>p.id===arg);if(!q)return ui.close();if(boardSig(q)!==P.dataset.k){const y=P.scrollTop;ui.board(q);P.scrollTop=y}}else if(page==='welcome'&&arg===4){if(linkSig('claude')+linkSig('codex')!==P.dataset.k)ui.welcome(4,ui.keep)}else if(page==='setup'){if(linkSig(arg)!==P.dataset.k)ui.setup(arg)}else if(page==='keep'){if(JSON.stringify(G.kept)!==P.dataset.k)ui.keepSafe()}else if(page==='meeting'&&G.meeting)ui.answers?.()},
  menu(){
   show('menu');add(el('h2','',M.officeName()));add(el('p','',live()?'Connected to your real projects.':'You are on the tour. These staff and jobs are made up.'))
   if(live()){
    btns(btn('Company report',()=>ui.company(),'go'),btn('Live previews',()=>ui.previews()),btn(G.paused?'Allow new jobs':'Stop all jobs',()=>ui.pause(),'bad'))
    add(el('h3','','AI models for all workers'))
    add(el('p','hint','Applies to new jobs and replies, including when ChatGPT takes over.'))
    for(const tool of ['codex','claude']){
     const key=tool+'Model',list=Object.entries(G.models?.[tool]||{}),old=G.setup?.[key]||''
     if(old&&!list.some(([v])=>v===old))list.push([old,old+' (unlisted)'])
     const s=choice(tool==='codex'?'ChatGPT':'Claude',[['','Service default'],...list],old)
     if(!list.length)add(el('p','hint','No model list available. Open the service and reopen this menu.'))
     s.onchange=async()=>{const value=s.value;s.disabled=true
      try{await M.details({[key]:value});if(G.setup[key]!==value)throw Error('Model was not saved. Restart the office.');M.note('Model saved')}
      catch(e){s.value=G.setup?.[key]||'';err.textContent=e.message;s.parentNode.after(err)}
      finally{s.disabled=false}}
    }
   }
   btns(btn('Boss dashboard',()=>ui.dashboard(),'go'))
   btns(btn('Directory',()=>ui.directory()),btn('Reset the whole office',()=>{ui.close();M.tidyUp()}),...(live()?[btn('Add a project',()=>ui.addProject()),btn('See the tour',()=>{M.goTour();ui.close()})]:[btn('Use my real projects',async()=>{if(await M.goLive())ui.close();else ui.needServer()},'go')]))
   if(live()){add(el('h3','','Connected'));for(const k of ['claude','codex']){const c=G.found[k]||0,[word,tint]=G.out?.[k]?[k==='codex'?'On hold':'Run out',TINT.queued]:LINKS[linkOf(k)],L=el('div','list');L.append(row(k==='codex'?'ChatGPT (Codex)':'Claude',(c?c+(c===1?' chat':' chats')+' on show. ':'')+(G.out?.[k]?G.out[k].words:'')+({ready:G.out?.[k]?'':'Ready to take jobs.',missing:'Pick this to set it up.','signed-out':'Pick this to sign in.',checking:'One moment.',unsure:'Pick this to find out why.'})[linkOf(k)],word,()=>ui.setup(k),tint));add(L)}add(el('p','hint','Chats on the ChatGPT and Claude websites or phone apps stay with them. The office only sees Codex and Claude Code chats saved on this PC.'))
    if(G.out){add(el('h3','','When Claude runs out'));const c=tick('Carry on with ChatGPT',G.setup?.cover!==false);c.onchange=()=>{G.setup={...G.setup,cover:c.checked};run({op:'setup',cover:c.checked})};add(el('p','hint','When your Claude allowance is used up, ChatGPT takes over the job at the same desk. New jobs go back to Claude once it is back. It never buys or uses extra credits.'))}}
   if(live()&&G.kept){add(el('h3','','Safety copy'));const k=G.kept,L=el('div','list');L.append(row(k.part!==undefined?'Copying. '+k.part+' of 100 done':k.at?'Last one: '+ago(k.at):'You have not made one yet',k.fault||(k.at?'Saved on '+k.where[0]+':. Make a new one now and then.':'If this PC breaks, the office goes with it.'),k.part!==undefined?'Working':'Make one',()=>ui.keepSafe(),k.fault?TINT.stuck:k.at?TINT.ready:TINT.queued));add(L)}
   add(el('h3','','Your office'));const od=el('div','list');od.append(row(M.officeName(),M.hasAward()?'Employee of the month: '+M.winnerName():'No employee of the month','Change',()=>ui.welcome(0)));add(od)
   {const c=tick('HR comes out of her office',G.setup?.hr!==false);c.onchange=async()=>{const want=c.checked;c.disabled=true;try{await M.details({hr:want});if((G.setup?.hr!==false)!==want)throw Error('Close the office, open Start.cmd again, then try this once more.');M.note(want?'HR is back on duty':'HR is staying at her desk')}catch(e){c.checked=!want;err.textContent=e.message;c.closest('label').after(err)}finally{c.disabled=false}};add(el('p','hint','Untick this and she stays at her desk, whatever you do. You can still go and see her.'))}
   add(el('h3','','Working conditions'));const mood=choice('',[['sweatshop','Sweatshop'],['nice','Nice office']],GRIM?'sweatshop':'nice');mood.setAttribute('aria-label','Working conditions');mood.onchange=async()=>{store.set('mood',mood.value);if(live())await api.act({op:'setup',look:mood.value}).catch(()=>{});location.reload()};add(el('p','hint','Only for looks. Your real Codex and Claude jobs run exactly the same.'))
   add(el('h3','','Sound'));const l=el('label','','Volume'),v=el('input');v.type='range';v.min=0;v.max=1;v.step=.05;v.value=sound.volume;v.oninput=()=>{setVolume(+v.value);store.set('volume',+v.value)};l.append(v);add(l)
   const t=tick('Staff speak out loud',sound.voice);t.onchange=()=>{sound.voice=t.checked;store.set('voice',t.checked);if(!t.checked)hush();else M.wanted()}
   add(el('h3','','Picture quality'));const q=choice('',[['auto','Automatic'],['high','High'],['medium','Medium'],['low','Low (phones, older PCs)']],G.quality);q.setAttribute('aria-label','Picture quality');q.onchange=()=>M.setQuality(q.value)
   add(el('h3','','Controls'));add(el('p','',touch?'In a car: arrows to steer, pedals to go and stop, Camera for the bonnet view, Get out to leave it.':'In a car: WASD or a controller to drive, Space for the handbrake, H for the horn, C to change camera, F to fix a car that has died, E to get out. A controller works on foot too: sticks to walk and look, X to use, Y to grab, A to jump, right trigger to hit. In the car, RB changes the camera and LB fixes a dead one.'));const c=add(el('p'));c.textContent=touch?'Left stick to walk, push it all the way to run. Swipe anywhere else to look. Tap a person or a screen to use it. Grab picks things up, then Hit throws them.':'WASD to walk, Shift to run, Space to jump, mouse to look, E to use. Hold right-click (or press G) to grab something, then click to throw it. Heavy things tip over instead of lifting. Click to punch or swing. With bare hands, hold the button for a flurry and let go for the uppercut. Q puts your weapon away, T to put the whole office back, Tab for the directory, Esc to free the mouse.'
   if(document.fullscreenEnabled)btns(btn('Full screen',()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();ui.close()}))
   add(el('p','hint','Broken things put themselves back: screens and keyboards after a few seconds, the rest within a minute. Hands only type when a real job is running.'))
   if(live()&&/^(127\.0\.0\.1|localhost)$/.test(location.hostname)){add(el('h3','','On your phone'));const c=tick('Let my phone in',!!G.phone);c.onchange=()=>run({op:'phone',on:c.checked},()=>{const y=P.scrollTop;ui.menu();P.scrollTop=y}).then(()=>c.checked=!!G.phone)
    if(G.phone){add(el('p','','Open this address on your phone, on the same Wi-Fi:'));add(el('p','said',G.phone));btns(btn('Copy the address',()=>navigator.clipboard.writeText(G.phone).then(()=>M.note('Copied. Send it to your phone.'),()=>M.note('That did not copy. Type it in instead.'))));add(el('p','hint','Anyone with this address can give your staff jobs, so keep it to yourself. Untick the box and it stops working.'))}
    else add(el('p','hint','Off until you tick it. Windows may ask to allow it: choose private networks only.'))}
   add(el('p','hint','Version '+VERSION))
  },
  // ---- the first-start questions. Every one can be skipped, and changed later from the menu.
  welcome(n=0,A={}){
   const steps=live()?5:4,first=!G.setup?.done,old=G.setup||{};show('welcome',n);add(el('p','hint',(first?'Getting started':'Your office')+', '+(n+1)+' of '+steps));const go=k=>ui.welcome(k,A)
   const finish=async skip=>{if(busy)return;busy=true;err.textContent='';try{await M.details(skip?{done:true}:{...A,done:true});if(A.look&&!skip&&(A.look!=='nice')!==GRIM){store.set('mood',A.look);location.reload();return}if(page==='welcome')ui.close();M.note(skip?'You can change all this later from the menu':'Welcome to '+M.officeName()+', boss')}catch(e){err.textContent=e.message;into.append(err)}finally{busy=false}}
   const nav=(next,label)=>{const b=[btn(label||'Next',next,'go')];if(n)b.push(btn('Back',()=>go(n-1)));if(first&&!n)b.push(btn('Skip all this',()=>finish(true)));btns(...b)}
   if(n===0){add(el('h2','','What is your sweatsh… I mean, office called?'));add(el('p','','It goes on the front of the building and behind reception.'));const f=field('Office name',A.name??old.name??'',{hint:M.officeName(),max:24}),next=()=>{A.name=f.value.trim();go(1)};f.onkeydown=e=>{if(e.key==='Enter')next()};nav(next);if(!touch)f.focus()}
   else if(n===1){add(el('h2','','How do you treat your staff?'));const now=A.look??(GRIM?'sweatshop':'nice'),L=el('div','list full');for(const [k,a,b] of [['sweatshop','Badly','The sweatshop. Brick, bars on the windows, buckets under the leaks.'],['nice','Quite well, actually','The nice office. Glass front, clean desks, working lights.']])L.append(row(a,b,now===k?'Picked':'',()=>{A.look=k;go(2)}));add(L);add(el('p','hint','Only for looks. Real jobs run the same either way.'));nav(()=>{A.look=now;go(2)})}
   else if(n===2){add(el('h2','','Should HR come out of her office?'));add(el('p','','She turns up when you hit people or take their cars.'));const now=A.hr??old.hr!==false,L=el('div','list full');for(const [k,a,b] of [[true,'Yes, let her out','She walks over and has a word with you.'],[false,'No, keep her at her desk','She stays in her office, whatever you do.']])L.append(row(a,b,now===k?'Picked':'',()=>{A.hr=k;go(3)}));add(L);nav(()=>{A.hr=now;go(3)})}
   else if(n===3){const last=steps===4;add(el('h2','','Do you have an employee of the month?'));add(el('p','','They get a gold frame in the lobby. It can be you. It is usually you.'))
    const pic=el('img','winner');pic.alt='Employee of the month';const has=()=>A.photo||old.photo||M.cameWithPhoto();pic.src=A.photo||M.portrait().toDataURL('image/jpeg',.85);pic.hidden=!has();add(pic)
    const l=el('label','btn','Choose a photo'),i=el('input');i.type='file';i.accept='image/*';i.className='file';l.append(i);i.onchange=async()=>{const f=i.files[0];if(!f)return;err.textContent='';try{A.photo=await M.readPhoto(f);pic.src=A.photo;pic.hidden=false}catch(e){err.textContent=e.message;into.append(err)}};const d=el('div','btns');d.append(l);add(d)
    const f=field('Their name',A.winner??(old.winner||(M.cameWithPhoto()||old.done?M.winnerName():'')),{hint:'You, the boss',max:24}),done=()=>last?finish():go(4)
    btns(btn(last?'Finish':'Next',()=>{A.award=true;A.winner=f.value.trim();done()},'go'),btn('Nobody deserves it',()=>{A.award=false;A.winner='';delete A.photo;done()}),btn('Back',()=>go(2)));add(el('p','hint',live()?'The photo stays on this PC, in office-data.':'The photo stays in this browser.'))}
   else{add(el('h2','','Who does the actual work?'));add(el('p','','Real jobs are done by Claude or ChatGPT, on your own plan. One is enough.'));P.dataset.k=linkSig('claude')+linkSig('codex');const L=el('div','list full');for(const [k,t] of [['claude','Claude'],['codex','ChatGPT (Codex)']]){const [word,tint]=LINKS[linkOf(k)],ok=linkOf(k)==='ready';L.append(row(t,ok?'Ready to take jobs.':linkOf(k)==='checking'?'One moment.':'Press to connect. A black window opens, then your browser asks you to sign in.',word,()=>ok?0:run({op:'connect',tool:k},()=>M.note('Look for the black window. It may be behind this one.')),tint))}add(L);add(el('p','hint','You can do this later too: Menu, Connected.'));btns(btn('Open the office',()=>finish(),'go'),btn('Back',()=>go(3)));ui.keep=A}
  },
  keepSafe(){show('keep');P.dataset.k=JSON.stringify(G.kept);const k=G.kept||{};add(el('h2','','Safety copy'));add(el('p','','This puts the whole office, its staff, pictures and history on a USB stick or another drive, in one file. If this PC breaks, you can carry on from it.'))
   if(k.part!==undefined){add(el('div','cover','Copying. '+k.part+' of 100 done. Leave the drive plugged in.'));btns(btn('Back',()=>ui.menu()));return}
   if(k.fault)add(el('p','err',k.fault));else if(k.at)add(el('div','cover','Done '+ago(k.at)+'. It was read back and checked. It is here: '+k.where))
   const L=el('div','list');add(L);L.append(el('p','hint','Looking for drives.'));api.act({op:'drives'}).then(r=>{L.textContent='';for(const d of r.drives)L.append(row(d.name+' ('+d.at[0]+':)',(d.free/1e9).toFixed(0)+' GB free','Copy here',()=>run({op:'keep',to:d.at},()=>ui.keepSafe())));if(!r.drives.length)L.append(el('p','','No other drive found. Plug in a USB stick, then press Look again.'))}).catch(e=>{L.textContent='';L.append(el('p','err',e.message))})
   add(el('p','hint','Your other projects and your chats are not in it. Keep the stick private: it holds what your staff said and their pictures.'));btns(btn('Look again',()=>ui.keepSafe()),btn('Back',()=>ui.menu()))},
  setup(k){const claude=k==='claude',n=claude?'Claude':'ChatGPT',L=G.link?.[k]||{},st=linkOf(k),[word,tint]=LINKS[st];show('setup',k);P.dataset.k=linkSig(k);add(el('h2','',claude?'Claude':'ChatGPT (Codex)'))
   const s=el('div','state');s.style.color=tint;s.append(el('i'),el('span','',word));add(s)
   add(el('p','',{ready:n+' is signed in on this PC.'+(L.from==='app'?' It is using the copy that came with your Claude desktop app.':''),missing:claude?'The office works with Claude through Claude Code, a free download from Anthropic that uses your Claude plan. It needs a paid plan, such as Pro or Max.':'The office works with ChatGPT through Codex, a free download from OpenAI that uses your ChatGPT plan.','signed-out':(claude?'Claude Code is on this PC'+(L.from==='app'?' (it came with your Claude desktop app)':''):'Codex is on this PC')+', but nobody is signed in to it.'+(claude?' Being signed in on the website or in the app does not count here.':''),checking:'Asking it now.',unsure:'It is on this PC, but it did not give a clear answer.'}[st]))
   if(G.out?.[k])add(el('div','cover',G.out[k].words+(claude&&G.setup?.cover!==false?' Until then ChatGPT covers for it.':'')))
   if(!claude&&st!=='missing'){
    add(el('h3','','Codex allowance'))
    add(el('p','hint',L.usageChecking?'Checking included usage with Codex now...':L.usage||'Check included usage without sending a test message.'))
    const recheck=btn('Recheck allowance',()=>run({op:'recheck_usage'},()=>ui.setup(k)),'go')
    recheck.disabled=!!(L.usageChecking||L.testing);btns(recheck)
   }
   if(L.why)add(el('div','said',L.why))
   if(st!=='ready'&&st!=='checking'){const o=el('ol');for(const t of [st==='missing'?'Press the button. A black window opens and offers to download it.':'Press the button. A black window opens.','Your web browser opens. Sign in with your '+(claude?'Claude':'ChatGPT')+' account.','Come back here. This page changes to Connected by itself.'])o.append(el('li','',t));add(o)
    btns(btn('Connect '+n,()=>run({op:'connect',tool:k},()=>M.note('Look for the black window. It may be behind this one.')),'go'),btn('Check again',()=>run({op:'check',tool:k})))}
   else if(st==='ready'&&(claude||!G.out?.codex&&!L.usageChecking)){if(L.testing)add(el('p','hint','Waiting for '+n+' to answer. This can take up to a minute.'));else btns(btn(L.said?'Test it again':'Send a test message',()=>run({op:'hello',tool:k}),L.said?'':'go'),btn('Check again',()=>run({op:'check',tool:k})));if(!L.said&&!L.testing)add(el('p','hint','The test sends one short real message and uses a tiny bit of your '+n+' allowance.'))}
   if(L.said&&!G.out?.[k]){const d=el('div','said');d.append(el('small','',n+' said, after '+L.took+' seconds'),L.said);add(d);add(el('p','hint','That test received a real answer. Choose '+(claude?'Claude':'ChatGPT')+' under Works with.'))}
   if(L.fault){const d=el('div','said');d.append(el('small','','The test did not work'),L.fault);add(d)}
   btns(btn('Back',()=>ui.menu()))},
  needServer(){show('server');add(el('h2','','Your real projects'));add(el('p','','The office needs its helper program running to see your projects. Close this page, open the Obskyra Studio folder and double-click Start.cmd. It opens the office by itself.'));btns(btn('Back to the tour',()=>ui.close()))},
  // ---- the big wall board, up close
  memory(q){
   show('memory',q.id)
   add(el('h2','',q.name),el('h3','','Project memory'),el('p','hint','Everyone in this room gets the saved version on their next job or meeting.'))
   const m=q.memory||{},fields={},resolved=[]
   for(const k of ['Goals','Instructions','Decisions','Known problems'])fields[k]=field(k,m.approved?.[k],{area:true,max:3000})
   const save=()=>run({op:'memory',project:q.id,revision:m.revision||0,resolved,approved:Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value]))},r=>{
    M.note('Project memory saved');ui.board(G.projects.find(p=>p.id===r.id)||q)
   })
   btns(btn('Save memory',save,'go'),btn('Cancel',()=>ui.board(q)))
   add(el('h3','','Suggestions'),el('p','hint',m.pending?.length?'Approve or dismiss, then save your changes.':'No suggestions waiting.'))
   for(const x of m.pending||[]){
    const line=add(el('p','',x.author+' - '+x.section+' - '+x.value))
    const decide=yes=>{
     const f=fields[x.section],value=[f.value,x.value].filter(Boolean).join('\n')
     if(yes&&value.length>f.maxLength){err.textContent='Make room in '+x.section+' first.';line.after(err);return}
     if(yes)f.value=value
     resolved.push(x.id);line.remove();buttons.remove()
    }
    const buttons=btns(btn('Approve',()=>decide(true),'go'),btn('Dismiss',()=>decide(false)))
   }
   if(m.pending?.length)btns(btn('Save memory',save,'go'))
  },
  board(q){
   q=G.projects.find(p=>p.id===q.id)||q;show('board',q.id);P.dataset.k=boardSig(q);P.classList.add('wide');add(el('h2','',q.name));if(nobody(q))add(el('div','nobody',EMPTY));{const o=M.outLine(q);if(o)add(el('div','cover',o))}
   if(live()&&!q.workers.length)btns(btn('Shut project down',()=>{
    show('shutdown');add(el('h2','','Remove '+q.name+'?'),el('p','','This removes the room and its office settings. Your files stay on this PC.'))
    btns(btn('Remove room',()=>run({op:'close_room',project:q.id},()=>{M.pose(-12,0,-Math.PI/2);ui.close()}),'bad'),btn('Cancel',()=>ui.board(q)))
   },'bad'))
   if(live()){const n=q.memory?.pending?.length;btns(btn('Project memory'+(n?' ('+n+' waiting)':''),()=>ui.memory(q),'go'))}
   const T=q.team;if(T){const s=el('div','state');s.style.color=T.phase==='stopped'||T.verdict==='failed'?TINT.stuck:T.phase!=='done'?TINT.working:T.verdict==='passed'?TINT.ready:TINT.queued;s.append(el('i'),el('span','',M.teamLine(T)));add(s);add(el('p','',T.task.length>260?T.task.slice(0,260)+'…':T.task));if(T.trouble)add(el('p','err',T.trouble))
    if(T.verdict==='failed')add(el('p','','It has been back to the builders twice and the checkers still found problems. Read what they said below before you trust it.'))
    const L=el('div','list');for(const [ids,r] of [[T.builders,'Builder'],[T.checkers,'Checker']])ids.forEach((id,i)=>{const w=M.findWorker(id);if(w)L.append(row(w.name+' · '+r,r==='Builder'&&T.parts.length>1?T.parts[i]||'Not needed for this job':w.steps?.at(-1)?.text||'',LABEL[w.state],()=>ui.worker(id),TINT[w.state]))});add(L)
    const away=T.phase==='done'?T.builders.map(M.findWorker).filter(w=>w?.branch):[];if(away.length)add(el('p','',(away.length===1?away[0].name+' worked':'Some people worked')+' on a separate copy. Open '+(away.length===1?'them':'each one')+' above to bring the changes in.'))
    if(live()&&['plan','build','check'].includes(T.phase))btns(btn('Stop the team',()=>run({op:'team_stop',id:T.id},()=>ui.board(q)),'bad'))}
   if(live())btns(btn('Company report',()=>ui.company()),...(!q.team||['done','stopped'].includes(q.team.phase)?[btn('Managing director',()=>ui.team(q,true),'go')]:[]))
   const go=[];if(live()&&!(T&&['plan','build','check'].includes(T.phase)))go.push(btn('Give a team a job',()=>ui.team(q),'go'));go.push(btn(q.launch?'Open the project':'Set what opens here',()=>ui.launch(q)));btns(...go)
   const cards=el('div','jobs');for(const w of lineUp(q).filter(w=>w.state!=='idle').slice(0,8)){const b=el('button','card');b.type='button';b.style.setProperty('--tint',TINT[w.state]);b.append(el('small','',w.state==='working'?live()?took(w):'Working':LABEL[w.state]),el('b','',w.name+(jobName(w)?', '+jobName(w).toLowerCase():'')),...(covering(w)?[el('span','covered',covering(w))]:[]),el('span','',w.goal||w.title),el('span','now',nowOf(w)));const t=tally(w);if(t)b.append(el('span','tally',t));b.onclick=()=>ui.worker(w.id);cards.append(b)}
   if(cards.children.length){add(el('h3','','Who is on what'));add(cards)}
   const pics=picturesOf(q,8,16);if(pics.length){add(el('h3','','Pictures of the work'));album(pics);add(el('p','hint','Press a picture to make it bigger.'))}
   add(el('h3','','What just happened'));const F=M.feedOf(q).slice(0,40);if(!F.length)add(el('p','hint',live()?'Nobody has done anything since the office opened. Every step shows up here while a job runs.':'On your real projects, every step your staff take shows up here.'));const d=el('div','feed');for(const f of F){const r=el('p');r.append(el('small','',new Date(f.at*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})),el('b','',f.w.name),el('span','',f.text));d.append(r)}add(d)
  },
  pause(){
   show('pause');add(el('h2','',G.paused?'Allow new jobs?':'Stop all jobs?'),el('p','','Stops running office jobs and clears the queue. Changes already made stay in place. Stopped jobs need to be started again.'))
   btns(btn(G.paused?'Allow new jobs':'Stop and clear queue',()=>run({op:'pause_company',paused:!G.paused},()=>ui.menu()),'bad'),btn('Cancel',()=>ui.menu()))
  },
  github(q,r){
   show('github');add(el('h2','','GitHub review'),el('h3','',q.name),el('p','',r.url),el('p','hint','Current branch - '+(r.branch||'None')+' / Default - '+(r.base||'Unknown')))
   const link=(label,href)=>{const a=el('a','btn',label);a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a}
   add(el('p','','These links open GitHub. Compare branches already on GitHub and review the changes there before submitting.'))
   btns(link('Branches',r.url+'/branches'),link('Compare for a pull request',r.compare),link('Pull requests',r.url+'/pulls'))
   if(r.ready){
    add(el('h3','','Release review'),el('p','hint','The last team passed and the project has no pending copies or open issues. Check the exact version and changes on GitHub before publishing.'))
    btns(link('Prepare release on GitHub',r.url+'/releases/new'))
   }else add(el('p','hint','Release preparation needs a passed team review, a clean project, no open issues and no pending copies.'))
   btns(btn('Company report',()=>ui.company()))
  },
  previews(){
   show('previews');P.classList.add('wide')
   P.dataset.k=previewKey()
   add(el('h2','','Live previews'),el('p','hint','Updates when a worker saves a picture. For supported pages the office also looks for changes every 30 seconds.'))
   let count=0
   for(const q of G.projects){
    const active=q.workers.filter(w=>w.state==='working')
    if(!active.length)continue
    count++;add(el('h3','',q.name))
    for(const w of active){
     const pic=picturesOf({id:'',workers:[w]},1,1)[0]
     add(row(w.name,nowOf(w)||w.title,'Open desk',()=>ui.worker(w.id)))
     if(pic?.live)add(photo(pic))
     else add(el('p','hint','Waiting for the first picture from this job.'))
    }
   }
   if(!count)add(el('p','','No jobs are running.'))
   btns(btn('Company report',()=>ui.company()),btn('Menu',()=>ui.menu()))
  },
  company(){
   show('company');P.classList.add('wide')
   add(el('h2','','Company report'),el('p','hint',new Date().toLocaleDateString()+' - '+(G.paused?'Jobs paused':'Current teams and results today')))
   btns(btn('Live previews',()=>ui.previews(),'go'))
   const today=new Date().toDateString()
   for(const q of G.projects){
    const t=q.team,L=el('div','list')
    add(el('h3','',q.name))
    if(t){
     L.append(row(t.task,t.trouble||M.teamLine(t),t.verdict||t.phase,()=>ui.board(q)))
     if(t.director){
      add(el('p','hint','Director - '+(M.findWorker(t.builders[0])?.name||'Former worker')+' - '+(t.budget==null?t.used+' jobs allocated':t.used+' of '+t.budget+' jobs allocated')+(t.due?' - Due '+t.due:'')))
      if(t.ceiling)add(el('p','hint','Reported usage $'+t.spent.toFixed(3)+' / $'+t.ceiling.toFixed(2)))
      for(const [i,part] of (t.parts||[]).entries())add(el('p','',(M.findWorker(t.builders[i])?.name||'Former worker')+' - '+part))
      for(const [name,type,line] of t.log||[])add(el('p',type==='BUG'||type==='FIX'?'err':'hint',name+' - '+type+' - '+line))
     }
    }
    for(const w of q.workers){
     const r=w.results
     if(r||w.state==='working'||w.state==='queued'||w.branch)L.append(row(w.name,r?r.completed+' director jobs completed, '+r.interrupted+' interrupted':w.title,w.branch?'Review copy':LABEL[w.state],()=>ui.worker(w.id)))
    }
    if(q.issues?.length){
     add(el('h3','','Reported problems'))
     for(const issue of q.issues){
      add(el('p','',issue.text),el('p','hint',(issue.closed?'Closed':'Open')+' - '+issue.owner+' - reported by '+issue.reporter))
      btns(btn(issue.closed?'Reopen':'Mark resolved',()=>run({op:'issue_status',project:q.id,id:issue.id,closed:!issue.closed},()=>ui.company())))
     }
    }
    for(const old of q.history||[])if(new Date(old.stamp*1000).toDateString()===today)L.append(row(old.task,old.trouble||'Earlier today',old.verdict||old.phase,()=>ui.board(q)))
    if(q.id!==G.home&&q.folder&&!q.id.startsWith('auto-'))btns(btn('GitHub review',()=>run({op:'github_review',project:q.id},r=>ui.github(q,r))))
    add(L);btns(btn('Project board',()=>ui.board(q)),...(!t||['done','stopped'].includes(t.phase)?[btn('Managing director',()=>ui.team(q,true),'go')]:[]))
   }
   btns(btn('Refresh',()=>ui.company()),btn('Menu',()=>ui.menu()))
  },
  team(q,director=false){
   const T=toolList();show('team',q.id);add(el('h2','',(director?'Managing director - ':'Team job for ')+q.name));if(!T.length){add(el('p','err','Nobody is connected yet. Pick one to set up.'));btns(btn('Connect Claude',()=>ui.setup('claude'),'go'),btn('Connect ChatGPT',()=>ui.setup('codex')));return}
   add(el('p','','Builders do the work. Checkers look for mistakes when the builders finish. If they find any, it goes back to be fixed, up to twice.'))
   const t=field('What do you want done?','',{area:true,hint:'Add a settings page with a dark mode'}),m=dictate(t);let folder=null;if(!q.folder){add(el('p','','First, where is '+q.name+' on your PC?'));folder=field('Folder','',{hint:'C:\\Users\\you\\Documents\\My project'})}
   const num=(a,b)=>Array.from({length:b-a+1},(_,i)=>[String(a+i),String(a+i)]),bs=choice('Builders',num(1,4),'2'),cs=choice('Checkers',num(0,4),'2'),w=choice('Works with',T,T[0][0]),c=tick('They can also run programs, for tests and builds',false)
   let budget,parallel,hires,due,reviewTool,ceiling,integrate
   if(director){
    cs.querySelector('option').remove()
    integrate=tick('Approve automatic integration after combined tests pass',false)
    reviewTool=choice('Independent review by',[['','Same service as builders'],...T],'')
    add(el('h3','','Team limits'),el('p','hint','The first builder plans the work. Builders use separate Git copies and can ask specific checkers to test them. Automatic integration requires permission to run tests. Each planning, building or checking assignment counts as a job.'))
    hires=choice('New hires allowed (optional cap)',[['','As needed'],...num(0,8)],'');parallel=choice('Concurrency (optional cap)',[['','As needed'],...num(1,4)],'');budget=choice('Maximum jobs (optional cap)',[['','Unlimited'],...num(3,32)],'');due=field('Target date');due.type='date'
    if(G.tools.claude){
     ceiling=field('Stop after reported usage reaches this many US dollars','',{hint:'Optional'})
     Object.assign(ceiling,{type:'number',min:'0',max:'10000',step:'0.01'})
     add(el('p','hint','Claude only, one person at a time. Claude receives the remaining budget on each job. Reported usage is an estimate. This is not a hard billing cap.'))
    }
    const local=field('Optional Ollama model installed on this PC','',{hint:'Full model name including tag'})
    const status=el('p','hint','Only the goal above goes to Ollama. Review the draft before using it.')
    const draft=btn('Draft a plan on this PC',async()=>{
     if(draft.disabled)return
     draft.disabled=true;status.textContent='Waiting for Ollama...'
     const goal=t.value
     try{
      const r=await api.act({op:'local_plan',model:local.value,goal})
      if(!draft.isConnected)return
      status.textContent=r.plan
      const use=btn('Add draft to goal',()=>{if(t.value!==goal){status.textContent='Your goal changed. Draft again.'}else t.value=goal+'\n\n'+r.plan;use.remove()})
      status.after(use)
     }catch(e){status.textContent=e.message}finally{draft.disabled=false}
    })
    btns(draft);add(status)
   }
   const h=add(el('p','hint')),say=()=>{const n=+bs.value+ +cs.value;h.textContent=director?'Allow at least '+(n+1)+' jobs for planning, building and review. Allow more for repairs. A project with Git history is required.':n+(n===1?' person':' people')+', so it uses about '+n+' times the allowance of one job, and more if things need fixing. Checkers are told not to change anything. If this folder keeps its history with Git, builders work at the same time on separate copies. If not, they take turns.'};bs.onchange=cs.onchange=say;say()
   btns(btn(director?'Start director job':'Start the team',async()=>{await m?.finish();run({op:'team',director,...(director?{integrate:integrate.checked,ceiling:ceiling?.value?+ceiling.value:0,reviewTool:reviewTool.value,budget:budget.value===''?null:+budget.value,parallel:parallel.value===''?null:+parallel.value,hires:hires.value===''?null:+hires.value,due:due.value}:{}),project:q.id,task:t.value,builders:+bs.value,checkers:+cs.value,tool:w.value,run:c.checked,folder:folder?.value||''},r=>ui.board({id:r.project}))},'go'),...(m?[m]:[]),btn('Back',()=>ui.board(q)));if(!touch)t.focus()
  },
  dashboard(filter=''){
   show('dashboard',filter);P.classList.add('wide');P.dataset.k=dashKey()
   const staff=G.projects.flatMap(q=>q.workers.map(w=>({w,q})))
   const groups=[...new Set(['stuck','working','queued','ready','done','stopped','idle',...staff.map(s=>s.w.state)])]
    .map(s=>[s,staff.filter(({w})=>w.state===s)]).filter(([,list])=>list.length)
   if(!groups.some(([s])=>s===filter))arg=filter=''
   add(el('h2','','Boss dashboard'),el('p','hint',(live()?'':'Tour only · ')+staff.length+' staff · '+G.projects.length+' projects'))
   btns(btn('All',()=>ui.dashboard(),filter?'':'go'),...groups.map(([s,list])=>btn((LABEL[s]||s)+' · '+list.length,()=>ui.dashboard(s),filter===s?'go':'')))
   if(!staff.length)add(el('p','','No staff yet. Open Directory to get started.'))
   for(const [s,list] of groups){
    if(filter&&filter!==s)continue
    const h=add(el('h3','',LABEL[s]||s));h.style.color=TINT[s]
    const box=add(el('div','list'))
    for(const {w,q} of list)box.append(row(w.name,[q.name,w.title].filter(Boolean).join(' · '),'Open ›',()=>ui.worker(w.id),TINT[s]))
   }
  },
  directory(){
   show('directory');P.classList.add('wide');add(el('h2','','Directory'));const B=G.building,out=M.hasOutside(),x0=out?-27:-18.5,x1=B.end+.5,all=B.rooms.map(r=>r.flip?[r.z,r.z+r.d]:[r.z-r.d,r.z]).flat(),z0=Math.min(-5,...all)-.5,z1=Math.max(5,...all)+.5,NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg');s.id='map';s.setAttribute('viewBox',`${x0} ${z0} ${x1-x0} ${z1-z0}`)
   const R=(x,z,w,h,f,name,fn)=>{const g=document.createElementNS(NS,'g'),r=document.createElementNS(NS,'rect');for(const [k,v] of Object.entries({x:x+.08,y:z+.08,width:w-.16,height:h-.16,fill:f,rx:.25}))r.setAttribute(k,v);g.append(r);if(name){const t=document.createElementNS(NS,'text'),size=Math.min(1.25,(w-.6)/(name.length*.5));for(const [k,v] of Object.entries({x:x+w/2,y:z+h/2+size*.33,'text-anchor':'middle','font-size':size,'font-family':'Barlow Condensed','font-weight':600,fill:'#fff'}))t.setAttribute(k,v);t.textContent=name;g.append(t)}if(fn){g.onclick=fn}s.append(g)}
   R(-9,-1.6,B.end+9,3.2,'#2a3548');if(out)R(-26.6,-4.5,8.4,9,'#39443a','Car park',()=>{M.visitOutside();ui.close()});R(-18,-4.5,9,9,'#2a3548','Lobby',()=>{M.pose(-12,0,-Math.PI/2);ui.close()});for(const r of B.rooms)R(r.x-r.w/2,r.flip?r.z:r.z-r.d,r.w,r.d,r.kind==='team'?mix(r.css):'#36445c',r.name,()=>{M.visit(r);ui.close()})
   const me=document.createElementNS(NS,'circle'),p=M.G.arms.root.parent.position;for(const [k,v] of Object.entries({cx:p.x,cy:p.z,r:.55,fill:'#ffb454',stroke:'#fff','stroke-width':.18}))me.setAttribute(k,v);s.append(me);add(s);add(el('p','hint','Pick a room to go straight there. The orange dot is you.'))
   for(const q of G.projects){add(el('h3','',q.name));const L=el('div','list');for(const w of q.workers)L.append(row(w.name,w.state==="working"?[w.title,nowOf(w)].filter(Boolean).join(' \u00b7 '):w.title,LABEL[w.state],()=>{M.visitWorker(w.id);ui.close()},TINT[w.state]));if(live())L.append(row('Give a team a job','Builders and checkers together','+',()=>ui.team(q)),row('Hire someone','There is a free desk in '+q.name,'+',()=>ui.hire(q)));add(L)}
   if(live())btns(btn('Open office',()=>ui.openRoom(),'go'),btn('Add a project',()=>ui.addProject()));else btns(btn('Use my real projects',async()=>{if(await M.goLive())ui.close();else ui.needServer()},'go'))
  },
  openRoom(){
   show('openRoom');add(el('h2','','Open office'))
   const n=field('Name office','',{max:40}),a=tick('Let the model name it',false)
   a.onchange=()=>{n.disabled=a.checked}
   add(el('p','hint','You get one empty desk. With automatic naming, the room starts as New office until a worker sends a name.'))
   const f=field('Project folder (optional)','')
   btns(btn('Open office',()=>run({op:'open_room',name:n.value,auto:a.checked,folder:f.value},r=>{
    const room=G.building.rooms.find(q=>q.project?.id===r.id)
    if(room)M.visit(room)
    ui.close()
   }),'go'))
   if(!touch)n.focus()
  },
  addProject(){
   show('add');add(el('h2','','Add a project'));add(el('p','','This builds a room for it, with free desks ready.'));const n=field('Name','',{max:40}),f=field('Folder on your PC','',{hint:'C:\\Users\\you\\Documents\\My project'});btns(btn('Build the room',()=>run({op:'project',name:n.value,folder:f.value},r=>{const room=G.building.rooms.find(q=>q.project?.id===r.id);if(room)M.visit(room);ui.close()}),'go'));n.focus()
  },
  // ---- hiring. First what they do, then who they are.
  async hire(q,pick){
   const T=toolList();show('hire',q.id);if(!T.length){add(el('h2','','Hire for '+q.name));add(el('p','err','Nobody is connected yet. Pick one to set up.'));btns(btn('Connect Claude',()=>ui.setup('claude'),'go'),btn('Connect ChatGPT',()=>ui.setup('codex')));return}
   if(pick===undefined)return ui.pickJob('What do you need?','They get a desk in the '+q.name+' room, next to everybody else on it. They come with instructions for their job, so you only have to say what you want.',k=>ui.hire(q,k),()=>ui.directory())
   const J=JOBS?.find(j=>j.id===pick);add(el('h2','',J?'Hire a '+J.name.toLowerCase():'Hire for '+q.name));add(el('p','',J?J.blurb:{'':'They do whatever you ask, with no special instructions.','team-builder':'Does the work when you give this room a team job.','team-checker':'Looks for mistakes when the team is finished. Changes nothing.'}[pick]));if(J)ui.brief(J)
   if(J?.power==='test'&&!G.mouse)add(el('p','err','The test mouse is not on this PC yet. Double-click "Add test mouse" in the Obskyra Studio folder first.'))
   const n=field('Name (leave blank and I will pick one)','',{max:24}),t=choice('Works with',T,T[0][0])
   btns(btn('Hire',()=>run({op:'hire',project:q.id,name:n.value,tool:t.value,role:pick.startsWith('team-')?pick.slice(5):'',job:J?J.id:''},r=>{M.visitWorker(r.id);setTimeout(()=>ui.worker(r.id),260)}),'go'),btn('Back',()=>ui.hire(q)));for(const [k,l] of [['claude','Claude'],['codex','ChatGPT']])if(linkOf(k)!=='ready')btns(btn('Connect '+l,()=>ui.setup(k)))
  },
  async pickJob(title,sub,done,back){
   P.classList.add('wide');add(el('h2','',title));add(el('p','',sub));const L=JOBS||(await jobList()),here=page;if(P.hidden||here!==page)return
   const cards=(name,list)=>{add(el('h3','',name));const d=el('div','jobs');for(const [id,a,b,c] of list){const x=el('button','card');x.type='button';x.append(el('b','',a),el('span','',b));if(c)x.append(el('span','tally',c));x.onclick=()=>done(id);d.append(x)}add(d)}
   if(!L.length)add(el('p','err','The ready-made jobs need the office restarted. When nobody is working, close the black window and open Start.cmd again.'))
   for(const g in GROUPS){const l=L.filter(j=>j.group===g);if(l.length)cards(GROUPS[g],l.map(j=>[j.id,j.name,j.blurb,/mouse/.test(j.brief)&&j.power==='test'?'Tests with its own mouse':POWER[j.power]]))}
   cards('Something else',[['','Anything','Does whatever you ask.',''],['team-builder','Team builder','Does the work in team jobs.',''],['team-checker','Team checker','Looks for mistakes in team jobs.','']])
   btns(btn('Back',back))
  },
  brief(J){const d=el('details'),s=el('summary','','Read the instructions they come with');d.append(s,el('div','said',J.brief));add(d)},
  worker(id,draft='',actionId){
   const w=M.findWorker(id),q=M.projectOf(id);if(!w)return;M.seenBell(id);show('worker',id);P.dataset.k=JSON.stringify([w.state,w.aiPrefs,w.aiRun,w.deployment,w.notes,w.shot,w.stamp,w.branch,w.clash,w.job,w.live,w.cover,G.out?.claude?.back,w.undo,w.roll?.at(-1)?.n,w.steps?.at(-1)?.at]);if(w.job&&!JOBS)jobList().then(()=>{if(page==='worker'&&arg===id&&JOBS.length&&!P.querySelector('textarea')?.value)ui.worker(id)})
   // a wide window in the middle: their screen on the left, everything you can do on the right. On a phone it is one long page
   P.classList.add('desk');const part=(c,...n)=>{const d=el('div',c);d.append(...n);return d},head=part('head'),scr=part('scr'),said=part('notes'),change=part('change'),job=part('job');P.append(head,part('left',scr,said),part('side',change,job));into=head
   add(el('h2','',w.name));add(state(w));aiDetails(w);if(w.state==='working'){const d=el('div','busy'),k=el('span','keys');k.setAttribute('aria-hidden','true');for(let i=0;i<7;i++)k.append(el('i'));d.append(el('b','',"I'm working"),k);add(d)};if(covering(w))add(el('div','cover',w.state==='working'?'ChatGPT is covering for Claude. '+(w.cover.half?'It took this job over half way.':'It is doing this whole job.')+(G.out?.claude?' '+G.out.claude.words:''):'ChatGPT did the last job, because Claude had run out. '+(G.out?.claude?G.out.claude.words:'Claude is back and does the next one.')));add(el('p','',q.name+' · '+w.title));if(w.role&&!w.job)add(el('p','hint',w.role==='checker'?'Checker. Looks for mistakes and is told not to change anything.':'Builder. Does the work.'));const J=jobOf(w);if(J)add(el('p','hint',J.name+'. '+J.blurb));if(w.state==='working'&&w.steps?.length)add(el('p','','Right now: '+w.steps.at(-1).text));if(w.apart)add(el('p','hint','Working on their own copy, so they do not get in anybody\'s way.'));if(tally(w))add(el('p','hint','So far: '+tally(w)+'.'));if(w.stamp)add(el('p','hint',(w.tool==='tour'?'Tour':w.cover?'ChatGPT, for Claude':w.tool==='claude'?'Claude':'Codex')+' · '+ago(w.stamp)+(w.kind==='seen'?' · found in your existing chats':'')))
   if(w.state==='queued'&&w.why)add(el('p','',w.why))
   into=scr;{const L=picturesOf({id:'',workers:[w]},8,8),own=()=>{const c=M.screenOf(w);c.className='monitor';c.setAttribute('role','img');c.setAttribute('aria-label',w.name+"'s screen");return c};if(L.length){const f=photo(L[0]);f.querySelector('img').onerror=()=>f.replaceWith(own());add(f);album(L.slice(1))}else add(own())}
   into=change
   if(w.deployment)add(el('p','hint',w.deployment))
   if(w.branch&&w.state!=='working'&&w.state!=='queued'){const sort=()=>run({op:'untangle',id},r=>{M.note(r.note);ui.worker(id)});add(el('p','',w.clash?w.name+' and somebody else changed the same part. Nothing is lost. '+w.name+' can put the two together on their own copy, and then you bring it in.':'This was done on a separate copy, so nobody trod on each other. Bring it in when you are happy.'));btns(...(w.clash?[btn('Ask '+w.name+' to sort it out',sort,'go')]:[]),btn(w.clash?'Try bringing it in again':'Bring the changes in',()=>run({op:'merge',id},r=>{M.note(r.note);ui.worker(id)}).then(()=>{if(err.textContent&&M.findWorker(id)?.state!=='working')api.state().then(d=>{M.setData(d);if(page==='worker'&&arg===id&&!w.clash&&M.findWorker(id)?.clash){const t=err.textContent;ui.worker(id);err.textContent=t;into.append(err)}}).catch(()=>{})}),w.clash?'':'go'))}
   if(live()&&w.undo?.length&&w.state!=='working'&&w.state!=='queued'){add(el('h3','','Change your mind?'));const L=el('div','list');for(const u of [...w.undo].reverse())L.append(row(u.title,u.back?'Taken out '+ago(u.at)+'. Press to bring it back.':'Finished '+ago(u.at)+'. Press to put it back how it was.',u.back?'Bring it back':'Put it back',()=>confirm(u.back?'Bring these changes back into '+q.name+'?':'Put '+q.name+' back how it was before this job? Anything done since is kept, and you can bring this back later.')&&run({op:'undo',id,n:u.n},r=>{M.note(r.note);ui.worker(id)})));add(L);add(el('p','hint','This covers the files in the project. It cannot take back anything done outside it, such as something sent or put online.'))}
   into=said;const N=(w.notes||[]).slice(-6).reverse();add(el('h3','',N.length>1?'What they said':'Latest'));if(!N.length)add(el('p','hint','Nothing yet.'));N.forEach((t,i)=>{const d=el('div','said');if(i===0)d.append(el('small','','Most recent'));d.append(t);add(d)});into=job
   if(!live()){add(el('p','hint','On the tour nothing here is real.'));btns(btn('Use my real projects',async()=>{if(await M.goLive())ui.close();else ui.needServer()},'go'));return}
   if(w.state==='working'||w.state==='queued'){if(w.kind!=='seen')btns(btn(w.state==='queued'?'Cancel the job':'Stop work',()=>run({op:'stop',id},()=>ui.worker(id)),'bad'));else add(el('p','hint','This is running in its own window, so stop it there.'));return}
   if(q.id===G.home&&!w.notes?.length)add(el('p','','This room is the office itself. Whoever works here reads the handover notes first, so they can carry on building it.'))
   add(el('h3','',w.kind==='seen'?'Carry this on':w.notes?.length?'What next?':'Give them a job'));if(!G.tools[w.tool]){add(el('p','hint','I cannot start jobs with '+(w.tool==='claude'?'Claude Code':'Codex')+' because its command-line tool is not installed here.'));btns(btn('Set it up',()=>ui.setup(w.tool),'go'));if(w.kind!=='seen')btns(btn('Let them go',()=>confirm('Let '+w.name+' go? Your project files stay as they are.')&&run({op:'fire',id},()=>ui.close()),'bad'));return}
   const t=field('Tell them in your own words',draft,{area:true,hint:'Make the menu bigger on phones'}),m=dictate(t);if(J){const d=el('div','btns');for(const [a,b] of J.starters)d.append(btn(a,()=>{t.value=b;t.focus();t.selectionStart=t.selectionEnd=b.length},'small'));t.parentNode.before(el('p','hint','Pick one to start from, or write your own.'),d)}if(!q.folder&&w.kind!=='seen'){add(el('p','','First, where is '+q.name+' on your PC?'));ui.folder=field('Folder','',{hint:'C:\\Users\\you\\Documents\\My project'})}else ui.folder=null
   const e=w.role==='checker'&&!J||J&&J.power!=='build'?{checked:false,no:true}:tick('They can change files in the project',store.get('edit.'+id,store.get('edit',true))),c=(!J||J.power==='build')&&!e.no?tick('They can also run programs, for tests and builds',!!J):null;if(J&&J.power!=='build')add(el('p','hint',J.power==='test'?'They try things out and report back. They cannot change your project.':'They read, look things up and report back. They cannot change your project.'));if(J?.power==='test'&&G.mouse===false)add(el('p','err','The test mouse is not on this PC yet. Double-click "Add test mouse" in the Obskyra Studio folder first.'))
   const independent=w.role==='checker'&&!J?tick('Allow one independent tester to run programs. The checker stays read-only.',false):null
   if(!e.no){
    const grant=btn('Give write access',()=>{e.checked=true;sync();t.focus()},'small')
    const sync=()=>{grant.style.display=e.checked?'none':''}
    e.parentNode.after(grant);e.addEventListener('change',sync);sync()
   }
   const peers=G.projects.find(q=>q.workers.some(x=>x.id===id))?.workers.filter(x=>x.id!==id&&x.kind==='hired'&&!x.branch&&!['working','queued'].includes(x.state))||[]
   const collab=w.kind==='hired'&&!e.no?choice('Collaboration',[['','Solo'],['auto','Autonomous'],...peers.map(x=>[x.id,'Single review: '+x.name])],''):null
   let integrate
   if(collab){
    const settings=add(el('div','collab-settings'));integrate=tick('Automatically integrate after combined tests pass',false)
    settings.append(integrate.parentNode,el('p','hint','Delegates work, reuses or hires staff and retries as needed. Requires Git history and permission to edit. Provider allowances still apply.'))
    const syncCollab=()=>{settings.hidden=collab.value!=='auto'};collab.onchange=syncCollab;syncCollab()
   }
   btns(btn('Start work',async()=>{await m?.finish();if(collab?.value==='auto'){if(!e.checked)return M.note('Autonomous development requires permission to change files.');if(integrate.checked&&!c?.checked)return M.note('Allow programs before automatic integration.');run({op:'team',director:true,lead:id,project:q.id,actionId,task:t.value,tool:w.tool,builders:1,checkers:1,budget:null,parallel:null,hires:null,integrate:integrate.checked,run:!!c?.checked,folder:ui.folder?.value||''},r=>ui.board({id:r.project}));return}run({op:'run',id,independent:!!independent?.checked,reviewer:collab?.value,actionId,task:t.value,edit:e.checked,run:!!c?.checked,folder:ui.folder?.value||''},()=>{if(!e.no)store.set('edit.'+id,e.checked);ui.worker(id)})},'go'),...(m?[m]:[]))
   add(el('p','hint',(w.kind==='seen'?'They pick up a copy of this chat, so the original is left alone. ':'They remember what they did before. ')+(w.tool==='claude'&&G.out?.claude&&!G.out.codex&&G.setup?.cover!==false&&linkOf('codex')==='ready'?'Claude has run out, so ChatGPT does this one.':'Jobs use your '+(w.tool==='claude'?'Claude':'Codex')+' allowance.')))
   if(w.kind!=='seen'){if(J)ui.brief(J);btns(btn(J?'Change their job':'Give them a job title',()=>{show('hire',q.id);ui.pickJob('What should '+w.name+' do?','They keep what they remember.',k=>k.startsWith('team-')?M.note('Hire someone new for team jobs'):run({op:'job',id,job:k},()=>ui.worker(id)),()=>ui.worker(id))}))}
   btns(btn(w.kind==='seen'?'Hide this desk':'Let them go',()=>confirm(w.kind==='seen'?'Hide this desk? The chat itself is not touched.':'Let '+w.name+' go? Your project files stay as they are.')&&run({op:'fire',id},()=>ui.close()),'bad'))
  },
  launch(q){
   if(!live())return M.note('On the tour there is nothing real to open')
   if(!q.launch)return ui.setLaunch(q)
   if(/^https?:/i.test(q.launch)){const L=$('launch');M.unlock();L.querySelector('h2').textContent=q.name;L.querySelector('iframe').src=q.launch;L.querySelector('a').href=q.launch;L.querySelector('.edit').onclick=()=>{ui.close();ui.setLaunch(q)};L.hidden=false}
   else run({op:'launch',project:q.id},()=>M.note('Opening '+q.name+' on your PC'))
  },
  setLaunch(q){show('setlaunch',q.id);add(el('h2','',q.name+' screen'));add(el('p','','What should open when you use the wall screen? Give me a web address, or a file on your PC such as a game or a page.'));const i=field('Address or file',q.launch,{hint:'https://example.com'});const f=field('Project folder',q.folder,{hint:'C:\\Users\\you\\Documents\\My project'});btns(btn('Save',()=>run({op:'edit',project:q.id,launch:i.value,folder:f.value},()=>{ui.close();M.note('Saved')}),'go'))},
  meeting(){
   show('meeting');add(el('h2','','Meeting room'))
   if(!G.meeting){add(el('p','','Who do you want to see? Four seats.'));for(const q of G.projects){const L=el('div','list');for(let i=0;i<q.workers.length;i+=4){const g=q.workers.slice(i,i+4);L.append(row(q.name,g.map(w=>w.name).join(', '),g.length+' people',()=>{M.callMeeting(q,g.map(w=>w.id));setTimeout(()=>ui.meeting(),420)}))}add(L)}return}
   const m=G.meeting,q=G.projects.find(p=>p.id===m.project.id),W=m.ids.map(M.findWorker).filter(Boolean)
   btns(btn('End the meeting',()=>{M.endMeeting();ui.close()},'bad'))
   if(!q)return
   add(el('h3','',q.name+' · '+W.map(w=>w.name).join(', ')))
   const topic=field('What needs deciding?',m.topic,{max:400,hint:'Pick a problem below or enter a question'})
   topic.oninput=()=>{m.topic=topic.value;m.reply='';quote.textContent=''}
   const quote=add(el('p','hint',m.reply||''))
   const problems=[...(q.issues||[]).filter(i=>!i.closed),...q.workers.filter(w=>w.state==='stuck'||w.clash).map(w=>({text:w.name+' — '+(w.why||w.notes?.at(-1)||w.title)}))]
   for(const i of problems){
    add(el('p','said',i.text))
    const actions=btns(btn('Discuss',()=>{topic.value=i.text.slice(0,400);topic.oninput();topic.focus()}))
    if(i.ownerId){
     const owner=q.workers.find(w=>w.id===i.ownerId)
     add(el('p','hint',owner?'Assigned to '+owner.name:i.owner+' has left this project. Choose a new owner.'))
     const others=q.workers.filter(w=>w.kind!=='seen'&&w.id!==i.ownerId)
     if(others.length){
      const target=choice('Transfer to',[['','Choose a worker'],...others.map(w=>[w.id,w.name])],'')
      const transfer=btn('Transfer action',()=>run({op:'transfer_action',project:q.id,id:i.id,previous:i.ownerId,owner:target.value},()=>ui.meeting()))
      transfer.disabled=true
      target.onchange=()=>{transfer.disabled=!target.value}
      btns(transfer)
     }else add(el('p','hint','Hire another worker in this project to transfer this action.'))
     if(owner&&!['working','queued'].includes(owner.state))actions.append(btn('Draft job for '+owner.name,()=>{
      const current=G.projects.find(p=>p.id===q.id)
      if(!current?.issues?.some(x=>x.id===i.id&&!x.closed&&x.ownerId===owner.id))return M.note('Reopen the room to refresh this action.')
      ui.worker(owner.id,i.text,i.id)
     }))
     actions.append(btn('Mark resolved',()=>run({op:'issue_status',project:q.id,id:i.id,closed:true},()=>ui.meeting())))
    }
   }
   const ready=W.filter(w=>!live()||(!['working','queued'].includes(w.state)&&w.talk!==false&&G.tools[w.tool]))
   const who=choice('Ask one person at a time',ready.map(w=>[w.id,w.name]),ready[0]?.id)
   add(el('p','hint',live()?(ready.length?'Each question uses one AI reply. Saving a decision uses none.':'Nobody is free with a previous job to discuss.'):'Tour only · sample answers, no jobs or decisions saved.'))
   const box=el('div'),status=el('p','hint'),buttons=btns()
   add(status,box)
   const showReply=a=>{
    const c=el('div','said')
    c.append(el('small','',a.name+' · '+a.topic),el('p','',a.text),btn('Challenge this reply',()=>{
     topic.value=m.topic=a.topic;quote.textContent=m.reply=(a.name+' — '+a.text).slice(0,900)
     who.value=ready.find(w=>w.id!==a.id)?.id||a.id;who.focus()
    }))
    box.append(c)
   }
   m.responses??=[]
   m.responses.forEach(showReply)
   ui.answers=()=>{
    for(const w of m.ids.map(M.findWorker)){
     const r=m.pending?.[w?.id],a=w?.answer
     if(!r||a?.ticket!==r.ticket)continue
     delete m.pending[w.id]
     const item={name:w.name,id:w.id,topic:r.topic,text:a.text}
     m.responses.push(item);showReply(item);status.textContent=''
     M.speakInTurn(w.id,(a.say||a.text).slice(0,220))
    }
   }
   ui.answers()
   for(const k of ['blockers','review','challenge','progress']){
    const b=btn(QUESTIONS[k][0],()=>{
     const id=who.value,t=topic.value.trim()
     if(!t)return topic.focus()
     if(m.reply&&k!=='challenge')return status.textContent='Press Challenge or edit the topic to clear the quote.'
     if(!live())return showReply({name:M.findWorker(id).name,id,topic:t,text:M.next(TOURTALK[k])})
     m.pending??={}
     if(m.pending[id])return status.textContent='Already waiting for this person.'
     run({op:'meeting',project:q.id,ids:[id],topic:t,kind:k,reply:m.reply},r=>{
      status.textContent=r.asked?'Waiting for a reply…':'Unavailable. Choose another person.'
      if(r.asked)m.pending[id]={topic:t,ticket:r.ticket}
      if(G.meeting===m)ui.answers()
     })
    })
    b.disabled=!ready.length;buttons.append(b)
   }
   add(el('h3','','Record the decision'))
   const owners=q.workers.filter(w=>w.kind!=='seen')
   const decision=field('Next step',m.decision,{max:400}),reason=field('Why this choice over the alternatives?',m.reason,{max:400}),check=field('How will we know it worked?',m.check,{max:400})
   const owner=choice('Responsible person',owners.map(w=>[w.id,w.name]),m.owner||owners[0]?.id)
   for(const [key,input] of Object.entries({decision,reason,check,owner}))input.oninput=()=>m[key]=input.value
   if(live()&&owners.length){
    add(el('p','hint','Open actions hold up release review. Draft the job after saving and click Start work when ready.'))
    btns(btn('Save action',()=>run({op:'meeting_action',project:q.id,topic:topic.value,decision:decision.value,reason:reason.value,check:check.value,owner:owner.value},()=>{
     Object.assign(m,{topic:'',decision:'',reason:'',check:'',reply:''});ui.meeting()
    }),'go'))
   }else if(live())add(el('p','hint','Hire someone in this project to own the action.'))
   if(live())for(const w of W)aiDetails(w,true)
  },
  thought(t,ask){const e=$('thought');e.hidden=!t;e.classList.toggle('ask',!!ask);e.textContent=t||'';if(ask){const w=el('div','choice');for(const [k,label,fn] of ask){const b=el('button','',label);if(k&&!touch){const q=el('kbd','',k);b.prepend(q)}b.onclick=ev=>{ev.stopPropagation();fn()};w.append(b)}e.append(w)}},
  dash(t,help){const e=$('dash');e.hidden=!t;if(!t)return;if(e.dataset.t!==t+help){e.dataset.t=t+help;e.textContent='';e.append(el('b','',t));if(help&&!touch)e.append(el('span','',help))}},
  warning(n,why){const p=$('paper');p.hidden=!n;if(n){p.textContent='';if(GRIM)return p.append(el('h2','','Certificate of excellence'),el('p','',why||'For keeping spirits low and output high.'),el('p','','Signed, Ms Okafor, Human Resources'),el('strong','','Boss of the month × '+n));p.append(el('h2','','Written warning'),el('p','',why||'For hitting members of staff during working hours.'),el('p','','Signed, Ms Okafor, Human Resources'),el('strong','','Warning no. '+n))}}
 }
 return ui
}
function mix(c){const n=parseInt(c.slice(1),16),f=v=>Math.round(v*.62);return `rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`}
