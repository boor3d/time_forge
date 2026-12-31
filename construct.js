// The watch as buildable parts: one set of dimensions that fits together, exact outlines for every part,
// and what follows from them (STEP file, parts list, part drawings, section, engineering checks). No Three.js.
// Units are mm. z rises toward the crystal, with the watch height centred on 0. Profiles are [radius,z].
import {caliber,performance,outline,HEIGHT,PLATE} from './caliber.js'
import {writer,path,circle,segs,area,volRevolve,arcSweep} from './step.js'
import {CROWN,METALS,datePos,skipMarker,handOutline} from './watchparts.js'
const pi=Math.PI,tau=pi*2,rad=pi/180
const DIAL=.4,HANDS=1.65,AIR=.35,ROTOR_AIR=.3
const INSERT=['Dive','GMT','Tachymeter']

// Every level and radius that parts share. The 3D model, the section and the exports all read these.
export function stack(d){
 const top=d.H/2,r=d.D/2,rc=r-.3,a=d.aperture/2,face=top-d.crystalT-AIR-HANDS,seat=face-DIAL
 const mid=[-top+2.2,top-4.3],crownZ=seat-2,back=-top+d.backT,rotor=seat-HEIGHT,insert=INSERT.includes(d.bezelType)
 const neck=insert?top-1.6:top-1.05,under=top-d.crystalT,bore=a+.4,thread=a+.85
 const threadL=Math.min(1.9,crownZ-.6-mid[0]-.2)
 return {top,r,rc,a,face,seat,mid,crownZ,back,rotor,neck,under,bore,thread,threadL,insert,open:2*(a-.5),room:rotor-back,movementTop:seat,plate:PLATE}}

// Sapphire plate resting on its edge (Crystran window formula). The pressure includes the 25% overload of a dive watch test.
const pressure=depth=>1.25*.01*depth
export const crystalStress=(d,s=stack(d))=>1.125*s.open**2*pressure(d.depth)/(4*d.crystalT**2)
export const crystalNeed=(d,s=stack(d))=>s.open*Math.sqrt(2*1.125*pressure(d.depth)/(4*276))

export const DENSITY={Steel:8,Black:8,Titanium:4.43,Gold:15.4,'Rose gold':15,Bronze:8.8,Sapphire:3.98,Brass:8.47,FKM:1.85,Nylon:1.15,'Hard steel':7.85,Tungsten:17.5,Ceramic:6.05}
const NAMES={Steel:'Steel 316L',Black:'Steel 316L, black DLC',Titanium:'Titanium grade 5',Gold:'18k yellow gold','Rose gold':'18k rose gold',Bronze:'Bronze CuSn8','Hard steel':'Hardened steel',Tungsten:'Tungsten alloy',Ceramic:'Zirconia ceramic',FKM:'FKM rubber'}
const box=(x0,y0,x1,y1,f=0)=>path([[x0,y0,f],[x1,y0,f],[x1,y1,f],[x0,y1,f]])
const back=p=>{const S=segs(p);return {start:p.start,segs:S.map((s,i)=>S[S.length-1-i]).map(s=>({to:s.from,...(s.c&&{c:s.c,ccw:!s.ccw})}))}}
const disc=(R,z0,z1,hole)=>path(hole?[[hole,z0],[R,z0],[R,z1],[hole,z1]]:[[0,z0],[R,z0],[R,z1],[0,z1]])

// Case middle seen from the front: a round body with four lugs, as one closed outline.
function caseOutline(d,rc){
 const xi=d.W/2+.12,xo=d.W/2+3.05,y=d.L/2,reach=Math.hypot(xo,y),lean=Math.atan2(y,xo)-Math.acos(rc/reach)
 const f=.6,yi=Math.sqrt(rc*rc-xi*xi),bend=[rc*Math.cos(lean),rc*Math.sin(lean)],out=[]
 const corner=(p,c,q)=>{const e=path([[...p,0],[...c,f],[...q,0]]).segs.find(s=>s.c),t=path([[...p,0],[...c,f],[...q,0]]);let from=t.start;for(const s of t.segs){if(s.c)return {i:from,o:s.to,c:e.c};from=s.to}}
 const A=corner(bend,[xo,y],[xi,y]),B=corner([xo,y],[xi,y],[xi,yi])
 // One lug drawn at top right going counter-clockwise, then mirrored into the other three corners.
 const lug=[['line',bend,A.i],['arc',A.i,A.o,A.c],['line',A.o,B.i],['arc',B.i,B.o,B.c],['line',B.o,[xi,yi]]]
 const place=(sx,sy)=>{const m=q=>[q[0]*sx,q[1]*sy],L=lug.map(([k,p,q,c])=>[k,m(p),m(q),c&&m(c)]);return sx*sy>0?L:L.reverse().map(([k,p,q,c])=>[k,q,p,c])}
 let start,last
 for(const [sx,sy] of [[1,1],[-1,1],[-1,-1],[1,-1]])for(const [i,[k,p,q,c]] of place(sx,sy).entries()){
  if(!start)start=p;else if(!i)out.push({to:p,c:[0,0],ccw:true})
  out.push(k==='arc'?{to:q,c,ccw:true}:{to:q});last=q}
 out.push({to:start,c:[0,0],ccw:true});return {start,segs:out}}

// Whether a point outside the round body lies on a lug: below its outer edge, which leaves the body on a tangent.
function lugAt(d,rc,x,y){
 const xo=d.W/2+3.05,Y=d.L/2,lean=Math.atan2(Y,xo)-Math.acos(rc/Math.hypot(xo,Y)),bx=rc*Math.cos(lean),by=rc*Math.sin(lean)
 return y>by&&x<bx+(xo-bx)*(y-by)/(Y-by)}

// A hand as one closed outline: the blade, a round hub and a tail, pointing along +y.
function handPath(points,hub,f=1){
 const edge=points.filter(([x,y])=>x>0||y>hub).sort((p,q)=>p[1]-q[1]).filter(([x])=>x>=0),widthAt=y=>{for(let i=1;i<edge.length;i++)if(edge[i][1]>=y){const [x0,y0]=edge[i-1],[x1,y1]=edge[i];return y1===y0?x1:x0+(x1-x0)*(y-y0)/(y1-y0)}return edge.at(-1)[0]}
 const w=Math.min(hub*.8,Math.max(.05,widthAt(hub))),y=Math.sqrt(hub*hub-w*w),up=edge.filter(([x,q])=>q>hub+.05).map(([x,q])=>[x,q]),tip=up.filter(([x])=>x<1e-6)
 const right=up.filter(([x])=>x>1e-6),left=right.slice().reverse().map(([x,q])=>[-x,q]),start=[w,y]
 return {start,segs:[...right,...tip.slice(-1),...left,[-w,y]].map(to=>({to})).concat({to:start,c:[0,0],ccw:true})}}
function secondsPath(a){
 const tip=.94*a,w=.09,W=.42,hub=.78,y=Math.sqrt(hub*hub-w*w),v=Math.sqrt(hub*hub-.17*.17)
 // The tail is sized so the hand balances on its pivot.
 const T=4.7,blade=2*w*.75*(tip*tip-hub*hub)/2,tail=Math.max(.17,Math.min(1.2,blade/((T*T-2.2*2.2))))
 return {start:[w,y],segs:[{to:[.045,tip]},{to:[-.045,tip]},{to:[-w,y]},{to:[-.17,-v],c:[0,0],ccw:true},{to:[-.17,-2.2]},{to:[-tail,-2.2]},{to:[-tail,-T]},{to:[tail,-T]},{to:[tail,-2.2]},{to:[.17,-2.2]},{to:[.17,-v]},{to:[w,y],c:[0,0],ccw:true}]}}

function wheelHoles(p,bore){
 const holes=[circle([0,0],bore,false)],root=p.radius-1.3*p.module,out=root-.45,hub=Math.max(bore+.35,p.radius*.22),t=.16
 if(p.radius>1.5&&!['barrel','ratchet','crownWheel'].includes(p.id))for(let i=0;i<5;i++){
  const u=i*tau/5,v=(i+1)*tau/5,o=Math.asin(t/out),q=Math.asin(t/hub),at=(R,k)=>[R*Math.cos(k),R*Math.sin(k)]
  holes.push({start:at(out,v-o),segs:[{to:at(out,u+o),c:[0,0],ccw:false},{to:at(hub,u+q)},{to:at(hub,v-q),c:[0,0],ccw:true},{to:at(out,v-o)}]})}
 return holes}

// The parts list. Each part has one body: turned (closed profile), plate (outline and holes between z0 and z1),
// or middle (outline with a turned bore). `uses` says where each copy sits.
export function parts(d){
 const s=stack(d),{top,r,rc,a,face,seat,mid,crownZ,neck,under,bore,thread,threadL}=s,out=[],turn=CROWN[d.crownAt]*rad,metal=d.caseMetal,hands=d.handMetal
 const add=(group,name,material,body,x={})=>{const p={id:'TF-'+String(out.length+10).padStart(3,'0'),group,name,material,uses:[{}],make:'Make',...body,...x};out.push(p);return p}
 const T=pts=>({turned:path(pts)}),P=(outer,holes,z0,z1)=>({plate:{outer,holes,z0,z1}})
 const open={start:[a+1.17,mid[1]],segs:[[a+1.17,neck],[a+.42,neck],[a+.42,under],[a-.5,under],[a-.5,face],[bore,face],[bore,mid[0]+threadL+.15],[thread,mid[0]+threadL+.15],[thread,mid[0]]].map(to=>({to}))}
 add('Case','Case middle',metal,{middle:{outer:caseOutline(d,rc),z0:mid[0],z1:mid[1],profile:open,rc,pockets:[-1,1].flatMap(i=>[-1,1].map(j=>({at:[i*(d.W/2+.12),j*(d.L/2-1.45),mid[0]+1.5],r:.525,depth:.7})))}},{process:'Milled and turned',note:'Lugs are square blanks: mill the curve and the crown tube hole. Back thread M'+(2*thread).toFixed(1)+' x 0.5.',
  holes:[['Crown tube','Ø3.5 H7, axis '+(crownZ-mid[0]).toFixed(2)+' above the bottom face, at '+d.crownAt],['Spring bars, 4 blind','Ø1.05 x 0.7 deep, '+(d.L/2-1.45).toFixed(2)+' from the centre line, 1.50 above the bottom face']]})
 const ai=a+.7,ao=r-.62
 add('Bezel','Bezel',metal,T(s.insert?[[a+1.3,mid[1]+.1],[r-.02,mid[1]+.1,.15],[r-.02,top-1.45,.15],[r-.3,top-1.05,.1],[ao,top-1.05],[ao,top-1.55],[ai,top-1.2],[ai,top-.7],[a+.45,top-.7],[a+.45,top-1.55],[a+1.3,top-1.55]]
  :[[a+1.3,mid[1]+.1],[r-.3,mid[1]+.1],[r-.3,top-2.2,.3],[(r+a)/2+.6,top-.95,.3],[a+.45,top-.7],[a+.45,top-1],[a+1.3,top-1]]),{process:'Turned',note:s.insert?(d.bezelType==='Dive'?'Turns, 120 clicks. ':'')+'Grip knurling not included.':d.bezelType==='Fluted'?'Fluting not included.':''})
 if(s.insert)add('Bezel','Bezel insert',d.bezel==='Steel'?metal:'Ceramic',T([[ai,top-1.2],[ao,top-1.55],[ao,top-1.12],[ai,top-.8]]),{process:'Ground and engraved',note:d.bezelType+' scale'})
 const sag=d.crystal==='Domed'?1:d.crystal==='Box'?1.1:0
 const dome=(z,h)=>{const R=(a*a+h*h)/(2*h);return {to:[0,z+h],c:[0,z+h-R],ccw:true}}
 add('Crystal','Crystal','Sapphire',{turned:{start:[0,under],segs:[{to:[a,under]},{to:[a,top]},...(d.crystal==='Domed'?[dome(top,sag)]:d.crystal==='Box'?[{to:[a,top+.8]},dome(top+.8,.3)]:[{to:[0,top]}]),{to:[0,under]}]}},{process:'Ground and polished',make:'Buy',note:d.crystalT+' mm thick for '+d.depth+' m'})
 add('Crystal','Crystal gasket','Nylon',T([[a,under],[a+.42,under],[a+.42,neck-.05],[a,neck-.05]]),{process:'Moulded',make:'Buy'})
 const at=datePos(d),holes=[circle([0,0],1.1,false)];if(at)holes.push(back(box(at[0]-1.3,at[1]-1,at[0]+1.3,at[1]+1)))
 add('Dial','Dial','Brass',P(circle([0,0],a+.3),holes,seat,face),{process:'Stamped, finished and printed',note:'Dial feet to suit the movement.'})
 const L=face
 if(d.marker!=='Roman'&&d.marker!=='Arabic'){
  const z=d.markerSize,bars=[],dots=[]
  for(let i=0;i<12;i++){if(skipMarker(d,i)||d.marker==='3-6-9'&&i&&i%3===0)continue;const u=i*30*rad,use={at:[(a-3)*Math.sin(u),(a-3)*Math.cos(u),L],x:[Math.cos(u),-Math.sin(u),0],ref:'Marker '+(i||12)};if(!i)continue;(d.marker==='Round'&&i%3?dots:bars).push(use)}
  if(dots.length)add('Dial','Round marker',hands,{turned:disc(.99*z,0,.42)},{uses:dots,process:'Turned, diamond cut'})
  if(bars.length)add('Dial','Baton marker',hands,P(box(-.73*z,-1.51*z,.73*z,1.51*z,.1),[],0,.42),{uses:bars,process:'Diamond cut'})
  add('Dial',"Marker at 12",hands,P(path([[-1.84*z,1.43*z,.05],[0,-1.8*z,.05],[1.84*z,1.43*z,.05]]),[],0,.42),{uses:[{at:[0,a-3.4,L]}],process:'Diamond cut'})}
 const point=deg=>({x:[Math.cos(deg*rad),-Math.sin(deg*rad),0]}),blade=(len,wide,b)=>handOutline(d.hands,len,wide,1,b)
 add('Hands','Hour hand',hands,P(handPath(blade(a*d.hourLen/100,1.7*d.handW,-1),1.25),[circle([0,0],.75,false)],0,.17),{uses:[{at:[0,0,L+.62],...point((d.hour%12+d.minute/60)*30)}],process:'Stamped, diamond cut'})
 add('Hands','Minute hand',hands,P(handPath(blade(a*d.minLen/100,1.36*d.handW,-1),1.05),[circle([0,0],.45,false)],0,.17),{uses:[{at:[0,0,L+.94],...point(d.minute*6)}],process:'Stamped, diamond cut'})
 if(d.secondHand!=='None'&&d.subdials!=='Small seconds')add('Hands','Seconds hand','Brass',P(secondsPath(a),[circle([0,0],.125,false)],0,.12),{uses:[{at:[0,0,L+1.28],...point(d.second*6)}],process:'Stamped',note:'Tail width balances the hand.'})
 const Rf=Math.max(rc-.8,a+2.3),z0=mid[0],zt=z0+threadL,zi=s.back
 const rim=[[Rf-1.2,-top,.15],[Rf,-top+1.2,.15],[Rf,z0],[a+1.9,z0],[a+1.9,z0-.62],[a+.95,z0-.62],[a+.95,z0],[thread,z0],[thread,zt],[thread-.9,zt],[thread-.9,zi]]
 add('Back',d.back==='Solid'?'Caseback':'Caseback ring',metal,T(d.back==='Solid'?[[0,-top],...rim,[0,zi]]:[[10.6,-top],...rim,[11.65,zi],[11.65,-top+.5],[10.6,-top+.5]]),{process:'Turned',note:'Thread M'+(2*thread).toFixed(1)+' x 0.5, '+(threadL/.5).toFixed(1)+' turns. Six key notches.'})
 if(d.back!=='Solid'){add('Back','Back crystal','Sapphire',{turned:disc(11.3,-top+.5,zi-.1)},{process:'Ground and polished',make:'Buy'});add('Back','Back crystal gasket','Nylon',{turned:disc(11.65,-top+.5,zi-.1,11.3)},{process:'Moulded',make:'Buy'})}
 add('Back','Caseback O-ring','FKM',{turned:circle([a+1.4,z0-.22],.4)},{make:'Buy',process:'Moulded',note:'0.80 section in a 0.62 groove: 22% squeeze. Shown uncompressed.'})
 if(seat-zt>.3)add('Case','Movement holder','Brass',T([[PLATE+.05,zt+.05],[bore-.1,zt+.05],[bore-.1,seat],[PLATE+.05,seat]]),{process:'Turned',note:'Slot for the winding stem at '+d.crownAt+'.'})
 const R=d.crownD/2,X=r+.2,across={z:[Math.cos(turn),Math.sin(turn),0],x:[0,0,1]},on=x=>[x*Math.cos(turn),x*Math.sin(turn),crownZ]
 add('Crown','Crown',metal,T([[1.85,0],[R,0,.25],[R,d.crownL,.4],[0,d.crownL],[0,d.crownL-1.2],[1.85,d.crownL-1.2]]),{uses:[{at:on(X),...across}],process:'Turned',note:'Screws down on the tube. Grip knurling not included.'})
 add('Crown','Crown tube',metal,T([[1.05,0],[1.75,0],[1.75,X+d.crownL-1.7-thread-.1],[1.05,X+d.crownL-1.7-thread-.1]]),{uses:[{at:on(thread+.1),...across}],process:'Turned, pressed or bonded'})
 add('Crown','Crown gasket','FKM',{turned:circle([.8,0],.25)},{uses:[{at:on(r+.6),...across,ref:'Crown gasket 1'},{at:on(r+1.3),...across,ref:'Crown gasket 2'}],make:'Buy',process:'Moulded',note:'Two seals on the crown stem.'})
 add('Crown','Winding stem','Hard steel',{turned:disc(.55,0,X+d.crownL-1.2-7)},{uses:[{at:on(7),...across}],process:'Turned',make:'Buy'})
 add('Strap','Spring bar','Hard steel',T([[0,0],[.5,0],[.5,.6],[.9,.6],[.9,d.W+.64],[.5,d.W+.64],[.5,d.W+1.24],[0,d.W+1.24]]),{uses:[1,-1].map(j=>({at:[-d.W/2-.62,j*(d.L/2-1.45),z0+1.5],z:[1,0,0],x:[0,1,0],ref:j>0?'Spring bar 12':'Spring bar 6'})),make:'Buy',process:'Turned'})
 // Movement. caliber.js looks from the back, so x is mirrored here and the plate is turned to meet the crown.
 const c=caliber(d),level=h=>seat-(h+1.5),shafts={}
 const place=(x,y)=>{const u=-x;return [u*Math.cos(turn)-y*Math.sin(turn),u*Math.sin(turn)+y*Math.cos(turn)]}
 const BORE={centre:.32,hourWheel:.75},SHAFT=.12
 for(const p of c.parts){
  const [x,y]=place(p.x,p.y),label=p.id.replace(/([A-Z])/g,' $1').replace(/^./,q=>q.toUpperCase()).replace(/ ([A-Z])(?=[a-z])/g,(m,q)=>' '+q.toLowerCase())
  // Half a turn about the vertical axis brings the back view to the front, then the plate angle follows.
  const use={at:[x,y,level(p.h1)],x:[Math.cos(pi+turn-p.phase),Math.sin(pi+turn-p.phase),0]}
  const z=p.h1-p.h0,b=p.arbor==='centre'?.32:p.arbor==='hourWheel'?.42:SHAFT,x0={uses:[use],process:p.teeth?'Hobbed':'Turned',gear:p.teeth&&p.module?{teeth:p.teeth,module:p.module,tip:2*p.tip,pitch:2*p.radius}:undefined}
  if(p.kind==='wheel'||p.kind==='pinion'){const g=outline(p),small=p.radius-1.4*p.module<b+.03
   if(!shafts[p.arbor])shafts[p.arbor]=[x,y]
   add('Movement',label,p.kind==='wheel'&&!['ratchet','crownWheel'].includes(p.id)?'Brass':'Hard steel',P(g,small?[]:p.id==='barrel'?[circle([0,0],c.drum,false)]:p.kind==='wheel'?wheelHoles(p,b):[circle([0,0],b,false)],0,z),x0)}
  else if(p.id==='drum')add('Movement','Barrel drum','Brass',{turned:path([[SHAFT,0],[p.radius,0],[p.radius,z],[SHAFT,z]])},{...x0,note:'Envelope of drum, cover and mainspring.'})
  else if(p.id==='balance')add('Movement','Balance rim','Brass',{turned:disc(p.radius,0,z,p.radius-.5)},{...x0,note:'Rim only.'})
  else if(p.id==='rotor'){const o={start:[p.radius,0],segs:[{to:[-p.radius,0],c:[0,0],ccw:true},{to:[-p.radius+2.6,0]},{to:[p.radius-2.6,0],c:[0,0],ccw:false},{to:[p.radius,0]}]};add('Movement','Rotor weight','Tungsten',P(o,[],0,z),{...x0,process:'Milled',note:'Weight only, without its bridge and bearing.'})}}
 for(const p of out){p.volume=volume(p);p.density=DENSITY[p.material];p.mass=p.volume*p.density/1000;p.materialName=NAMES[p.material]||p.material;p.qty=p.uses.length;if(METALS[p.material]&&p.group==='Hands'||p.group==='Dial'&&METALS[p.material])p.materialName='Brass, '+p.material.toLowerCase()+' finish',p.density=DENSITY.Brass,p.mass=p.volume*p.density/1000}
 return out}
// Design features that the parts do not include yet, so nobody orders an incomplete set without knowing.
export const missing=d=>['movement plates and bridges','clasp and strap',d.guards==='On'&&'crown guards',d.pushers==='On'&&'pushers',d.gmtHand==='On'&&'GMT hand',d.subdials!=='None'&&'sub-dial hands',['Roman','Arabic','3-6-9'].includes(d.marker)&&'applied numerals',d.date!=='None'&&'date disc',d.magnifier==='On'&&d.date!=='None'&&'date magnifier'].filter(Boolean)
const volume=p=>p.turned?volRevolve(p.turned):p.plate?[p.plate.outer,...p.plate.holes].reduce((A,q)=>A+area(q),0)*(p.plate.z1-p.plate.z0):area(p.middle.outer)*(p.middle.z1-p.middle.z0)+volRevolve(p.middle.profile)-p.middle.pockets.reduce((v,q)=>v+pi*q.r*q.r*q.depth,0)

const COLOR={Sapphire:[.8,.9,.95],Brass:[.85,.68,.35],FKM:[.1,.1,.1],Nylon:[.92,.92,.88],Ceramic:[.08,.09,.11],Tungsten:[.45,.45,.47],'Hard steel':[.7,.71,.73]}
export function step(d,stamp=new Date().toISOString().slice(0,19)){
 const w=writer(d.brandText||'Watch',stamp),groups={}
 for(const p of parts(d)){
  const b=p.turned?w.revolve(p.name,p.turned):p.plate?w.extrude(p.name,p.plate.outer,p.plate.holes,p.plate.z0,p.plate.z1):w.flanged(p.name,p.middle.outer,p.middle.z0,p.middle.z1,p.middle.profile,p.middle.pockets)
  const hex=METALS[p.material]?.[0],rgb=COLOR[p.material]||[hex>>16&255,hex>>8&255,hex&255].map(v=>v/255),part=w.part(p.id,p.name,b,rgb)
  for(const u of p.uses)(groups[p.group]??=[]).push({part,...u,ref:u.ref||p.name})}
 const subs=Object.entries(groups).map(([g,uses],i)=>({part:w.assembly('TF-'+(900+i),g,uses),ref:g}))
 w.assembly('TF-000','Watch '+(d.brandText||''),subs);return w.text()}

const cell=t=>{t=String(t??'');if(/^[=+\-@]/.test(t))t="'"+t;return /[",\n]/.test(t)?'"'+t.replaceAll('"','""')+'"':t}
export function bom(d){
 const rows=[['Part','Assembly','Name','Quantity','Material','Volume each mm3','Mass each g','Process','Make or buy','Note']]
 for(const p of parts(d))rows.push([p.id,p.group,p.name,p.qty,p.materialName,p.volume.toFixed(2),p.mass.toFixed(3),p.process,p.make,[p.note,p.gear&&p.gear.teeth+' teeth, module '+p.gear.module.toFixed(4)].filter(Boolean).join(' ')])
 return '\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')}
export const headMass=d=>parts(d).reduce((m,p)=>m+p.mass*p.qty,0)

// Everything worth warning about, as [part, sentence].
export function checks(d){
 const out=[],add=(g,t)=>out.push([g,t]),s=stack(d),need=crystalNeed(d,s),c=caliber(d),f=performance(d,c)
 if(d.crystalT<need-1e-9)add('Crystal','The crystal is too thin for '+d.depth+' m. It needs about '+(Math.ceil(need*10)/10).toFixed(1)+' mm.')
 if(s.neck-s.under<.4)add('Crystal','The crystal is too thin for its gasket to grip. Use '+(d.crystalT+.4-(s.neck-s.under)).toFixed(1)+' mm or more with this bezel.')
 if(s.room<ROTOR_AIR)add('Case','The movement does not fit: '+(s.room<0?'it needs '+(ROTOR_AIR-s.room).toFixed(2)+' mm more height.':'only '+s.room.toFixed(2)+' mm is left between the rotor and the back, and it needs '+ROTOR_AIR+' mm.'))
 if(s.threadL/.5<2.5)add('Back','The caseback thread has only '+Math.max(0,s.threadL/.5).toFixed(1)+' turns. Use at least 2.5, with a taller case.')
 if(s.crownZ-1.75<s.mid[0]+.4)add('Crown','The crown tube breaks through the bottom of the case. Make the case taller or the crystal thinner.')
 if(d.crownD/2>s.crownZ+s.top)add('Crown','The crown reaches below the caseback.')
 if(s.crownZ-d.crownD/2<-s.top+.4&&d.crownD/2<=s.crownZ+s.top)add('Crown','The crown almost touches the wrist side of the case.')
 // The crown and its grip seen from the front, tested against the lug beside it.
 {const u=CROWN[d.crownAt]*rad,xi=d.W/2+.12,X=s.r+.2,R=d.crownD/2;let hit=false
  for(let i=0;i<=12;i++)for(const v of [-R,R]){const l=X+d.crownL*i/12,x=l*Math.cos(u)-v*Math.sin(u),y=l*Math.sin(u)+v*Math.cos(u);if(Math.abs(x)>xi&&Math.abs(y)<d.L/2&&lugAt(d,s.rc,Math.abs(x),Math.abs(y)))hit=true}
  if(hit)add('Crown','The crown runs into the lug. Use a smaller crown, or put it at 3 or 9 o\'clock.')}
 const bar=d.L/2-1.45-.9-s.rc;if(bar<1)add('Case','Only '+bar.toFixed(2)+' mm between the spring bars and the case, so a strap will not fit. Lengthen the lugs.')
 const at=datePos(d);if(at&&Math.hypot(at[0],at[1])+1.3>PLATE)add('Dial','The date window sits outside the date ring of a '+(2*PLATE).toFixed(1)+' mm movement. Use a smaller crystal or remove the date.')
 if(Math.abs(c.fourthRpm-1)>1e-6||Math.abs(c.vph-28800)>.01)add('Movement','The gear ratios run at '+Math.round(c.vph)+' vph with a seconds hand at '+c.fourthRpm.toFixed(3)+' rpm. A 4 Hz movement needs 28800 and 1.')
 for(const x of c.clashes.slice(0,2))add('Movement',words(x.a)+' runs into the '+(x.b==='case'?'edge of the plate':words(x.b).toLowerCase())+'.')
 if(f.geared>f.energy*1.05)add('Movement','The gears allow '+f.geared.toFixed(0)+' h but the mainspring can only feed this balance for about '+f.energy.toFixed(0)+' h.')
 if(d.amplitude>315)add('Movement','A balance swing over 315° risks the pallet knocking. Aim for 270 to 310°.')
 if(d.amplitude<220)add('Movement','A balance swing under 220° keeps poor time. Aim for 270 to 310°.')
 return out}
const words=id=>id.replace(/([A-Z])/g,' $1').toLowerCase().replace(/^./,q=>q.toUpperCase())

// SVG path of a line and arc outline. map turns a point into page coordinates and flips says whether it mirrors.
export function trace(p,map=q=>q,flips=true){
 const n=v=>+v.toFixed(4),at=q=>map(q).map(n).join(' ');let s='M'+at(p.start)
 for(const g of segs(p)){
  if(!g.c){s+='L'+at(g.to);continue}
  const [a,b]=arcSweep(g),q=Math.hypot(g.from[0]-g.c[0],g.from[1]-g.c[1]),A=map(g.from),B=map(g.c),R=n(Math.hypot(A[0]-B[0],A[1]-B[1])),sw=(b>a)!==flips?1:0,m=(a+b)/2
  if(Math.abs(b-a)>3)s+=`A${R} ${R} 0 0 ${sw} ${at([g.c[0]+q*Math.cos(m),g.c[1]+q*Math.sin(m)])}`
  s+=`A${R} ${R} 0 0 ${sw} ${at(g.to)}`}
 return s+'Z'}
// Half profile of a part on the plane through 3 and 9 o'clock, for parts that turn around the watch axis.
export const halfProfile=p=>p.middle?{start:p.middle.profile.start,segs:[...p.middle.profile.segs,{to:[p.middle.rc,p.middle.z0]},{to:[p.middle.rc,p.middle.z1]},{to:p.middle.profile.start}]}:p.turned
