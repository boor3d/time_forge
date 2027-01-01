// 2D drawings made from the same part outlines as the STEP file: the section, the movement plan and the part sheets.
import {stack,parts,trace,halfProfile,headMass,crystalNeed,missing} from './construct.js'
import {caliber,outline,PLATE} from './caliber.js'
import {segs,circle,arcSweep} from './step.js'
import {isMetalBand,bandOrder} from './band.js'
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),n=v=>+v.toFixed(3)
const FILL={Sapphire:'#b6dae5',Brass:'#c9a052',FKM:'#23262a',Nylon:'#e8e6da',Ceramic:'#2d3238',Tungsten:'#6f747a','Hard steel':'#a9b0b6',Gold:'#d9a94f','Rose gold':'#d0937a',Bronze:'#9a6c3d',Titanium:'#94918d',Black:'#3a3e44',Reference:'#8fa0ab',Steel:'#b9bfc4'}
const P=(d,f,s='#10161b',w=.05)=>`<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round"/>`
const text=(x,y,t,z=1.3,c='#99daca',a='middle')=>`<text x="${n(x)}" y="${n(y)}" text-anchor="${a}" font-size="${z}" font-family="Arial" fill="${c}">${esc(t)}</text>`
const line=(x,y,u,v,c='#77c1ae',w=.08)=>`<path stroke="${c}" stroke-width="${w}" fill="none" d="M${n(x)} ${n(y)}L${n(u)} ${n(v)}"/>`

// Cut through the crown axis. Everything here is a real part cut where it stands.
export function section(d,dims){
 const s=stack(d),list=parts(d),side=d.crownAt==="9 o'clock"?-1:1,out=[],{top,r}=s
 const fill=p=>FILL[p.material]||'#b9bfc4',rect=(x0,x1,z0,z1,f)=>P(`M${n(x0)} ${n(-z1)}H${n(x1)}V${n(-z0)}H${n(x0)}Z`,f)
 const own=s.movement.own,level=h=>s.seat-(h+1.5)
 for(const p of list){
  if((['Case','Bezel','Crystal','Back'].includes(p.group)||p.reference)&&(p.turned||p.middle))for(const k of [-1,1])out.push([p.name==='Case middle'?0:p.reference?1:2,P(trace(halfProfile(p),([x,z])=>[k*x,-z],k>0),fill(p))])
  else if(p.name==='Dial')out.push([2,rect(-s.a-.3,-1.1,s.seat,s.face,fill(p))+rect(1.1,s.a+.3,s.seat,s.face,fill(p))])
  else if(p.group==='Hands'&&!p.name.startsWith('Sub-dial')){const z=p.uses[0].at[2],R=p.name==='Seconds hand'?.78:p.name==='Minute hand'?1.05:1.25;out.push([3,rect(-R,R,z,z+p.plate.z1,fill(p))])}
  else if(p.group==='Crown'&&!p.name.startsWith('Pusher'))for(const u of p.uses){const X=Math.hypot(u.at[0],u.at[1]);for(const k of [-1,1])out.push([4+(p.name==='Crown'),P(trace(p.turned,([q,l])=>[side*(X+l),-(s.crownZ+k*q)],side*k<0),fill(p))])}}
 // Movement parts show the width that the cut really passes through.
 if(own)for(const p of caliber(d).parts){const w=p.tip**2-p.y**2;if(w<=0)continue;const h=Math.sqrt(w),x=-p.x*side;if(p.kind==='rotor'){for(const k of [-1,1])out.push([1,rect(k<0?-p.radius:p.radius-2.6,k<0?-p.radius+2.6:p.radius,level(p.h1),level(p.h0),'#6f747a')]);continue}out.push([1,rect(x-h,x+h,level(p.h1),level(p.h0),p.kind==='wheel'?'#c9a052':p.kind==='rotor'?'#6f747a':'#a9b0b6')])}
 let g=out.sort((a,b)=>a[0]-b[0]).map(q=>q[1]).join('')
 if(dims){
  const y=top+3,peak=top+(d.crystal==='Domed'?1:d.crystal==='Box'?1.1:0)
  g+=line(-r,y,r,y)+line(-r,y-.8,-r,y+.8)+line(r,y-.8,r,y+.8)+text(0,y+1.8,'Ø '+d.D+' mm')
  const x=-side*(r+3);g+=line(x,-peak,x,top)+line(x-.8,-peak,x+.8,-peak)+line(x-.8,top,x+.8,top)+text(x-side*3,.4,n(top+peak)+' mm')
  g+=text(0,-peak-6.2,'Crystal '+d.crystalT+' mm, needs '+crystalNeed(d).toFixed(2)+' mm for '+d.depth+' m')+text(0,-peak-4.2,d.calibre+', Ø '+s.movement.fit+' × '+s.movement.height+' mm, '+s.room.toFixed(2)+' mm free behind the rotor')+text(0,-peak-2.2,'Watch head about '+headMass(d).toFixed(0)+' g'+(own?' without plates and bridges':' without the movement'))}
 return g}

// The movement from the back at twice size, with the real tooth shapes in their running positions.
export function movement(d){
 const c=caliber(d),bad=new Set(c.clashes.flatMap(x=>[x.a,x.b])),k=2,col={wheel:'#a8823f',pinion:'#d3dade',plain:'#5b666e',escape:'#d3dade',balance:'none',pallet:'#c0364f',rotor:'none'}
 let s=`<circle r="${PLATE*k}" fill="#1a2329" stroke="#4d5c66" stroke-width=".15"/>`+line(-PLATE*k,0,-14,0,'#a9b0b6',2.4)
 for(const p of c.parts.filter(p=>p.h0>-.6&&p.kind!=='rotor').sort((a,b)=>a.h0-b.h0)){
  const f=bad.has(p.id)?'#d1495b':col[p.kind],t=`translate(${n(p.x*k)} ${n(-p.y*k)}) rotate(${n(-p.phase*180/Math.PI)}) scale(${k} ${-k})`
  s+=`<g transform="${t}" opacity="${p.kind==='wheel'?.88:1}">`+(p.module?P(trace(outline(p),q=>q,false),f,'#10161b',.03):`<circle r="${p.radius}" fill="${p.kind==='balance'?'none':f}" fill-opacity="${p.id==='hairspring'?.3:1}" stroke="${p.kind==='balance'?'#d9a94f':'#10161b'}" stroke-width="${p.kind==='balance'?.5:.03}"/>`)+'</g>'}
 for(const j of c.jewels)s+=`<circle cx="${n(j.x*k)}" cy="${n(-j.y*k)}" r=".7" fill="#c0364f"/>`
 const A=c.axes,label=(q,t,dy=0)=>text(q.x*k,-q.y*k+dy,t,1.25,'#fff9df')
 s+=label(A.barrel,'Barrel '+d.barrel,.4)+label({x:0,y:-1.2},'Centre '+d.center+' / '+d.centerPin)+label(A.third,'Third '+d.third+' / '+d.thirdPin,-2)+label({x:-1.6,y:-2.6},'Fourth '+d.fourth+' / '+d.fourthPin)+label(A.escape,'Escape 15 / '+d.escapePin,6)+label(A.balance,'Balance',-3)
 return s+text(0,28.6,(d.calibre==='Own design'?'':'Design study. Your watch uses the '+d.calibre+'. ')+'Seen from the back · 2:1 · module '+c.parts.filter(p=>['barrel','centreWheel','thirdWheel','fourthWheel'].includes(p.id)).map(p=>p.module.toFixed(3)).join(' / ')+' mm',1.2)}

// 31.84 +0.02 / 0
export const size=(v,lo,hi)=>{const f=q=>q?(q>0?'+':'−')+Math.abs(q):'0';return v.toFixed(Math.abs(v*100%1)>1e-6&&Math.abs(v*100%1-1)>1e-6?3:2)+(lo===-hi?' ±'+hi:' '+f(hi)+' / '+f(lo))}
// One A4 page per part: true outline, ordinate dimensions, material, mass and tolerances.
const SCALES=[20,10,5,4,2,1]
const fit=(w,h,W,H)=>SCALES.find(k=>w*k<=W&&h*k<=H)||.5
// Pushes labels apart so none overlap, keeping their order.
function spread(v,gap,lo,hi){const p=v.slice();for(let i=1;i<p.length;i++)p[i]=Math.max(p[i],p[i-1]+gap);const over=p.at(-1)-hi;if(over>0){p[p.length-1]=hi;for(let i=p.length-2;i>=0;i--)p[i]=Math.min(p[i],p[i+1]-gap)}return p}
const uniq=v=>[...new Set(v.map(x=>x.toFixed(2)))].map(Number).sort((a,b)=>a-b)
function turnedView(profile,cx,cy,W,H){
 const S=segs(profile),pts=S.flatMap(s=>s.c?[s.from,s.to,[s.c[0]+Math.hypot(s.from[0]-s.c[0],s.from[1]-s.c[1]),s.c[1]]].slice(0,Math.hypot(s.from[0]-s.to[0],s.from[1]-s.to[1])<1e-6?3:2):[s.from,s.to])
 const R=Math.max(...pts.map(p=>p[0])),zs=pts.map(p=>p[1]),z0=Math.min(...zs),z1=Math.max(...zs),k=fit(2*R,z1-z0,W,H),X=x=>cx+x*k,Y=z=>cy-(z-(z0+z1)/2)*k,ink='#111',thin='#456'
 let g='';for(const m of [-1,1])g+=P(trace(profile,([x,z])=>[X(m*x),Y(z)],m>0),'url(#hatch)',ink,.35)
 g+=`<path d="M${cx} ${n(Y(z1)-6)}V${n(Y(z0)+6)}" stroke="${thin}" stroke-width=".15" stroke-dasharray="4 1 1 1"/>`
 const ring=S.length===1&&S[0].c
 if(ring){const q=Math.hypot(S[0].from[0]-S[0].c[0],S[0].from[1]-S[0].c[1]);return {g:g+text(cx,Y(z0)+12,`Section Ø ${(2*q).toFixed(2)}   Mean Ø ${(2*S[0].c[0]).toFixed(2)}   Inside Ø ${(2*(S[0].c[0]-q)).toFixed(2)}`,4,ink),k}}
 const rs=uniq(S.filter(s=>!s.c&&Math.abs(s.from[0]-s.to[0])<1e-6&&s.from[0]>1e-6).map(s=>s.from[0])),hs=uniq(S.filter(s=>!s.c&&Math.abs(s.from[1]-s.to[1])<1e-6).map(s=>s.from[1]))
 const base=Y(z0)+16,lx=spread(rs.map(X),4.2,cx,cx+W/2+16)
 rs.forEach((v,i)=>{g+=line(X(v),Y(z0)+1.5,X(v),Y(z0)+6,thin,.15)+line(X(v),Y(z0)+6,lx[i],base-3,thin,.15)+`<text transform="translate(${n(lx[i]+1)} ${n(base-2)}) rotate(90)" font-size="3" font-family="Arial" fill="${ink}">Ø ${(2*v).toFixed(2)}</text>`})
 const right=X(R)+3,ly=spread(hs.map(Y).reverse(),3.8,-1e9,1e9).reverse()
 hs.forEach((v,i)=>{g+=line(right-1.5,Y(v),right+3,Y(v),thin,.15)+line(right+3,Y(v),right+8,ly[i],thin,.15)+text(right+9,ly[i]+1,Math.abs(v-z0).toFixed(2),3,ink,'start')})
 const f=uniq(S.filter(s=>s.c).map(s=>Math.hypot(s.from[0]-s.c[0],s.from[1]-s.c[1])));if(f.length)g+=text(cx-W/2,Y(z1)-10,'Radii '+f.slice(0,5).map(v=>'R'+v.toFixed(2)).join(', '),3,ink,'start')
 return {g,k}}
function plateView(outer,holes,cx,cy,W,H){
 const at=(s,t)=>{if(s.c){const [a,b]=arcSweep(s),q=Math.hypot(s.from[0]-s.c[0],s.from[1]-s.c[1]),u=a+(b-a)*t;return [s.c[0]+q*Math.cos(u),s.c[1]+q*Math.sin(u)]}
  const P=[s.from,...(s.b||[]),s.to],w=s.b?[(1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3]:[1-t,t];return [0,1].map(k=>P.reduce((m,p,n)=>m+p[k]*w[n],0))}
 const all=segs(outer).flatMap(s=>s.c||s.b?Array.from({length:97},(_,i)=>at(s,i/96)):[s.from]),xs=all.map(p=>p[0]),ys=all.map(p=>p[1])
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),k=fit(x1-x0,y1-y0,W,H),map=([x,y])=>[cx+(x-(x0+x1)/2)*k,cy-(y-(y0+y1)/2)*k],ink='#111',thin='#456'
 let g=`<path d="${[outer,...holes].map(p=>trace(p,map)).join('')}" fill="#dfe5e8" fill-rule="evenodd" stroke="${ink}" stroke-width=".3"/>`
 const [l,b]=map([x0,y0]),[q,t]=map([x1,y1])
 g+=line(l,b+3,l,b+9,thin,.15)+line(q,b+3,q,b+9,thin,.15)+line(l,b+7,q,b+7,thin,.15)+text((l+q)/2,b+11.5,(x1-x0).toFixed(2),3.4,ink)+line(q+3,t,q+9,t,thin,.15)+line(q+3,b,q+9,b,thin,.15)+line(q+7,t,q+7,b,thin,.15)+text(q+9,(t+b)/2+1,(y1-y0).toFixed(2),3.4,ink,'start')
 return {g,k}}
// The closed bracelet from the crown side, every link in place.
function bandView(list){
 let g='';const X=([y,z])=>[148+y*2,14+(8-z)*2]
 for(const p of list)if(p.supplier==='Bracelet maker')for(const u of p.uses){
  if(p.name==='End link'){const k=u.x?-1:1,y=p.plate.outer.segs[0].to[1],r=p.plate.outer.start[1],[x0,z0]=X([k*r,p.plate.z1]),[x1,z1]=X([k*y,p.plate.z0]);g+=`<rect x="${n(Math.min(x0,x1))}" y="${n(z0)}" width="${n(Math.abs(x1-x0))}" height="${n(z1-z0)}" fill="#dfe5e8" stroke="#111" stroke-width=".2"/>`;continue}
  const [,y,z]=u.at||[0,0,0]
  if(p.turned){const [a,b]=X([y,z]);g+=`<circle cx="${n(a)}" cy="${n(b)}" r="${n(2*Math.max(...p.turned.segs.map(q=>q.to[0])))}" fill="#fff" stroke="#111" stroke-width=".2"/>`;continue}
  const ax=u.x||[1,0,0],v=[u.z[1]*ax[2]-u.z[2]*ax[1],u.z[2]*ax[0]-u.z[0]*ax[2],u.z[0]*ax[1]-u.z[1]*ax[0]]
  g+=`<path d="${trace(p.plate.outer,([a,b])=>X([y+a*ax[1]+b*v[1],z+a*ax[2]+b*v[2]]),u.z[0]>0)}" fill="${p.name.startsWith('Centre')?'#c3ccd2':'#e6eaed'}" fill-opacity=".8" stroke="#111" stroke-width=".2"/>`}
 return g+text(12,18,'Side view, 12 o\'clock on the right',3.4,'#111','start')}
// `only` picks the parts for one supplier. Without it the set starts with the whole watch.
export function sheets(d,date=new Date().toISOString().slice(0,10),only){
 const list=parts(d).filter(p=>!p.reference&&(!only||only(p))),name=d.brandText||'Watch',pages=[]
 const page=(i,title,body,rows,scale)=>`<svg viewBox="0 0 297 210" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="hatch" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path fill="#eef2f4" d="M0 0h2v2H0z"/><path d="M0 0V2" stroke="#8a969d" stroke-width=".25"/></pattern></defs><path d="M8 8H289V202H8Z" fill="none" stroke="#111" stroke-width=".4"/>${body}<path d="M187 150H289M187 150V202" fill="none" stroke="#111" stroke-width=".4"/>${text(190,157,title,5,'#111','start')}${rows.map(([a,b],j)=>text(190,163+j*4.6,a,2.9,'#567','start')+text(214,163+j*4.6,b,Math.min(2.9,140/String(b).length),'#111','start')).join('')}${text(12,199,'mm. The STEP file is the exact shape. Tolerances are starting values to agree with the manufacturer. Break sharp edges 0.1.',2.8,'#567','start')}${text(284,157,scale,3.4,'#111','end')}</svg>`
 if(!only){const S=section(d,true).replaceAll('#99daca','#111').replaceAll('#77c1ae','#456')
 pages.push(page(0,name+' assembly',`<g transform="translate(140 88) scale(4.2)">${S}</g>`+text(148,14,'Section through the crown axis',4,'#111')+text(12,192,'Not included: '+missing(d).join(', ')+'.',2.8,'#111','start'),[['Revision',d.rev||'-'],['Movement',d.calibre],['Size',`Ø ${d.D} × ${d.H} mm, ${d.L} mm lug to lug`],['Water rating',d.depth+' m (calculated, not tested)'],['Parts',list.length+' different, '+list.reduce((m,p)=>m+p.qty,0)+' in total'],['Mass','about '+headMass(d).toFixed(0)+' g as listed'],['Date',date]],''))}
 if(isMetalBand(d)&&list.some(p=>p.name==='End link'))pages.push(page(0,'Bracelet',bandView(list),[['Revision',d.rev||'-'],['Wrist size',d.wrist+' mm, drawn closed'],['Width',d.W+' mm at the lugs, '+(d.W-d.taper)+' mm at the clasp'],['Links',list.filter(p=>p.name.startsWith('Outer link')).length+' rows on each side'],['Material',list.find(p=>p.name==='End link').materialName],['Parts',list.filter(p=>p.supplier==='Bracelet maker').reduce((m,p)=>m+p.qty,0)+' in total'],['Date',date]],'Scale 2:1'))
 const row=p=>p.family&&list.filter(q=>q.family?.[0]===p.family[0])
 list.forEach((p,i)=>{
  const all=row(p);if(all&&all[0]!==p)return
  let v,g='',thick=''
  if(p.turned)v=turnedView(p.turned,135,68,190,72)
  else if(p.plate){v=plateView(p.plate.outer,p.plate.holes,130,80,200,115);thick=(p.plate.z1-p.plate.z0).toFixed(2)+' mm'}
  else{v=plateView(p.middle.outer,[circle([0,0],stack(d).a-.5,false)],62,80,80,105);const h=turnedView(halfProfile(p),200,68,120,60);g=h.g+text(200,20,'Section between the lugs',3.4,'#111')}
  const rows=[['Part',(all?p.id+' to '+all.at(-1).id:p.id)+', revision '+(d.rev||'-')+', quantity '+p.qty+(all?' of each':'')],['Material',p.materialName],['Mass',all?'see the parts list':p.mass.toFixed(3)+' g each'],['Process',p.process]];if(p.finish)rows.push(['Finish',p.finish]);if(thick)rows.push(p.supplier==='Bracelet maker'&&p.name!=='End link'?['Width',all?'see table':thick]:['Thickness',thick+'  ±0.03'])
  rows.push(['Tolerances',p.gear?'Tooth outline ±0.005, bore H6':p.key?.length?'As listed, others ±0.05':'Diameters ±0.02, heights ±0.03'])
  if(p.gear)g+=text(12,20,`${p.gear.teeth} teeth, module ${p.gear.module.toFixed(4)}, pitch Ø ${p.gear.pitch.toFixed(3)}, tip Ø ${p.gear.tip.toFixed(3)}, cycloidal`,3.4,'#111','start')
  if(p.plate){const count={};for(const h of p.plate.holes)if(h.segs.length===1){const k=(2*Math.hypot(h.start[0]-h.segs[0].c[0],h.start[1]-h.segs[0].c[1])).toFixed(2);count[k]=(count[k]||0)+1}
   const say=Object.entries(count).map(([k,m])=>(m>1?m+' × ':'')+'Ø '+k);if(say.length)g+=text(12,25,(say.length>1||p.plate.holes.length>1?'Holes ':'Hole ')+say.join(', '),3.4,'#111','start')}
  if(p.cad&&p.plate&&p.supplier==='Bracelet maker'&&!p.family)g+=text(12,16,'Main outline only. Side walls, tongue, hinges and pin holes are in the STEP file made with the CAD engine.',3,'#111','start')
  ;(p.holes||[]).forEach(([a,b],j)=>g+=text(12,14+j*4.4,a+': '+b,3,'#111','start'))
  if(p.middle)g+=text(12,23,'Datum A is the axis of the dial bore. Crystal seat, neck and back thread run out 0.02 or less to A.',3,'#111','start')+text(12,27.4,p.blank,3,'#111','start')
  ;(p.key||[]).forEach(([what,v,lo,hi,why],j)=>{if(!j)g+=text(12,152.5,'Sizes to measure on every sample',3.2,'#111','start')+text(78,152.5,'mm',2.8,'#567','start')+text(110,152.5,'Why it matters',2.8,'#567','start');g+=text(12,156.6+j*3.9,what,2.9,'#111','start')+text(78,156.6+j*3.9,all&&Math.abs(v-p.family[3])<.006?'see table'+size(0,lo,hi).slice(4):size(v,lo,hi),2.9,'#111','start')+text(110,156.6+j*3.9,why,2.9,'#111','start')})
  if(all)g+=text(12,40,p.family[1],3.2,'#567','start')+text(26,40,'Part',3.2,'#567','start')+text(44,40,p.turned?'Length':'Width',3.2,'#567','start')+all.map((q,j)=>text(12,45+j*4.5,q.family[2],3.2,'#111','start')+text(26,45+j*4.5,q.id,3.2,'#111','start')+text(44,45+j*4.5,q.family[3].toFixed(2),3.2,'#111','start')).join('')
  if(p.note)g+=text(12,194.4,p.note,Math.min(3,340/p.note.length),'#111','start')
  rows.push(['Supplier',p.supplier+', '+date]);pages.push(page(i+1,all?p.family[0]+'s':p.name,v.g+g,rows,'Scale '+(v.k<1?'1:2':v.k+':1')))})
 return `<!doctype html><html lang=en><meta charset=utf-8><title>${esc(name)} drawings</title><style>@page{size:A4 landscape;margin:0}body{margin:0;background:#ccd3d7}svg{display:block;width:297mm;height:210mm;margin:0 auto 6mm;background:#fff;break-after:page}@media print{body{background:#fff}svg{margin:0}}</style>${pages.join('')}</html>`}
