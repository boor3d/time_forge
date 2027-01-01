// 2D elevations as SVG markup, in mm with y down. Text from the design is escaped before it reaches the page.
import {METALS,ROMAN,CROWN,TACHY,spaced,isLight,dialHex,bezelHex,accentHex,printHex,datePos,secondReach,subdialsAt,skipMarker,pusherAngle} from './watchparts.js'
import {movement as chosen} from './movements.js'
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const hex=n=>'#'+n.toString(16).padStart(6,'0')
const C=(x,y,r,f,s='none',w=.1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`
const R=(x,y,w,h,f,r=0,s='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${s}/>`
const G=(t,s)=>`<g transform="${t}">${s}</g>`
const P=(d,f,s='none',w=.1)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`
const T=(x,y,t,z=1.3,c='#99daca',x2='')=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="${z}" font-family="Arial" fill="${c}" ${x2}>${esc(t)}</text>`
const A=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const line=(x,y,u,v)=>`<path stroke="#77c1ae" stroke-width=".08" fill="none" d="M${x} ${y}L${u} ${v}"/>`
const fitted=(t,size,room)=>Math.min(size,room/Math.max(1,t.length)/.62)
function gradient(id,name){
 let [satin,shine]=METALS[name].map(hex)
 return `<linearGradient id="${id}"><stop stop-color="${satin}"/><stop offset=".23" stop-color="${shine}"/><stop offset=".5" stop-color="${satin}"/><stop offset=".85" stop-color="${satin}" stop-opacity=".75"/><stop offset="1" stop-color="${shine}"/></linearGradient>`}
export const defs=d=>'<defs>'+gradient('steel',d.caseMetal)+gradient('trim',d.handMetal)+'</defs>'
const M='url(#steel)',H='url(#trim)'
function strap(d){
 let w=d.W/2,b=d.band,woven=b==='NATO',soft=b==='Rubber'||b==='Leather'||woven,end=w-d.taper*.25
 let body=P(`M${-w} 16H${w}L${end} 34H${-end}Z`,b==='Mesh'?M:soft?d.strapColor:M)
 if(b==='Mesh')return body+A(17,i=>A(12,k=>line(-w+.8+k*(d.W-2)/12,17+i,-w+1.7+k*(d.W-2)/12,17.6+i)))
 if(b==='Rubber')return body+A(2,i=>R((i?1:-1)*w*.62-.3,16,.6,18,'#0005'))
 if(b==='Leather')return body+A(2,i=>`<path d="M${(i?1:-1)*(w-1.2)} 17L${(i?1:-1)*(end-1.2)} 34" stroke="${d.stitchColor}" stroke-width=".3" stroke-dasharray="1.3 .7"/>`)
 if(woven)return body+A(2,i=>R((i?.18:-.42)*w,16,.24*w,18,d.stitchColor))
 let cols=b==='Jubilee'?[[-w+.3,w*.44],[-w*.5,w*.32],[-w*.16,w*.32],[w*.18,w*.32],[w*.56-.3,w*.44]]:[[-w+.3,w*.5],[-w*.46,w*.92],[w*.5-.3,w*.5]]
 return body+cols.map(([x,q],c)=>A(b==='Jubilee'&&c%4?7:4,i=>R(x,(b==='Jubilee'&&c%4?16+i*2.55:16+i*5),q,b==='Jubilee'&&c%4?2.4:4.85,M,.4,'stroke="#0007" stroke-width=".12"'))).join('')}
function crown(d){
 let r=d.D/2,R2=d.crownD/2,n=Math.round(d.crownD*1.4)
 return (d.guards==='On'?[-1,1].map(s=>R(r-3,s*(R2+2.4)-2,5,4,M,1)).join(''):'')+R(r-1,-R2,d.crownL+1,2*R2,M,.6)+A(n,i=>R(r+.2,-R2+.4+i*(2*R2-.8)/n,d.crownL-.5,.18,'#0006'))+
 (d.pushers==='On'?[-1,1].map(s=>G(`rotate(${s*pusherAngle(d)})`,R(r-1,-1.25,3,2.5,M)+R(r+1.8,-1.75,1.7,3.5,M,.4))).join(''):'')}
export function bezelPrint(d){
 let r=d.D/2,a=d.aperture/2;return bezel({...d}).replaceAll(M,'#d5d9dc')+C(0,0,a,'#fff','#888',.05)}
function bezel(d){
 let r=d.D/2,a=d.aperture/2,b=(r-.6+a)/2,band=r-.6-a,color=bezelHex(d),type=d.bezelType,ink=isLight(color)?'#14181d':'#fffbee',z=Math.min(1.9,band*.5)
 if(type==='Smooth')return C(0,0,r,M)+C(0,0,(r+a)/2,'none','#fff5',.3)
 if(type==='Fluted')return C(0,0,r,M)+A(90,i=>G(`rotate(${i*4})`,P(`M-.35 ${-r+.4}H.35L0 ${-a-.5}Z`,'#0004')))
 let s=C(0,0,r,M)+C(0,0,r-.6,color)
 if(type!=='Tachymeter')s+=A(120,i=>G(`rotate(${i*3})`,R(-.08,-r,.16,.46,'#57616b')))
 let pip=P(`M-1 ${-r+.9}h2L0 ${-a-.4}Z`,ink)
 if(type==='GMT'){let q=r-.6;s+=P(`M${-q} 0A${q} ${q} 0 0 0 ${q} 0Z`,d.bezelColor2);if(isLight(color)!==isLight(d.bezelColor2))ink='#fffbee'
  return s+A(24,i=>G(`rotate(${i*15})`,!i?P(`M-1 ${-r+.9}h2L0 ${-a-.4}Z`,ink):i%2?C(0,-b,.22,ink):T(0,-b+z*.35,i,z,ink,'font-weight="bold"')))}
 if(type==='Tachymeter')return s+TACHY.map(v=>G(`rotate(${21600/v})`,R(-.1,-r+.75,.2,band*.16,ink)+T(0,-b+z*.45,v,z*.8,ink))).join('')+G('rotate(20)',T(0,-b+z*.2,'TACHY',z*.5,ink))
 return s+A(60,i=>G(`rotate(${6*i})`,i%10?R(-.08,-r+.95,.16,band*(i%5?.12:.34),ink):i?T(0,-b+z*.35,i,z,ink):pip))}
// Everything printed on the dial: track, sub-dial scales and lettering.
export function dialPrint(d){
 let a=d.aperture/2,ink=printHex(d),low=d.subdials!=='None',s=''
 if(d.track!=='None')s+=A(60,i=>G(`rotate(${i*6})`,R(-.06,-a+.5,.12,i%5?.55:.9,ink)))
 if(d.track==='Railroad')s+=C(0,0,a-.5,'none',ink,.06)+C(0,0,a-1.05,'none',ink,.06)
 for(let [x,y,q] of subdialsAt(d))s+=G(`translate(${x} ${-y})`,C(0,0,q,'none',ink,.1)+A(60,i=>G(`rotate(${i*6})`,R(-.03,-q+.1,.06,i%5?.2:.5,ink)))+
  (d.subdials==='Chronograph'?(x>0?[30,10,20]:y<0?[12,3,6,9]:[60,15,30,45]).map((v,i,l)=>T(Math.sin(i*2*Math.PI/l.length)*q*.66,-Math.cos(i*2*Math.PI/l.length)*q*.66+.017*a,v,.046*a,ink,'font-weight="bold"')).join(''):''))
 let l1=spaced(d.line1),l2=spaced(d.line2)
 s+=T(0,-(low?.43:.39)*a,d.brandText,fitted(d.brandText,.155*a,.86*a),ink,'font-weight="bold" style="font-family:Georgia,serif"')
 s+=T(0,(low?-.335:.438)*a,l1,fitted(l1,(low?.052:.066)*a,(low?.6:.9)*a),d.line1Color,'font-weight="bold"')+T(0,(low?-.255:.532)*a,l2,fitted(l2,(low?.045:.055)*a,(low?.5:.9)*a),ink)
 return s}
export function face(d){
 let a=d.aperture/2,lume=d.lumeColor,red=accentHex(d),m=d.markerSize,s=C(0,0,a,dialHex(d),M,.38)+subdialsAt(d).map(([x,y,q])=>C(x,-y,q,'#0003')).join('')+dialPrint(d)
 s+=A(12,i=>{
  if(skipMarker(d,i))return ''
  let u=i*Math.PI/6,style=d.marker
  if(style==='Roman')return G(`rotate(${i*30})`,T(0,-a+3+.75*m,ROMAN[i],2.1*m,H,'font-weight="bold"'))
  if(style==='Arabic'||style==='3-6-9'&&i&&i%3===0)return T(Math.sin(u)*(a-3.3),-Math.cos(u)*(a-3.3)+.9*m,i||12,2.6*m,lume,'font-weight="bold"')
  if(!i)return P(`M${-1.8*m} ${-a+3.4-1.4*m}h${3.6*m}L0 ${-a+3.4+1.8*m}Z`,lume,H,.2)
  return G(`rotate(${i*30})`,style==='Round'&&i%3?C(0,-a+3,.88*m,lume,H,.23):R(-.73*m,-a+3-1.5*m,1.46*m,3*m,H)+R(-.56*m,-a+3-1.32*m,1.12*m,2.64*m,lume))})
 let at=datePos(d);if(at){let [w,h]=chosen(d).window;s+=R(at[0]-w/2,-at[1]-h/2,w,h,'#f6f4ec',.1,`stroke="${H}" stroke-width=".16"`)+T(at[0],-at[1]+.62,d.dateDay,1.7,'#14171b','font-weight="bold"')}
 return s+hands(d,a,lume,red)}
function hands(d,a,lume,red){
 let s='',shape=(h,w,b,f)=>{let j=w*f/2
  if(d.hands==='Baton')return `M${-j} ${-b}H${j}V${-h}H${-j}Z`
  if(d.hands==='Dauphine')return `M0 ${b>0?-b:1.6}L${j*1.5} ${-h*.2-(b>0?.4:0)}L0 ${-h}L${-j*1.5} ${-h*.2-(b>0?.4:0)}Z`
  if(d.hands==='Leaf')return `M0 ${-b}C${j*2.4} ${-h*.3} ${j*1.6} ${-h*.7} 0 ${-h}C${-j*1.6} ${-h*.7} ${-j*2.4} ${-h*.3} 0 ${-b}Z`
  return `M${-j} ${-b}H${j}V${-h+1.9}L0 ${-h}L${-j} ${-h+1.9}Z`}
 if(d.gmtHand==='On')s+=G(`rotate(${(d.gmtHour+d.minute/60)*15})`,R(-.17,-a*.8+2.6,.34,a*.8-1.6,red)+P(`M-1.15 ${-a*.8+2.6}h2.3L0 ${-a*.8}Z`,red))
 for(let n of [0,1]){
  let h=a*(n?d.minLen:d.hourLen)/100,w=(n?1.32:1.66)*d.handW,turn=n?d.minute*6:(d.hour%12+d.minute/60)*30
  if(d.hands==='Mercedes'&&!n){let q=1.72*d.handW,c=h*.62;s+=G(`rotate(${turn})`,R(-.42*d.handW,-c,.84*d.handW,c+1,H)+P(`M${-.6*d.handW} ${-c-q+.2}h${1.2*d.handW}L0 ${-h}Z`,H)+C(0,-c,q-.17,lume,H,.34)+[0,120,240].map(k=>`<path d="M0 ${-c}v${-q}" transform="rotate(${k} 0 ${-c})" stroke="${H}" stroke-width=".26"/><rect x="-.13" y="${-c-q}" width=".26" height="${q}" transform="rotate(${k} 0 ${-c})" fill="${H}"/>`).join(''));continue}
  s+=G(`rotate(${turn})`,P(shape(h,w,-1,1),H)+P(shape(h-.8,w,1.65,.6),lume))}
 if(d.subdials==='Small seconds'){let [[x,y,q]]=subdialsAt(d);s+=G(`translate(${x} ${-y}) rotate(${d.second*6})`,R(-.1,-q*.85,.2,q*1.1,red)+C(0,0,.32,H))}
 else{
  subdialsAt(d).forEach(([x,y,q],i)=>s+=G(`translate(${x} ${-y}) rotate(${[0,0,d.second*6][i]})`,R(-.1,-q*.85,.2,q*1.1,H)+C(0,0,.32,H)))
  if(d.secondHand!=='None')s+=G(`rotate(${d.subdials==='Chronograph'?0:d.second*6}) scale(1 ${secondReach(a)})`,R(-.085,-13.6,.17,18,red)+(d.secondHand==='Lollipop'?C(0,-11,.68,lume,red,.24):''))}
 return s+C(0,0,.83,H)}
export function front(d,dims){
 let {D,L,W}=d,r=D/2,w=W/2,s=''
 for(let j of [-1,1])s+=G('scale(1 '+j+')',strap(d))
 for(let i of [-1,1])for(let j of [-1,1])s+=G(`scale(${i} ${j})`,P(`M${w} 10L${r-2.25} 8L${w+3.5} ${L/2}H${w}Z`,M))
 s+=G(`rotate(${-CROWN[d.crownAt]})`,crown(d))+bezel(d)+face(d)
 if(dims)s+=line(-25,-L/2,-25,L/2)+T(-28,0,L)+T(21,-27,'Ø '+D+' mm')
 return s}
export function dial(d,dims){let a=d.aperture/2;return face(d)+(dims?line(-25,-a,-25,a)+T(-28,0,d.aperture)+T(0,20,'Ø '+d.aperture+' mm'):'')}
export {section,movement} from './drawings.js'
