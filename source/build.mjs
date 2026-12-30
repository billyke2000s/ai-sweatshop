// Rebuilds index.html and office.js in the folder above.  npm install, then: node build.mjs
import path from 'node:path'
import {createRequire} from 'node:module'
import {build as bundle,buildSync} from 'esbuild';import {readFileSync as r,writeFileSync as w} from 'fs'
const f=p=>r(new URL('./node_modules/@fontsource/'+p,import.meta.url)).toString('base64'),here=p=>new URL(p,import.meta.url)
const build=Date.now().toString(36)
const options={entryPoints:[here('./src/main.js').pathname.replace(/^\/([A-Z]:)/,'$1').replaceAll('%20',' ')],bundle:true,format:'iife',minify:true,define:{BUILD:JSON.stringify(build)},target:'es2022',outfile:here('../office.js').pathname.replace(/^\/([A-Z]:)/,'$1').replaceAll('%20',' ')}
try{
 buildSync({...options,logLevel:'silent'})
}catch(error){
 // Restricted Windows workers can read the project but cannot list its ancestors.
 if(!error.errors?.some(e=>e.text.includes('Access is denied')))throw error
 const req=createRequire(import.meta.url)
 const result=await bundle({...options,write:false,plugins:[{name:'local',setup(b){
  b.onResolve({filter:/.*/},a=>({namespace:'local',path:a.path==='three'?req.resolve('three').replace('three.cjs','three.module.js'):a.path.startsWith('.')?path.resolve(path.dirname(a.importer),a.path):req.resolve(a.path)}))
  b.onLoad({filter:/.*/,namespace:'local'},a=>({contents:r(a.path,'utf8'),loader:'js'}))
 }}]})
 w(options.outfile,result.outputFiles[0].contents)
}

const css=[['Barlow',400,'barlow/files/barlow-latin-400-normal.woff2'],['Barlow',600,'barlow/files/barlow-latin-600-normal.woff2'],['"Barlow Condensed"',600,'barlow-condensed/files/barlow-condensed-latin-600-normal.woff2']].map(([n,k,p])=>`@font-face{font-family:${n};font-weight:${k};font-display:block;src:url(data:font/woff2;base64,${f(p)}) format('woff2')}`).join('')
w(here('../index.html'),r(here('./src/index.html'),'utf8').replace('/*CSS*/',()=>css+r(here('./src/style.css'),'utf8')))

w(here('../build-id.txt'),build)
