// Where the office gets its staff from: the local server, or the built-in tour.
const day=Date.now()/1000
const w=(id,name,sex,title,state,note,ago=600)=>({id,name,sex,tool:'tour',title,state,task:title,notes:[note],stamp:day-ago,shot:0,say:''})
export const TOUR={tools:{},projects:[
 {id:'t1',name:'Tunebox',folder:'',launch:'',workers:[w('a','Marcus','m','Album library','working','Sorting out the album view.'),w('b','Priya','f','Now playing','done','The player bar is finished.',172800),w('c','Danny','m','Search','working','Building the search box.'),w('d','Hannah','f','Downloads','stuck','I need a test phone before I can go any further.')]},
 {id:'t2',name:'Arcade',folder:'',launch:'',workers:[w('e','Owen','m','Controller support','working','Testing the pads.'),w('f','Grace','f','Save games','done','Saves are working on this one.',259200),w('g','Theo','m','Box art','working','Matching covers to games.'),w('h','Zoe','f','Loading times','working','Measuring how long each game takes to start.'),w('i','Ravi','m','Leaderboards','idle','Nothing to do yet.'),w('j','Nadia','f','Touch buttons','ready','Buttons have been moved and resized.')]},
 {id:'t3',name:'Film Night',folder:'',launch:'',workers:[w('k','Callum','m','TV guide','working','Filling in the evening schedule.'),w('l','Ellie','f','Subtitles','idle','Nothing to do yet.'),w('m','Jonah','m','Resume playback','stuck','It forgets the position after a restart. Looking into it.')]}]}
export const api={
 async state(){const r=await fetch('state',{cache:'no-store'});if(!r.ok)throw Error('Office server said '+r.status);return r.json()},
 async jobs(){const r=await fetch('jobs',{cache:'no-store'});return r.ok?r.json():[]},
 async act(body){const r=await fetch('action',{method:'POST',headers:{'Content-Type':'application/json','X-Office':'1'},body:JSON.stringify(body)});const j=await r.json().catch(()=>({error:'No answer from the office server'}));if(!r.ok||j.error)throw Error(j.error||'That did not work');return j}}
export const LABEL={working:'Working',ready:'Ready to look at',stuck:'Needs you',idle:'Free',queued:'Waiting in line',stopped:'Stopped',done:'Finished'}
export const TINT={working:'#5fb4ff',ready:'#5fd19a',stuck:'#ff8a5c',idle:'#b4bfce',queued:'#ffcf70',stopped:'#b4bfce',done:'#b4bfce'}
export function ago(s){if(!s)return '';const d=Date.now()/1000-s;return d<90?'just now':d<5400?Math.round(d/60)+' min ago':d<129600?Math.round(d/3600)+' h ago':Math.round(d/86400)+' days ago'}
