// Rebuilds index.html and office.js in the folder above.  npm install, then: node build.mjs
import {buildSync} from 'esbuild';import {readFileSync as r,writeFileSync as w} from 'fs'
const f=p=>r(new URL('./node_modules/@fontsource/'+p,import.meta.url)).toString('base64'),here=p=>new URL(p,import.meta.url)
buildSync({entryPoints:[here('./src/main.js').pathname.replace(/^\/([A-Z]:)/,'$1').replaceAll('%20',' ')],bundle:true,format:'iife',minify:true,define:{BUILD:JSON.stringify(Date.now().toString(36))},target:'es2022',outfile:here('../office.js').pathname.replace(/^\/([A-Z]:)/,'$1').replaceAll('%20',' ')})
const css=[['Barlow',400,'barlow/files/barlow-latin-400-normal.woff2'],['Barlow',600,'barlow/files/barlow-latin-600-normal.woff2'],['"Barlow Condensed"',600,'barlow-condensed/files/barlow-condensed-latin-600-normal.woff2']].map(([n,k,p])=>`@font-face{font-family:${n};font-weight:${k};font-display:block;src:url(data:font/woff2;base64,${f(p)}) format('woff2')}`).join('')
w(here('../index.html'),r(here('./src/index.html'),'utf8').replace('/*CSS*/',()=>css+r(here('./src/style.css'),'utf8')))
