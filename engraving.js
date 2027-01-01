// Engraved lettering on the case side, inner ring, crown cap and caseback centre.
// The caseback ring lettering is backArt() in watchparts.js, which uses the font and ink from here.
import * as T from 'three'
import {CROWN,METALS,isLight} from './watchparts.js'
const tau=Math.PI*2
const FONTS={Block:['600','Arial, sans-serif'],Serif:['600','Georgia, serif'],Script:['italic 500','"Segoe Script", "Snell Roundhand", "Brush Script MT", cursive']}
export const engraveFont=(d,size)=>{let [w,f]=FONTS[d.engraveFont];return w+' '+size+'px '+f}
export const engraveInk=d=>({Gold:'#c9973f',Red:'#a8231c',White:'#eceae4'})[d.engraveFill]||(isLight('#'+METALS[d.caseMetal][0].toString(16).padStart(6,'0'))?d.engraveFill==='Bare'?'#3a3c4078':'#1b1c1ee0':d.engraveFill==='Bare'?'#f2f4f670':'#d5d7dae0')
// Cut letters: a lit lower edge, a shaded upper edge, then the fill between them.
function cut(g,d,text,x,y,lip){
 g.fillStyle='#ffffff8c';g.fillText(text,x+lip,y+lip);g.fillStyle='#0000008c';g.fillText(text,x-lip,y-lip);g.fillStyle=engraveInk(d);g.fillText(text,x,y)}
// A curved label. at(u,v) places it, with u running left to right and v bottom to top as you read it.
function patch(at,n){
 let pos=[],uv=[],idx=[]
 for(let i=0;i<=n;i++)for(let v of [0,1]){pos.push(...at(i/n,v));uv.push(i/n,v)}
 for(let i=0;i<n;i++){let k=i*2;idx.push(k,k+2,k+1,k+1,k+2,k+3)}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
// Draws in millimetres, centred, on a label wide by high mm.
function label(kit,id,text,wide,high,size,N,at,steps,repeat){
 let {d,mesh,mat,printed}=kit
 let map=printed('engrave-'+id,[text,wide,high,size,d.engraveFont,d.engraveFill,d.caseMetal],g=>{
  g.scale(2/wide,2/high);g.textAlign='center';g.textBaseline='middle';g.font=engraveFont(d,size)
  let w=g.measureText(text).width,room=wide*.96;if(w>room)g.scale(room/w,room/w);cut(g,d,text,0,0,size*.022)},N)
 if(repeat){map.wrapS=T.RepeatWrapping;map.repeat.set(repeat,1)}
 let o=mesh(patch(at,steps),mat(0xffffff,.3,.55,{map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));o.castShadow=false;o.userData.solid=true;return o}
export function engrave(kit){
 let {d,a,top,face,sideX}=kit,size=d.engraveSize
 // Opposite the crown, so a left-hand crown moves the lettering to 3 o'clock.
 if(d.sideText){
  let wide=18,high=3.6,mid=(kit.mid[0]+kit.mid[1])/2-.05,s=Math.abs(CROWN[d.crownAt])>90?1:-1
  label(kit,'side',d.sideText,wide,high,1.9*size,2048,(u,v)=>{let y=s*(u-.5)*wide;return [s*(sideX(Math.abs(y))+.04),y,mid+(v-.5)*high]},48)}
 if(d.ringText){
  // Repeats around the ring, starting at 12 o'clock.
  let tall=.95*Math.min(size,1.25),round=tau*(a-.3),text=d.ringText.toUpperCase(),n=Math.max(1,Math.round(round/((text.length+2)*tall*.82))),wide=round/n
  label(kit,'ring',text,wide,1.5,tall,1024,(u,v)=>{let q=(u-.5/n)*tau,R=a-.5+.62*(.03+1.5*v)/kit.rise*.62-.04;return [R*Math.sin(q),R*Math.cos(q),face+.03+1.5*v]},240,n)}
 if(d.backCenter&&d.back==='Solid'){
  let wide=19,high=3.4,z=-top+.09,y=-4.6
  label(kit,'centre',d.backCenter,wide,high,1.7*size,2048,(u,v)=>[(.5-u)*wide,y+(v-.5)*high,z],1)}
}
// Called inside the crown group, where x points out of the case.
export function engraveCrown(kit,x,z,k){
 let {d}=kit,wide=5*k
 label(kit,'crown',d.crownText,wide,wide,Math.min(3.1,2.6*d.engraveSize)*k,512,(u,v)=>[x,(u-.5)*wide,z+(v-.5)*wide],1)}
