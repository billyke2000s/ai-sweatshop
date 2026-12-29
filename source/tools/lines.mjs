// Lists every fixed line somebody can say, in both looks, for voices.py to record.  node lines.mjs > lines.json
// All of them live in src/lines.js and src/nick.js. Lines with {something} in are left out: the live voice says those.
import {readFileSync} from 'fs';import {easy} from '../src/easy.js'
const out={boss:new Set,hr:new Set,staff:new Set},flat=x=>typeof x==='string'?[x]:Object.values(x).flatMap(flat)
let all=0
for(const grim of [true,false])for(const f of ['nick.js','lines.js']){
 const t=readFileSync(new URL('../src/'+f,import.meta.url),'utf8').replace(/^import \{GRIM\}.*$/m,'const GRIM='+grim)
 for(const [n,v] of Object.entries(await import('data:text/javascript;base64,'+Buffer.from(t).toString('base64')))){
  const who=/^HR/.test(n)||n==='RUNOVER'?'hr':f==='lines.js'||/^(HAS_SEEN|WORN|TAKEN)$/.test(n)?'staff':'boss'
  for(const l of flat(v))if(!/\{\w\}/.test(l))out[who].add(easy(l))
 }}
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k,v])=>[k,[...v]])),null,1))
