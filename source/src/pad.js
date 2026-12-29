// A game controller, if there is one plugged in. Read once a frame.
const B={a:0,b:1,x:2,y:3,lb:4,rb:5,lt:6,rt:7,view:8,start:9,l3:10,up:12,down:13,left:14,right:15}
let was={};export const pad={on:false,used:false,lx:0,ly:0,rx:0,ry:0,lt:0,rt:0,hit:{},let:{},down:{}}
const dead=v=>Math.abs(v)<.16?0:Math.sign(v)*(Math.abs(v)-.16)/.84
export function readPad(){
 let g=null;try{for(const q of navigator.getGamepads?.()||[])if(q?.connected&&q.buttons.length>=8){g=q;if(q.mapping==='standard')break}}catch{}
 pad.on=!!g;pad.hit={};pad.let={};if(!g){pad.lx=pad.ly=pad.rx=pad.ry=pad.lt=pad.rt=0;pad.down={};was={};return pad}
 pad.lx=dead(g.axes[0]||0);pad.ly=dead(g.axes[1]||0);pad.rx=dead(g.axes[2]||0);pad.ry=dead(g.axes[3]||0);pad.lt=g.buttons[6]?.value||0;pad.rt=g.buttons[7]?.value||0
 const d={};for(const k in B){d[k]=(g.buttons[B[k]]?.value||0)>.35||!!g.buttons[B[k]]?.pressed;if(d[k]&&!was[k])pad.hit[k]=true;if(!d[k]&&was[k])pad.let[k]=true}was=pad.down=d
 if(Object.keys(pad.hit).length||pad.lx||pad.ly||pad.rx||pad.ry)pad.used=true;return pad
}
