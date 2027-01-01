// The watch as buildable parts: one set of dimensions that fits together, exact outlines for every part,
// and what follows from them (STEP file, parts list, part drawings, section, engineering checks). No Three.js.
// Units are mm. z rises toward the crystal, with the watch height centred on 0. Profiles are [radius,z].
import {caliber,performance,outline} from './caliber.js'
import {writer,path,circle,segs,area,volRevolve,arcSweep} from './step.js'
import {CROWN,METALS,ROMAN,datePos,skipMarker,handOutline,subdialsAt,pusherAngle,glyph,accentHex,backWords} from './watchparts.js'
import {movement,mismatches,handLevels} from './movements.js'
import {bandParts,bandOrder,isMetalBand} from './band.js'
const pi=Math.PI,tau=pi*2,rad=pi/180
const DIAL=.4,HANDS=1.65,AIR=.35,ROTOR_AIR=.35
const INSERT=['Dive','GMT','Tachymeter']

// Every level and radius that parts share. The 3D model, the section and the exports all read these.
export function stack(d){
 const top=d.H/2,r=d.D/2,rc=r-.3,a=d.aperture/2,m=movement(d),lift=d.gmtHand==='On'?.3:0,face=top-d.crystalT-Math.max(AIR+HANDS+lift,m.posts?m.posts[2]-DIAL+.3:0),seat=face-DIAL
 const crownZ=seat-m.stem,mid=[-top+2.2,Math.max(top-4.3,crownZ+2.05)],back=-top+d.backT,rotor=seat-m.height,insert=INSERT.includes(d.bezelType)
 const neck=insert?top-1.6:top-1.05,under=top-d.crystalT,bore=a+.4,thread=a+.85
 const threadL=Math.min(1.9,crownZ-.6-mid[0]-.2)
 return {top,r,rc,a,face,seat,mid,crownZ,back,rotor,neck,under,bore,thread,threadL,insert,open:2*(a-.5),room:rotor-back,lift,movement:m,plate:m.fit/2,crownX:r+.2}}
// Gap between crown and case. Sellita asks for 0.02 to 0.10.
const CROWN_GAP=.06
// Crown shoulder and guards seen from the front with the crown along +x, and the heights they stand between. The 3D view and the CAD file share them.
export function guards(d,s=stack(d)){
 const {r,rc}=s,w=d.crownD/2+.28,x0=rc-3,x1=s.crownX-CROWN_GAP
 // A flat shoulder brings the case out to the crown, so that a knock pushes on the case and not on the stem.
 const shoulder={path:{start:[x0,-w],segs:[[x1,-w],[x1,w],[x0,w],[x0,-w]].map(to=>({to}))},z0:s.mid[0]+.3,z1:s.mid[1]-.1}
 if(d.guards!=='On')return [shoulder]
 const y0=d.crownD/2+.3,q=Math.asin(Math.min(.95,(y0+4.2)/rc)),e=[(rc-.2)*Math.cos(q),(rc-.2)*Math.sin(q)],flip=v=>[v[0],-v[1]]
 const p={start:[rc-2.2,y0],segs:[{to:[r+1.5,y0]},{to:[r+1.9,y0+.9],b:[[r+1.9,y0],[r+2,y0+.4]]},{to:e,b:[[r+1.6,y0+2.4],[e[0]+.9,e[1]-1.3]]},{to:[(rc-2.2)*Math.cos(q),(rc-2.2)*Math.sin(q)]},{to:[rc-2.2,y0]}]}
 const z0=Math.max(s.mid[0],s.crownZ-2.1),z1=Math.min(s.mid[1],s.crownZ+2.1)
 return [shoulder,{path:p,z0,z1},{path:back({start:flip(p.start),segs:p.segs.map(g=>({to:flip(g.to),...(g.b&&{b:g.b.map(flip)})}))}),z0,z1}]}
// Lugs seen from the side. They leave the case level at `from` and fall toward the wrist by these amounts at the tip.
export const lugs=d=>({from:9,tip:d.L/2,top:.9+1.2*d.lugDrop,bottom:.5*d.lugDrop})
export const barHeight=(d,s=stack(d))=>{const l=lugs(d);return s.mid[0]-l.bottom*((l.tip-1.45-l.from)/(l.tip-l.from))**2+1.4}

// Sapphire plate resting on its edge (Crystran window formula). The pressure includes the 25% overload of a dive watch test.
const pressure=depth=>1.25*.01*depth
export const crystalStress=(d,s=stack(d))=>1.125*s.open**2*pressure(d.depth)/(4*d.crystalT**2)
export const crystalNeed=(d,s=stack(d))=>s.open*Math.sqrt(2*1.125*pressure(d.depth)/(4*276))

export const DENSITY={Steel:8,Black:8,Titanium:4.43,Gold:15.4,'Rose gold':15,Bronze:8.8,Sapphire:3.98,Brass:8.47,FKM:1.85,Copper:8.94,Nylon:1.15,'Hard steel':7.85,Tungsten:17.5,Ceramic:6.05}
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

// Solid operations for the CAD engine (cad.py). `turned`, `plate` and `middle` stay as the simpler offline shapes.
const rev=(p,x)=>({revolve:Array.isArray(p)?path(p):p,...x}),ext=(outer,z0,z1,holes=[],x)=>({extrude:{outer,holes,z0,z1},...x})
// A grip around a turned part: n rounded grooves of the given depth.
function toothed(R,n,depth,share=.3){
 const segs=[],h=tau/n*share,q=(w=>(w*w+depth*depth)/(2*depth))(R*Math.sin(h)),C=R*Math.cos(h)-depth+q,at=(r,a)=>[r*Math.cos(a),r*Math.sin(a)]
 for(let i=0;i<n;i++){const a=i*tau/n;segs.push({to:at(R,a+h),c:at(C,a),ccw:false},{to:at(R,a+tau/n-h),c:[0,0],ccw:true})}
 return {start:at(R,-h),segs}}
// Font shapes to exact outlines.
function glyphPath(shape,want){
 const e=(p,q,t)=>[p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t],first=shape.curves[0],p0=first.v0||first.v1,segs=shape.curves.map(k=>k.v0?{to:[k.v2.x,k.v2.y],b:[e(k.v0,k.v1,2/3),e(k.v2,k.v1,2/3)]}:{to:[k.v2.x,k.v2.y]}),last=segs.at(-1).to
 if(Math.hypot(last[0]-p0.x,last[1]-p0.y)>1e-6)segs.push({to:[p0.x,p0.y]});else segs.at(-1).to=[p0.x,p0.y]
 const p={start:[p0.x,p0.y],segs};return area(p)*want>0?p:back(p)}
const SUPPLIER={Case:'Case maker',Bezel:'Case maker',Back:'Case maker',Crown:'Case maker',Crystal:'Crystal maker',Dial:'Dial maker',Hands:'Hand maker',Movement:'Movement supplier',Strap:'Strap supplier'}

// The parts list. Each part has one body: turned (closed profile), plate (outline and holes between z0 and z1),
// or middle (outline with a turned bore), and `cad` when it needs cuts or joins on top. `uses` says where each copy sits.
// `key` holds the sizes that decide whether the watch works: [what, nominal, minus, plus, why, how to measure].
export function parts(d){
 const s=stack(d),{top,r,rc,a,face,seat,mid,crownZ,neck,under,bore,thread,threadL,lift,plate}=s,m=s.movement,out=[],turn=CROWN[d.crownAt]*rad,metal=d.caseMetal,hands=d.handMetal
 const add=(group,name,material,body,x={})=>{const p={id:'TF-'+String(out.length+10).padStart(3,'0'),group,name,material,uses:[{}],make:'Make',supplier:SUPPLIER[group],...body,...x};out.push(p);return p}
 const T=pts=>({turned:path(pts)}),P=(outer,holes,z0,z1)=>({plate:{outer,holes,z0,z1}}),D2=v=>+(2*v).toFixed(2)
 const R=d.crownD/2,X=s.crownX,dir=u=>({z:[Math.cos(u),Math.sin(u),0],x:[0,0,1]}),spot=(x,u=turn)=>[x*Math.cos(u),x*Math.sin(u),crownZ],across=dir(turn),on=spot
 const rod=(radius,x0,x1,u=turn)=>rev(disc(radius,0,x1-x0),{at:spot(x0,u),...dir(u)}),barZ=barHeight(d,s),z0=mid[0],zt=z0+threadL,zi=s.back
 const open={start:[a+1.17,mid[1]],segs:[[a+1.17,neck],[a+.42,neck],[a+.42,under],[a-.5,under],[a-.5,face],[bore,face],[bore,zt+.15],[thread,zt+.15],[thread,z0]].map(to=>({to}))}
 const l=lugs(d),plan=caseOutline(d,rc),push=d.pushers==='On'?[-1,1].map(k=>turn+k*pusherAngle(d)*rad):[]
 // Lug side view: level across the case, then a parabola down to the tips.
 const third=(k,z)=>[l.from+(l.tip-l.from)*k/3,z],flipY=v=>[-v[0],v[1]],low=z0-l.bottom,high=mid[1]-l.top,edge=l.tip+.001
 const under1=[third(1,z0),third(2,z0-l.bottom/3)],over1=[third(2,mid[1]-l.top/3),third(1,mid[1])]
 const side={start:[l.from,z0],segs:[{to:[edge,low],b:under1},{to:[edge,high]},{to:[l.from,mid[1]],b:over1},{to:[-l.from,mid[1]]},{to:[-edge,high],b:over1.map(flipY).reverse()},{to:[-edge,low]},{to:[-l.from,z0],b:under1.map(flipY).reverse()},{to:[l.from,z0]}]}
 const turns=clicker(d,s)
 const guard=g=>ext(g.path,g.z0,g.z1,[],{x:[Math.cos(turn),Math.sin(turn),0]})
 const body={cut:[{fuse:[{common:[ext(plan,z0-l.bottom-1,mid[1]),ext(side,-40,40,[],{x:[0,1,0],z:[1,0,0]})]},...guards(d,s).map(guard),rev(disc(a+1.17,mid[1]-1,neck))]},
  rev(disc(rc+.02,z0-6,z0)),rev([[0,z0-3],[thread,z0-3],[thread,zt+.15],[bore,zt+.15],[bore,face],[a-.5,face],[a-.5,under],[a+.42,under],[a+.42,neck+2],[0,neck+2]]),
  ...(turns?[rev(turns.groove),...turns.pins.map(q=>rev(disc(.2,mid[1]-1,mid[1]+1),{at:[...q,0]}))]:[]),
  rod(1.05,bore-1,thread+.2),rod(1.75,thread+.1,r+3),rod(R+.2,X-CROWN_GAP,r+9),...push.flatMap(u=>[rod(.8,bore-1,thread+.2,u),rod(1.2,thread+.1,r+3,u)]),
  ...[-1,1].flatMap(i=>[-1,1].map(j=>rev(disc(.525,0,.9),{at:[i*(d.W/2-.08),j*(d.L/2-1.45),barZ],z:[i,0,0],x:[0,0,1]})))]}
 const finish={Brushed:'satin brushed, polished chamfers',Polished:'mirror polished',Blasted:'fine bead blasted'}[d.caseFinish]+(metal==='Black'?', then black DLC':'')
 add('Case','Case middle',metal,{middle:{outer:plan,z0:mid[0],z1:mid[1],profile:open,rc,pockets:[-1,1].flatMap(i=>[-1,1].map(j=>({at:[i*(d.W/2+.12),j*(d.L/2-1.45),barZ],r:.525,depth:.7})))},cad:body},{process:'Milled and turned',finish,note:'Back thread M'+D2(thread)+' x 0.5. Break all sharp edges 0.1.',blank:'This page shows the turned body and the plan of the lugs. The lug curve, crown guards and crown hole are in the STEP file made with the CAD engine.',
  holes:[['Crown tube','Ø3.5 H7, axis '+(crownZ-z0).toFixed(2)+' above the bottom face, at '+d.crownAt],['Spring bars, 4 blind','Ø1.05 x 0.7 deep, '+(d.L/2-1.45).toFixed(2)+' from the centre line, '+(barZ-z0).toFixed(2)+' above the bottom face']],
  key:[['Crystal gasket seat Ø',D2(a+.42),0,.02,'Crystal press fit and seal','Bore gauge'],['Dial and movement bore Ø',D2(bore),0,.03,'Movement and dial sit centred','Bore gauge'],['Crystal ledge to dial seat',under-face,-.03,.03,'Hand clearance','Height gauge'],['Dial seat to bottom face',face-z0,-.03,.03,'Rotor clearance','Height gauge'],['Crown tube hole Ø',3.5,0,.012,'Tube press fit and seal','Pin gauge'],['Crown tube axis above bottom face',crownZ-z0,-.03,.03,'Stem runs straight into the movement','CMM'],['Back thread Ø',D2(thread),0,.03,'Back screws home','Thread gauge'],['Width between lugs',d.W+.24,0,.1,'Strap fits without play','Caliper'],['Spring bar hole Ø',1.05,0,.05,'Bar tip seats fully','Pin gauge']]})
 const click=turns,ai=a+.7,ao=r-.62,bezel=path(s.insert?[[a+1.3,mid[1]+.1],[r-.02,mid[1]+.1,.15],[r-.02,top-1.45,.15],[r-.3,top-1.05,.1],[ao,top-1.05],[ao,top-1.55],[ai,top-1.2],[ai,top-.7],[a+.45,top-.7],[a+.45,top-1.55],[a+1.3,top-1.55]]
  :[[a+1.3,mid[1]+.1],[r-.3,mid[1]+.1],[r-.3,top-2.2,.3],[(r+a)/2+.6,top-.95,.3],[a+.45,top-.7],[a+.45,top-1],[a+1.3,top-1]]),grip=['Dive','GMT'].includes(d.bezelType)
 add('Bezel','Bezel',metal,{turned:bezel,...(grip&&{cad:{cut:[{common:[rev(bezel),ext(toothed(r-.02,120,.28),mid[1]-1,top+1)]},ext(click.ratchet,mid[1]-1,mid[1]+.6),rev(click.groove)]}})},{process:grip?'Turned, grip milled':'Turned',finish,note:click?'120 clicks'+(d.bezelType==='Dive'?', turning counter-clockwise only':', both ways')+'. Snaps over the retaining wire. Ratchet Ø'+(2*click.Rt).toFixed(2)+', 0.25 deep, in the underside.':d.bezelType==='Fluted'?'Fluting is not in the model. Agree it with the case maker.':'',
  key:[['Bore Ø over case neck',D2(a+1.3),0,.03,'Turns or seats without play','Bore gauge'],...(s.insert?[['Insert seat outer Ø',D2(ao),0,.03,'Insert fit','Bore gauge']]:[])]})
 if(click){
  add('Bezel','Bezel click spring','Hard steel',P(click.spring,click.pins.map(q=>circle(q,.2,false)),mid[1]+.12,mid[1]+.42),{process:'Laser cut or etched from spring steel, hardened',note:'Lies on the case under the bezel. Agree the click force on samples: change the thickness or the arm length.',key:[['Thickness',.3,-.01,.01,'Click force','Micrometer'],['Arm tip radius',click.tip,-.03,.03,'Reaches into the ratchet','Vision']]})
  add('Bezel','Click spring pin','Hard steel',{turned:disc(.2,0,1.4)},{uses:click.pins.map((q,i)=>({at:[...q,mid[1]-1],ref:'Click spring pin '+(i+1)})),process:'Turned, pressed into the case',note:'Ø0.40.'})
  add('Bezel','Bezel retaining wire','Hard steel',{turned:circle([a+1.235,click.wireZ],.25)},{process:'Wire formed',note:'Ø0.50 spring steel wire. Drawn as a closed ring: leave a gap so that it can open over the case neck.',key:[['Wire Ø',.5,-.01,.01,'Bezel holds and turns without rattle','Micrometer']]})}
 if(s.insert)add('Bezel','Bezel insert',d.bezel==='Steel'?metal:'Ceramic',T([[ai,top-1.2],[ao,top-1.55],[ao,top-1.12],[ai,top-.8]]),{process:'Ground and engraved',finish:d.bezel==='Steel'?finish:'polished',note:d.bezelType+' scale, see the front drawing.',key:[['Outer Ø',D2(ao),-.05,-.03,'Insert fit','Micrometer']]})
 const sag=d.crystal==='Domed'?1:d.crystal==='Box'?1.1:0,dome=(z,h)=>{const q=(a*a+h*h)/(2*h);return {to:[0,z+h],c:[0,z+h-q],ccw:true}}
 add('Crystal','Crystal','Sapphire',{turned:{start:[0,under],segs:[{to:[a-.15,under]},{to:[a,under+.15]},...(d.crystal==='Domed'?[{to:[a,top]},dome(top,sag)]:d.crystal==='Box'?[{to:[a,top+.8]},dome(top+.8,.3)]:[{to:[a,top-.15]},{to:[a-.15,top]},{to:[0,top]}]),{to:[0,under]}]}},{process:'Ground and polished',make:'Buy',finish:'polished, anti-reflective coating inside',note:d.crystalT+' mm thick for '+d.depth+' m',key:[['Outer Ø',D2(a),-.02,.02,'Crystal press fit and seal','Micrometer'],['Thickness',d.crystalT,-.05,.05,'Strength and hand clearance','Micrometer']]})
 add('Crystal','Crystal gasket','Nylon',T([[a,under],[a+.42,under],[a+.42,neck-.05],[a,neck-.05]]),{process:'Moulded',make:'Buy',supplier:'Case maker',note:'Drawn at its pressed size. The gasket maker sets the free size for a 0.05 to 0.10 squeeze.'})
 const feet=(m.feet||[]).map(([x,y])=>[x*Math.cos(turn)-y*Math.sin(turn),x*Math.sin(turn)+y*Math.cos(turn)]),at=datePos(d),W=m.window,holes=[circle([0,0],m.hole/2,false),...subdialsAt(d).map(([x,y])=>circle([x,y],.35,false))];if(at)holes.push(back(box(at[0]-W[0]/2,at[1]-W[1]/2,at[0]+W[0]/2,at[1]+W[1]/2)))
 add('Dial','Dial','Brass',P(circle([0,0],a+.3),holes,seat,face),{process:'Stamped, finished and printed',finish:d.dialFinish.toLowerCase()+', '+(d.dial==='Custom'?d.dialColor:d.dial),note:(feet.length?'Two copper feet, see their own page.':'Two feet to the movement maker\'s dial drawing.')+' Artwork is in the dial folder.',key:[['Outer Ø',D2(a+.3),-.05,0,'Drops into the case','Micrometer'],['Thickness',DIAL,-.02,.02,'Hand clearance','Micrometer'],['Centre hole Ø',m.hole,0,.06,'Clears the hour wheel','Pin gauge'],...(at?[['Date window centre from middle',m.date,-.05,.05,'Date sits in its window','Vision']]:[])]})
 const footL=m.footL||FOOT
 if(feet.length)add('Dial','Dial foot','Copper',{turned:disc(m.foot/2,0,footL)},{uses:feet.map((q,i)=>({at:[...q,seat],z:[0,0,-1],ref:'Dial foot '+(i+1)})),process:'Turned, soldered or welded on',note:'Position from the dial centre, crown at 3 o\'clock, seen from the front: '+m.feet.map(q=>q.map(v=>v.toFixed(2)).join(', ')).join(' and ')+(m.footL?'. Length '+m.footL+' +0 / -0.10.':'. Confirm the position and the length with '+m.maker+'.'),key:[['Foot Ø',m.foot,-.014,0,'Enters the movement','Micrometer'],['Distance between the feet',Math.hypot(feet[0][0]-feet[1][0],feet[0][1]-feet[1][1]),-.03,.03,'Both feet enter together','Vision']]})
 const L=face,q=d.markerSize,note1='Two pins 0.3 mm, riveted or glued. Luminous fill '+d.lumeColor+'.'
 {const bars=[],dots=[],text=d.marker==='Roman'||d.marker==='Arabic'
  for(let i=1;i<12;i++){if(skipMarker(d,i)||text||d.marker==='3-6-9'&&i%3===0)continue;const u=i*30*rad;(d.marker==='Round'&&i%3?dots:bars).push({at:[(a-3)*Math.sin(u),(a-3)*Math.cos(u),L],x:[Math.cos(u),-Math.sin(u),0],ref:'Marker '+i})}
  if(dots.length)add('Dial','Round marker',hands,{turned:disc(.99*q,0,.42)},{uses:dots,process:'Turned, diamond cut',note:note1})
  if(bars.length)add('Dial','Baton marker',hands,P(box(-.73*q,-1.51*q,.73*q,1.51*q,.1),[],0,.42),{uses:bars,process:'Diamond cut',note:note1})
  if(!text)add('Dial','Marker at 12',hands,P(path([[-1.84*q,1.43*q,.05],[0,-1.8*q,.05],[1.84*q,1.43*q,.05]]),[],0,.42),{uses:[{at:[0,a-3.4,L]}],process:'Diamond cut',note:note1})
  const pieces={}
  for(let i=0;i<12;i++){if(skipMarker(d,i)||!text&&!(d.marker==='3-6-9'&&i&&i%3===0))continue
   const u=i*30*rad,roman=d.marker==='Roman',word=roman?ROMAN[i]:String(i||12),size=(roman?2.1:2.5)*q,ring=roman?a-3:a-3.3,k=roman?u:0,all=[...word].map(c=>glyph(c,size)),wide=all.reduce((n,g)=>n+g.width,0);let x=-wide/2
   for(const [j,c] of [...word].entries()){(pieces[c]??={shapes:all[j].shapes,uses:[]}).uses.push({at:[ring*Math.sin(u)+x*Math.cos(k)-size/2*Math.sin(k),ring*Math.cos(u)-x*Math.sin(k)-size/2*Math.cos(k),L],x:[Math.cos(k),-Math.sin(k),0],ref:'Numeral '+word});x+=all[j].width}}
  for(const c in pieces)for(const g of pieces[c].shapes)add('Dial','Numeral '+c,hands,P(glyphPath(g,1),g.holes.map(h=>glyphPath(h,-1)),0,.3),{uses:pieces[c].uses,process:'Diamond cut or electroformed',note:'Supplied on a carrier film in position.'})}
 // Hands. Each has a pipe that presses on its post, sized to the movement.
 const point=deg=>({x:[Math.cos(deg*rad),-Math.sin(deg*rad),0]}),blade=(len,wide,b)=>handOutline(d.hands,len,wide,1,b),[bh,bm,bs]=m.bores
 const hand=(name,outer,thick,hole,pipe,z,deg,x={})=>add('Hands',name,x.material||hands,{...P(outer,[circle([0,0],hole/2,false)],0,thick),...(pipe>0&&{cad:{cut:[{fuse:[ext(outer,0,thick),rev(disc(hole/2+(hole>.5?.2:.12),-pipe,thick))]},rev(disc(hole/2,-pipe-1,thick+1))]}})},{uses:[{at:[...(x.at||[0,0]),L+z],...point(deg)}],process:'Stamped, diamond cut',key:[['Hole Ø',hole,-.01,0,'Holds on its post. Agree the squeeze with the hand maker','Pin gauge']],note:x.note||'Fill the blade recess with luminous paint '+d.lumeColor+'. Recess depth 0.08.'})
 const [hz,mz,sz]=handLevels(d)
 hand('Hour hand',handPath(blade(a*d.hourLen/100,1.7*d.handW,-1),Math.max(1.25,bh/2+.3)),.17,bh,lift?.1:.3,hz,(d.hour%12+d.minute/60)*30)
 hand('Minute hand',handPath(blade(a*d.minLen/100,1.36*d.handW,-1),Math.max(1.05,bm/2+.3)),.17,bm,.1,mz,d.minute*6)
 if(lift){const h=.8*a;hand('GMT hand',handPath([[.17,-1],[.17,h-2.6],[1.15,h-2.55],[0,h]],1.3),.12,m.gmt||1.8,.08,.54,(d.gmtHour+d.minute/60)*15,{note:'Colour '+accentHex(d)+'.'})}
 if(d.secondHand!=='None'&&d.subdials!=='Small seconds')hand('Seconds hand',secondsPath(a),.12,bs,.15,sz,d.subdials==='Chronograph'?0:d.second*6,{material:'Brass',note:'The tail is sized to balance the hand on its pivot. Colour '+accentHex(d)+'.'})
 for(const [i,[x,y,Q]] of subdialsAt(d).entries())hand('Sub-dial hand '+(d.subdials==='Small seconds'?'seconds':i+1),handPath([[.1,-1],[.1,Q*.8-.3],[0,Q*.85]],.35),.1,.2,.1,.15,d.subdials==='Small seconds'?d.second*6:0,{at:[x,y],note:'Hole size and position to the movement maker\'s drawing.'})
 const Rf=Math.max(rc-.8,a+2.3),solid=d.back==='Solid',glass=Math.min(13,thread-1.4)
 const rim=[[Rf-1.2,-top,.15],[Rf,-top+1.2,.15],[Rf,z0],[a+1.9,z0],[a+1.9,z0-.62],[a+.95,z0-.62],[a+.95,z0],[thread,z0],[thread,zt],[thread-.9,zt],[thread-.9,zi]],backP=path(solid?[[0,-top],...rim,[0,zi]]:[[glass-.65,-top],...rim,[glass+.35,zi],[glass+.35,-top+.5],[glass-.65,-top+.5]])
 add('Back',solid?'Caseback':'Caseback ring',metal,{turned:backP,cad:{cut:[rev(backP),...Array.from({length:6},(_,i)=>ext(box(Rf-2,-1,Rf+2,1),-top-1,-top+.7,[],{x:[Math.cos(i*tau/6),Math.sin(i*tau/6),0]}))]}},{process:'Turned, notches milled',finish,note:'Thread M'+D2(thread)+' x 0.5, '+(threadL/.5).toFixed(1)+' turns. Six key notches 2 x 0.7. Engraving: '+([d.backText,solid&&d.backCenter].filter(Boolean).join(' / ')||'none')+', '+ENGRAVE+' deep.',key:[['O-ring groove depth',.62,-.02,.02,'Seal squeeze, about 23%','Height gauge'],['O-ring groove width',.95,0,.05,'Room for the O-ring','Vision'],['Thread Ø',D2(thread),-.05,-.02,'Back screws home','Thread gauge'],['Inner face above wrist side',d.backT,-.03,.03,'Rotor clearance','Height gauge']]})
 if(!solid){add('Back','Back crystal','Sapphire',{turned:disc(glass,-top+.5,zi-.1)},{process:'Ground and polished',make:'Buy',supplier:'Crystal maker',finish:'polished'});add('Back','Back crystal gasket','Nylon',{turned:disc(glass+.35,-top+.5,zi-.1,glass)},{process:'Moulded',make:'Buy'})}
 add('Back','Caseback O-ring','FKM',{turned:circle([a+1.4,z0-.22],.4)},{make:'Buy',process:'Moulded',note:'0.80 section in a 0.62 groove: 22% squeeze. Shown uncompressed.',key:[['Section Ø',.8,-.03,.03,'Seal squeeze','Vision']]})
 if(seat-zt>.3&&bore-plate>.4){const o=m.over/2+.05,deep=(m.shape?1.2:.4)+.02,ring=path([[plate+.03,zt+.05],[bore-.1,zt+.05],[bore-.1,seat],...(o>plate+.06?[[o,seat],[o,seat-deep],[plate+.03,seat-deep]]:[[plate+.03,seat]])]);add('Case','Movement ring','Brass',{turned:ring,cad:{cut:[rev(ring),rod(.7,plate-2,bore+1),...push.map(u=>rod(1,plate-2,bore+1,u))]}},{process:'Turned',note:'Add the movement maker\'s casing clamp screws.',key:[['Bore Ø',D2(plate+.03),0,.03,'Movement sits without play','Bore gauge']]})}
 const crownP=path([[1.85,0],[R,0,.25],[R,d.crownL,.4],[0,d.crownL],[0,d.crownL-1.2],[1.85,d.crownL-1.2]]),end=X+d.crownL-1.7
 add('Crown','Crown',metal,{turned:crownP,cad:{common:[rev(crownP),ext(toothed(R,40,.22),-1,d.crownL+1)]}},{uses:[{at:on(X),...across}],process:'Turned, grip milled',finish,note:'Screws down on the tube. The stem thread is S0.90. '+(d.crownText?'Engraving: '+d.crownText+', '+ENGRAVE+' deep.':'')})
 add('Crown','Crown tube',metal,T([[1.05,0],[1.75,0],[1.75,end-thread-.1],[1.05,end-thread-.1]]),{uses:[{at:on(thread+.1),...across}],process:'Turned, pressed',note:'Outer thread to match the crown.',key:[['Press Ø',3.5,.01,.03,'Tube press fit and seal','Micrometer']]})
 add('Crown','Crown gasket','FKM',{turned:circle([.8,0],.25)},{uses:[{at:on(r+.6),...across,ref:'Crown gasket 1'},{at:on(r+1.3),...across,ref:'Crown gasket 2'}],make:'Buy',process:'Moulded',note:'Two seals on the crown post. The crown maker sets the final seal set.'})
 const inside=m.own?7:m.over/2+.02,rs=m.own?.55:.45
 add('Crown','Winding stem','Hard steel',{turned:disc(rs,0,X+d.crownL-1.2-inside)},{uses:[{at:on(inside),...across}],process:'Turned',make:'Buy',supplier:'Movement supplier',note:m.own?'':'Order the long stem and cut it to length on the first assembly. Thread S0.90.'})
 push.forEach((u,i)=>{const n=i?'upper':'lower';add('Crown','Pusher tube '+n,metal,T([[.8,0],[1.2,0],[1.2,r+.9-thread],[.8,r+.9-thread]]),{uses:[{at:spot(thread+.1,u),...dir(u)}],process:'Turned, pressed'});add('Crown','Pusher '+n,metal,T([[0,0],[.75,0],[.75,r+1.6-bore],[1.75,r+1.6-bore,.1],[1.75,r+3.1-bore,.3],[0,r+3.1-bore]]),{uses:[{at:spot(bore+.1,u),...dir(u)}],process:'Turned',finish,note:'Return spring, gasket and clip are the crown maker\'s standard parts. Agree the position with the movement drawing.'})})
 add('Strap','Spring bar','Hard steel',T([[0,0],[.5,0],[.5,.6],[.9,.6],[.9,d.W+.64],[.5,d.W+.64],[.5,d.W+1.24],[0,d.W+1.24]]),{uses:[1,-1].map(j=>({at:[-d.W/2-.62,j*(d.L/2-1.45),barZ],z:[1,0,0],x:[0,1,0],ref:j>0?'Spring bar 12':'Spring bar 6'})),make:'Buy',process:'Turned',note:'Ø1.8, tips Ø1.0.'})
 if(isMetalBand(d))bandParts(d,s,add,barZ,{ext,rev,disc})
 if(!m.own){
  // The outline from the maker's drawing where there is one, else a plain block with the wider flange on the dial side.
  const o=m.over/2,mid1=seat-m.height*.6,block=path(m.shape?m.shape.map(([x,y])=>[x,seat-y]):[[0,s.rotor],[plate-.4,s.rotor],[plate-.4,mid1],[plate,mid1],...(o>plate?[[plate,seat-.4],[o,seat-.4]]:[]),[o,seat],[0,seat]])
  add('Movement',d.calibre,'Reference',{turned:block,cad:feet.length?{cut:[rev(block),...feet.map(q=>rev(disc(m.foot/2+.02,seat-footL-.1,seat+1),{at:[...q,0]}))]}:undefined},{make:'Buy',process:'Bought complete',reference:true,note:(m.shape?'Order hand fitting height 2, the standard one. ':'')+'Size envelope only. Ask '+m.maker+' for the official CAD model and casing drawing.'})}
 else own(d,s,add,turn,P)
 for(const p of out){p.volume=volume(p);p.density=DENSITY[p.material]||0;p.materialName=NAMES[p.material]||p.material;p.qty=p.uses.length;if(METALS[p.material]&&(p.group==='Hands'||p.group==='Dial'))p.materialName='Brass, '+p.material.toLowerCase()+' finish',p.density=DENSITY.Brass;p.mass=p.reference?null:p.volume*p.density/1000}
 return out}
// Click spring and ratchet of a turning bezel, in plan. One face of each tooth is radial, so a dive bezel turns one way only.
const FOOT=1.8
function clicker(d,s){
 if(!['Dive','GMT'].includes(d.bezelType))return null
 const {a,r,mid}=s,Rt=Math.min(a+2.5,r-.9),at=(R,g)=>[R*Math.cos(g*rad),R*Math.sin(g*rad)],poly=p=>path(p),both=d.bezelType==='GMT',ri=a+1.24,ro=Rt-.1,tip=Rt+(d.bezelType==='GMT'?.14:.17)
 const ratchet=poly(Array.from({length:120},(_,i)=>both?[at(Rt,i*3),at(Rt+.25,i*3+1.5)]:[at(Rt,i*3),at(Rt+.25,i*3+2.97)]).flat())
 const arc=(R0,R1,g0,g1,n)=>Array.from({length:n+1},(_,i)=>at(R0+(R1-R0)*i/n,g0+(g1-g0)*i/n)),end=both?358.2:356.7,base=both?356.9:353.8
 // An open ring whose last stretch is a thin arm that springs outward into the teeth.
 const spring=poly([...arc(ro,ro,8,290,94),...arc(ro-.05,Rt-.06,292,base,20),at(tip,end),at(tip-.35,end),...arc(Rt-.4,ro-.45,base,294,20),...arc(ri+.1,ri,291,288,1),...arc(ri,ri,285,8,92)])
 const wireZ=mid[1]+1.4
 return {Rt,tip,ratchet,spring,wireZ,groove:circle([a+1.235,wireZ],.27),pins:[40,200].map(g=>at((ri+ro)/2,g))}}
// The movement as our own parts. caliber.js looks from the back, so x is mirrored here and the plate is turned to meet the crown.
function own(d,s,add,turn,P){
 const c=caliber(d),level=h=>s.seat-(h+1.5),SHAFT=.12,place=(x,y)=>{const u=-x;return [u*Math.cos(turn)-y*Math.sin(turn),u*Math.sin(turn)+y*Math.cos(turn)]}
 for(const p of c.parts){
  const [x,y]=place(p.x,p.y),label=p.id.replace(/([A-Z])/g,' $1').replace(/^./,q=>q.toUpperCase()).replace(/ ([A-Z])(?=[a-z])/g,(m,q)=>' '+q.toLowerCase())
  // Half a turn about the vertical axis brings the back view to the front, then the plate angle follows.
  const use={at:[x,y,level(p.h1)],x:[Math.cos(pi+turn-p.phase),Math.sin(pi+turn-p.phase),0]}
  const z=p.h1-p.h0,b=p.arbor==='centre'?.32:p.arbor==='hourWheel'?.42:SHAFT,x0={uses:[use],process:p.teeth?'Hobbed':'Turned',gear:p.teeth&&p.module?{teeth:p.teeth,module:p.module,tip:2*p.tip,pitch:2*p.radius}:undefined}
  if(p.kind==='wheel'||p.kind==='pinion'){const g=outline(p),small=p.radius-1.4*p.module<b+.03
   add('Movement',label,p.kind==='wheel'&&!['ratchet','crownWheel'].includes(p.id)?'Brass':'Hard steel',P(g,small?[]:p.id==='barrel'?[circle([0,0],c.drum,false)]:p.kind==='wheel'?wheelHoles(p,b):[circle([0,0],b,false)],0,z),x0)}
  else if(p.id==='drum')add('Movement','Barrel drum','Brass',{turned:path([[SHAFT,0],[p.radius,0],[p.radius,z],[SHAFT,z]])},{...x0,note:'Envelope of drum, cover and mainspring.'})
  else if(p.id==='balance')add('Movement','Balance rim','Brass',{turned:disc(p.radius,0,z,p.radius-.5)},{...x0,note:'Rim only.'})
  else if(p.id==='rotor'){const o={start:[p.radius,0],segs:[{to:[-p.radius,0],c:[0,0],ccw:true},{to:[-p.radius+2.6,0]},{to:[p.radius-2.6,0],c:[0,0],ccw:false},{to:[p.radius,0]}]};add('Movement','Rotor weight','Tungsten',P(o,[],0,z),{...x0,process:'Milled',note:'Weight only, without its bridge and bearing.'})}}}
// Pairs that overlap on purpose, and why. The CAD engine reports every other overlap.
export const MEANT=[['Case middle','Caseback O-ring','O-ring squeeze'],['Crown','Winding stem','stem thread'],['Case middle','Crown tube','press fit'],['Movement ring','Movement','location']]
// Design features that the parts do not include yet, so nobody orders an incomplete set without knowing.
export const missing=d=>[movement(d).own&&'movement plates and bridges',isMetalBand(d)&&'the catch inside the clasp and the link screw threads (bracelet maker\'s standard)',!isMetalBand(d)&&'strap shape (the strap is ordered by size, see the parts list)',!movement(d).own&&!movement(d).feet&&'dial feet, because no position was found for this movement',d.bezelType==='Fluted'&&'bezel fluting',d.magnifier==='On'&&d.date!=='None'&&'date magnifier',d.ringText&&'the lettering on the ring around the dial (listed as text)'].filter(Boolean)
const volume=p=>p.turned?volRevolve(p.turned):p.plate?[p.plate.outer,...p.plate.holes].reduce((A,q)=>A+area(q),0)*(p.plate.z1-p.plate.z0):area(p.middle.outer)*(p.middle.z1-p.middle.z0)+volRevolve(p.middle.profile)-p.middle.pockets.reduce((v,q)=>v+pi*q.r*q.r*q.depth,0)

const COLOR={Sapphire:[.8,.9,.95],Copper:[.72,.45,.3],Brass:[.85,.68,.35],FKM:[.1,.1,.1],Nylon:[.92,.92,.88],Reference:[.6,.65,.7],Ceramic:[.08,.09,.11],Tungsten:[.45,.45,.47],'Hard steel':[.7,.71,.73]}
const shade=p=>COLOR[p.material]||(h=>[h>>16&255,h>>8&255,h&255].map(v=>v/255))(METALS[p.material]?.[0]??0x9aa2a8)
export function step(d,stamp=new Date().toISOString().slice(0,19),only){
 const w=writer(only?only.name:d.brandText||'Watch',stamp),groups={}
 for(const p of only?[only]:parts(d)){
  const b=p.turned?w.revolve(p.name,p.turned):p.plate?w.extrude(p.name,p.plate.outer,p.plate.holes,p.plate.z0,p.plate.z1):w.flanged(p.name,p.middle.outer,p.middle.z0,p.middle.z1,p.middle.profile,p.middle.pockets)
  const part=w.part(p.id,p.name,b,shade(p));if(only)return w.text()
  for(const u of p.uses)(groups[p.group]??=[]).push({part,...u,ref:u.ref||p.name})}
 const subs=Object.entries(groups).map(([g,uses],i)=>({part:w.assembly('TF-'+(900+i),g,uses),ref:g}))
 w.assembly('TF-000','Watch '+(d.brandText||''),subs);return w.text()}
// Lettering as cutting tools, by part name. letters(text,size) gives exact outlines in mm, centred on the text.
export const ENGRAVE=.12
function engraving(d,letters){
 const s=stack(d),out={},k=d.engraveSize,put=(part,text,size,wide,tool)=>{
  let L=letters(text,size);const w=2*Math.max(0,...L.map(g=>Math.max(...[g.outer.start,...g.outer.segs.map(q=>q.to)].map(q=>Math.abs(q[0])))));if(w>wide)L=letters(text,size*wide/w)
  for(const g of L)(out[part]??=[]).push(tool(g))}
 const flat=x=>g=>ext(g.outer,-ENGRAVE,1,g.holes,x),back=d.back==='Solid'?'Caseback':'Caseback ring'
 // Read from behind, so left and right swap.
 {const {chars,size}=backWords(d),Rf=Math.max(s.rc-.8,s.a+2.3),R=Math.min((13.1+Rf-1.2)/2,Rf-2.1-size*.45)
  chars.forEach((c,i)=>{if(!c.trim())return;const q=i*tau/chars.length;put(back,c,size,9,flat({at:[-R*Math.sin(q),R*Math.cos(q),-s.top],x:[-Math.cos(q),-Math.sin(q),0],z:[0,0,-1]}))})}
 if(d.backCenter&&d.back==='Solid')put(back,d.backCenter,1.7*k,18,flat({at:[0,-4.6,-s.top],x:[-1,0,0],z:[0,0,-1]}))
 if(d.crownText){const c=d.crownD/6.6;put('Crown',d.crownText,Math.min(3.1,2.6*k)*c,4.6*c,flat({at:[0,0,d.crownL],x:[0,-1,0]}))}
 // The case side is curved, so the letters stop at a slightly smaller copy of the case outline.
 if(d.sideText){const f=1-ENGRAVE/s.rc,m=q=>[q[0]*f,q[1]*f],P=caseOutline(d,s.rc),core={start:m(P.start),segs:P.segs.map(g=>({to:m(g.to),...(g.c&&{c:g.c[0]||g.c[1]?m(g.c):g.c,ccw:g.ccw})}))},e=Math.abs(CROWN[d.crownAt])>90?1:-1
  put('Case middle',d.sideText,1.9*k,17.2,g=>({cut:[ext(g.outer,5,45,g.holes,{at:[0,0,(s.mid[0]+s.mid[1])/2-.05],x:[0,e,0],z:[e,0,0]}),ext(core,-40,40)]}))}
 return out}
// What the CAD engine needs to build the finished shapes, check them against each other and write STEP files.
export const recipe=(d,letters)=>{const cuts=letters?engraving(d,letters):{};return {name:'Watch '+(d.brandText||''),meant:MEANT.map(q=>q.map(t=>t==='Movement'?d.calibre:t)),parts:parts(d).map(p=>({id:p.id,name:p.name,group:p.group,supplier:p.supplier,reference:!!p.reference,density:p.density,color:shade(p),uses:p.uses,
 solid:(q=>cuts[p.name]?.length?{engrave:[q,...cuts[p.name]]}:q)(p.cad||(p.turned?rev(p.turned):p.plate?ext(p.plate.outer,p.plate.z0,p.plate.z1,p.plate.holes):null))}))}}

export const cell=t=>{t=String(t??'');if(/^[=+\-@]/.test(t))t="'"+t;return /[",\n]/.test(t)?'"'+t.replaceAll('"','""')+'"':t}
export function bom(d,only=()=>true){
 const rows=[['Part','Assembly','Name','Quantity','Material','Volume each mm3','Mass each g','Process','Finish','Make or buy','Supplier','Note']]
 for(const p of parts(d).filter(only))rows.push([p.id,p.group,p.name,p.qty,p.materialName,p.reference?'':p.volume.toFixed(2),p.mass===null?'':p.mass.toFixed(3),p.process,p.finish||'',p.make,p.supplier,[p.note,p.gear&&p.gear.teeth+' teeth, module '+p.gear.module.toFixed(4)].filter(Boolean).join(' ')])
 bandOrder(d).forEach(([name,note],i)=>{if(only({supplier:'Strap supplier'}))rows.push(['TF-S'+(i+1),'Strap',name,1,'','','','Bought complete','','Buy','Strap supplier',note])})
 return '\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')}
const weigh=(d,f)=>parts(d).reduce((m,p)=>m+(f(p)?(p.mass||0)*p.qty:0),0),isBand=p=>p.supplier==='Bracelet maker'
export const headMass=d=>weigh(d,p=>!isBand(p)),bandMass=d=>weigh(d,isBand)

// Gaps that several sizes add up to. Each row lists what moves it and by how much, as plus or minus in mm.
// Worst case adds them all, likely takes the root of the squares.
export function stacks(d){
 const s=stack(d),top=Math.max(...parts(d).filter(p=>p.group==='Hands').map(p=>p.uses[0].at[2]+p.plate.z1))
 return [
  {name:'Top hand to crystal',nominal:s.under-top,least:.1,by:[['Crystal ledge to dial seat',.03],['Dial thickness',.02],['Height the hand is pressed to',.05],['Hand flatness',.05],['Hand post height (assumed, confirm with the movement maker)',.03]]},
  {name:'Rotor to caseback',nominal:s.room,least:.1,by:[['Dial seat to bottom face',.03],['Caseback inner face',.03],['Movement height',.1],['Caseback screwed home',.02],['Rotor up and down play (assumed, confirm)',.05]]}
 ].map(q=>{const t=q.by.map(x=>x[1]),sum=t.reduce((a,b)=>a+b,0);return {...q,worst:q.nominal-sum,likely:q.nominal-Math.hypot(...t)}})}
// Squeeze on the caseback O-ring, least and most, as a share of its section.
export const squeeze=()=>{const f=(s,g)=>(s-g)/s;return [f(.77,.64),f(.8,.62),f(.83,.6)]}

// Everything worth warning about, as [part, sentence].
export function checks(d){
 const out=[],add=(g,t)=>out.push([g,t]),s=stack(d),need=crystalNeed(d,s),m=s.movement
 out.push(...mismatches(d))
 if(m.over/2>s.bore-.15)add('Crystal','The '+d.calibre+' is too wide for this case. Use a crystal of at least '+(m.over-.5).toFixed(1)+' mm, or a smaller movement.')
 if(d.crystalT<need-1e-9)add('Crystal','The crystal is too thin for '+d.depth+' m. It needs about '+(Math.ceil(need*10)/10).toFixed(1)+' mm.')
 if(s.neck-s.under<.4)add('Crystal','The crystal is too thin for its gasket to grip. Use '+(d.crystalT+.4-(s.neck-s.under)).toFixed(1)+' mm or more with this bezel.')
 {const q=d.markerSize,reach=Math.max(...['Roman','Arabic'].includes(d.marker)?[3+1.25*q]:[3.4+1.8*q,3+1.51*q])
  if(handLevels(d)[0]<.55&&s.a*d.hourLen/100>s.a-reach-.1)add('Hands','The hour hand runs into the markers. Shorten it to '+Math.floor((s.a-reach-.1)/s.a*100)+'% or less, or make the markers smaller.')}
 if(s.room<ROTOR_AIR)add('Case','The movement does not fit: '+(s.room<0?'it needs '+(ROTOR_AIR-s.room).toFixed(1)+' mm more height. Try '+(Math.ceil((d.H+ROTOR_AIR-s.room)*10-1e-6)/10).toFixed(1)+' mm.':'only '+s.room.toFixed(2)+' mm is left between the rotor and the back, and it needs '+ROTOR_AIR+' mm.'))
 if(s.threadL/.5<2.5)add('Back','The caseback thread has only '+Math.max(0,s.threadL/.5).toFixed(1)+' turns. Use at least 2.5, with a taller case.')
 if(s.crownZ-1.75<s.mid[0]+.4)add('Crown','The crown tube breaks through the bottom of the case. Make the case taller or the crystal thinner.')
 if(d.crownD/2>s.crownZ+s.top)add('Crown','The crown reaches below the caseback.')
 if(s.crownZ-d.crownD/2<-s.top+.4&&d.crownD/2<=s.crownZ+s.top)add('Crown','The crown almost touches the wrist side of the case.')
 // The crown and its grip seen from the front, tested against the lug beside it.
 {const u=CROWN[d.crownAt]*rad,xi=d.W/2+.12,X=s.r+.2,R=d.crownD/2;let hit=false
  for(let i=0;i<=12;i++)for(const v of [-R,R]){const l=X+d.crownL*i/12,x=l*Math.cos(u)-v*Math.sin(u),y=l*Math.sin(u)+v*Math.cos(u);if(Math.abs(x)>xi&&Math.abs(y)<d.L/2&&lugAt(d,s.rc,Math.abs(x),Math.abs(y)))hit=true}
  if(hit)add('Crown','The crown runs into the lug. Use a smaller crown, or put it at 3 or 9 o\'clock.')}
 const bar=d.L/2-1.45-.9-s.rc;if(bar<1)add('Case','Only '+bar.toFixed(2)+' mm between the spring bars and the case, so a strap will not fit. Lengthen the lugs.')
 const at=datePos(d);if(at&&Math.hypot(at[0],at[1])+1.5>s.a-.7)add('Dial','The date window runs into the minute track. Use a larger crystal or remove the date.')
 if(!m.own)return out
 const c=caliber(d),f=performance(d,c)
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
  if(g.b){s+='C'+[...g.b,g.to].map(at).join(' ');continue}
  if(!g.c){s+='L'+at(g.to);continue}
  const [a,b]=arcSweep(g),q=Math.hypot(g.from[0]-g.c[0],g.from[1]-g.c[1]),A=map(g.from),B=map(g.c),R=n(Math.hypot(A[0]-B[0],A[1]-B[1])),sw=(b>a)!==flips?1:0,m=(a+b)/2
  if(Math.abs(b-a)>3)s+=`A${R} ${R} 0 0 ${sw} ${at([g.c[0]+q*Math.cos(m),g.c[1]+q*Math.sin(m)])}`
  s+=`A${R} ${R} 0 0 ${sw} ${at(g.to)}`}
 return s+'Z'}
// Half profile of a part on the plane through 3 and 9 o'clock, for parts that turn around the watch axis.
export const halfProfile=p=>p.middle?{start:p.middle.profile.start,segs:[...p.middle.profile.segs,{to:[p.middle.rc,p.middle.z0]},{to:[p.middle.rc,p.middle.z1]},{to:p.middle.profile.start}]}:p.turned
