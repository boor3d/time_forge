// Print artwork for the dial and bezel maker. Lettering is traced from this computer's own fonts into plain outlines,
// so a supplier sees the same letters without having the font. Needs a browser.
import {bezelPrint,dialPrint} from './plan.js'
import {parts,stack,trace} from './construct.js'
import {circle} from './step.js'
const EM=300,n=v=>+v.toFixed(2)
// Douglas-Peucker: drops points that lie within `tol` of the line between their neighbours.
function simplify(p,tol){
 const keep=new Uint8Array(p.length),todo=[[0,p.length-1]];keep[0]=keep[p.length-1]=1
 while(todo.length){const [a,b]=todo.pop(),[x0,y0]=p[a],dx=p[b][0]-x0,dy=p[b][1]-y0,L=Math.hypot(dx,dy);let far=tol,at=0
  for(let i=a+1;i<b;i++){const q=L<1e-9?Math.hypot(p[i][0]-x0,p[i][1]-y0):Math.abs((p[i][0]-x0)*dy-(p[i][1]-y0)*dx)/L;if(q>far){far=q;at=i}}
  if(at){keep[at]=1;todo.push([a,at],[at,b])}}
 return p.filter((_,i)=>keep[i])}
// Closed outlines where the ink covers half a pixel, found with marching squares and placed between pixels.
export function contours(alpha,w,h,level=128){
 const at=(x,y)=>x<0||y<0||x>=w||y>=h?0:alpha[y*w+x],next=new Map(),point=new Map(),id=(x,y,v)=>(y+1)*(w+2)*2+(x+1)*2+v
 const edge=(x,y,v)=>{const k=id(x,y,v);if(!point.has(k)){const a=at(x,y),b=v?at(x,y+1):at(x+1,y),t=(level-a)/(b-a);point.set(k,v?[x,y+t]:[x+t,y])}return k}
 for(let y=-1;y<h;y++)for(let x=-1;x<w;x++){
  const c=(at(x,y)>=level)|(at(x+1,y)>=level)<<1|(at(x+1,y+1)>=level)<<2|(at(x,y+1)>=level)<<3;if(!c||c===15)continue
  const T=()=>edge(x,y,0),B=()=>edge(x,y+1,0),L=()=>edge(x,y,1),R=()=>edge(x+1,y,1),go=(a,b)=>next.set(a,b)
  // Ink stays on the right of every step, so each edge is left exactly once.
  ;({1:()=>go(L(),T()),2:()=>go(T(),R()),3:()=>go(L(),R()),4:()=>go(R(),B()),5:()=>{go(L(),T());go(R(),B())},6:()=>go(T(),B()),7:()=>go(L(),B()),8:()=>go(B(),L()),9:()=>go(B(),T()),10:()=>{go(T(),R());go(B(),L())},11:()=>go(B(),R()),12:()=>go(R(),L()),13:()=>go(R(),T()),14:()=>go(T(),L())})[c]()}
 const loops=[];while(next.size){let k=next.keys().next().value,loop=[];while(next.has(k)){loop.push(point.get(k));const q=next.get(k);next.delete(k);k=q}if(loop.length>3)loops.push(loop)}
 return loops}
function letters(text,font){
 const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});g.font=font;const wide=g.measureText(text).width
 c.width=Math.ceil(wide)+80;c.height=EM*2;g.font=font;g.fillText(text,40,EM*1.4)
 const px=g.getImageData(0,0,c.width,c.height).data,alpha=new Uint8Array(c.width*c.height);for(let i=0;i<alpha.length;i++)alpha[i]=px[i*4+3]
 return contours(alpha,c.width,c.height).map(p=>'M'+simplify([...p,p[0]],.3).slice(0,-1).map(([x,y])=>n(x-40-wide/2)+' '+n(y-EM*1.4)).join('L')+'Z').join('')}
function outlined(svg){
 const doc=new DOMParser().parseFromString(svg,'image/svg+xml')
 for(const t of [...doc.querySelectorAll('text')]){
  const a=k=>t.getAttribute(k),p=doc.createElementNS('http://www.w3.org/2000/svg','path'),family=/font-family:([^;"]+)/.exec(a('style')||'')?.[1]||a('font-family')
  if(!t.textContent.trim()){t.remove();continue}
  p.setAttribute('d',letters(t.textContent,(a('font-weight')||'normal')+' '+EM+'px '+family));p.setAttribute('fill',a('fill'));p.setAttribute('fill-rule','evenodd')
  p.setAttribute('transform',`translate(${a('x')} ${a('y')}) scale(${a('font-size')/EM})`);t.replaceWith(p)}
 return new XMLSerializer().serializeToString(doc)}
const sheet=(size,title,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${size}mm" height="${size}mm" viewBox="${-size/2} ${-size/2} ${size} ${size}"><title>${title}</title>${body}</svg>`
// Dial print on its own layer, over thin guides for the edge, the holes and every applied marker.
export function dialArtwork(d){
 const s=stack(d),list=parts(d),dial=list.find(p=>p.name==='Dial'),flat=([x,y])=>[x,-y]
 const place=u=>{const [c,q]=u.x||[1,0],[x,y]=u.at||[0,0];return ([a,b])=>[x+a*c-b*q,-(y+a*q+b*c)]}
 const marks=list.filter(p=>p.group==='Dial'&&p!==dial).flatMap(p=>p.uses.flatMap(u=>(p.plate?[p.plate.outer,...p.plate.holes]:[circle([0,0],Math.max(...p.turned.segs.map(g=>g.to[0])))]).map(q=>trace(q,place(u)))))
 return outlined(sheet(Math.ceil(2*s.a+4),'Dial print, 1:1 in mm',`<g id="guides-do-not-print" fill="none" stroke="#00a0e0" stroke-width=".03"><path d="${[dial.plate.outer,...dial.plate.holes].map(q=>trace(q,flat)).join('')}"/><path d="${marks.join('')}"/></g><g id="print">${dialPrint(d)}</g>`))}
export const bezelArtwork=d=>outlined(sheet(Math.ceil(d.D+4),'Bezel scale, 1:1 in mm',bezelPrint(d)))
