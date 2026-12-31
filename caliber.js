// The movement as plain data and maths, with no drawing code. Units are mm and seconds.
// Seen from the caseback: x right, y up, h rises from the main plate (0) toward the caseback. The dial seat is at DIAL_SIDE.
// Angles are radians, counter-clockwise seen from the caseback, which is the way the hands turn from that side.
const pi=Math.PI,tau=pi*2,rad=pi/180
export const PLATE=12.7,BRIDGE=1.9,ROTOR=[2,2.7],DIAL_SIDE=-1.5,HEIGHT=ROTOR[1]-DIAL_SIDE
// Centre distances are fixed and the modules flex, so any tooth count keeps the axes still and the seconds coaxial.
const DIST={barrel:5.4,third:3.825,escape:3.74,motion:2.4,lever:2.1/Math.cos(30*rad)}
const on=(from,r,deg)=>({x:from.x+r*Math.cos(deg*rad),y:from.y+r*Math.sin(deg*rad)}),gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)

// Cycloidal watch profile. Wheel tips are ogives sized from the pinion they drive, pinion leaves are rounded.
export function addendum(zw,zp){
 let R=zw/zp,th=pi/zp,b=0;for(let i=0;i<60;i++){b=Math.atan(Math.sin(th)/(1+2*R-Math.cos(th)));th=pi/zp+2*R*b}
 const k=1+2*R;return zp/4*(1-k+Math.sqrt(1+k*k-2*k*Math.cos(th)))}
function teeth(kind,z,mate){
 if(kind==='wheel'&&mate>19)return {add:.95,ded:1.3,curve:1.5,width:1.45} // two wheels of similar size
 if(kind==='wheel'){const f=addendum(z,mate);return {add:.95*f,ded:1.2,curve:1.4*f,width:pi/2}}
 const f=addendum(mate,z),few=z<11;return {add:few?.67:.805,ded:f+.4,curve:few?.7:.84,width:few?1.05:1.25}}
// Closed outline of a toothed part as lines and true arcs: {start,segs:[{to}|{to,c,ccw}]}. Tooth 0 points along +x.
export function outline(p){
 const {module:m,teeth:z,radius:R}=p,t=teeth(p.kind,z,p.mate),root=Math.max(.05,R-t.ded*m),tip=R+t.add*m,w=t.width*m/2/R,rho=t.curve*m,segs=[]
 const at=(r,a)=>[r*Math.cos(a),r*Math.sin(a)]
 // Leaves with radial flanks can meet at the root on very small pinions, so the root gap keeps a minimum width.
 const wr=Math.min(w,pi/z*.8)
 for(let i=0;i<z;i++){
  const a=i/z*tau,flank=(s)=>{const P=at(R,a+s*w),T=at(tip,a),dx=T[0]-P[0],dy=T[1]-P[1],l=Math.hypot(dx,dy),q=Math.max(rho,l/2*1.0001),h=Math.sqrt(q*q-l*l/4);return [(P[0]+T[0])/2+s*dy/l*h*1,(P[1]+T[1])/2-s*dx/l*h]}
  // The centre of each tip arc lies on the far side of the tooth.
  const c1=flank(-1),c2=flank(1)
  segs.push({to:at(root,a-wr),...(i?{c:[0,0],ccw:true}:{})},{to:at(R,a-w)},{to:at(tip,a),c:c1,ccw:true},{to:at(R,a+w),c:c2,ccw:true},{to:at(root,a+wr)})}
 segs.shift();segs.push({to:at(root,-wr),c:[0,0],ccw:true})
 return {start:at(root,-wr),segs}}

// Everything that turns, with its place, size and level. Parts that share an arbor turn together.
export function caliber(d){
 const o={x:0,y:0},A={centre:o,barrel:on(o,DIST.barrel,130),third:on(o,DIST.third,30),escape:on(o,DIST.escape,-82)}
 A.balance={x:5.9,y:-5.4}
 const line=Math.atan2(A.balance.y-A.escape.y,A.balance.x-A.escape.x)/rad,EF=DIST.lever
 A.pallet=on(A.escape,EF,line);A.minuteWheel=on(o,DIST.motion,180)
 A.reduction=on(A.barrel,3.45,50);A.reverserA=on(A.reduction,2.8,-40);A.reverserB=on(A.reduction,2.8,-40+2*Math.asin(2.06/2.8)/rad)
 A.crownWheel=on(A.barrel,4.73,215);A.fourth=A.rotor=A.hourWheel=o
 const parts=[],add=(id,arbor,kind,h0,h1,x={})=>{const p={id,arbor,kind,x:A[arbor].x,y:A[arbor].y,h0,h1,phase:0,...x};if(p.teeth)p.radius??=p.module*p.teeth/2;p.tip=p.module?p.radius+teeth(kind,p.teeth,p.mate).add*p.module:p.radius;parts.push(p);return p}
 // Adds a driving wheel and the part it meshes with, sharing one module.
 const pair=(w,p)=>{const [id,arbor,z,h0,h1]=w,[id2,arbor2,z2,k0,k1]=p,m=2*gap(A[arbor],A[arbor2])/(z+z2)
  const a=add(id,arbor,z<20?'pinion':'wheel',h0,h1,{module:m,teeth:z,mate:z2}),b=add(id2,arbor2,z2<20?'pinion':'wheel',k0,k1,{module:m,teeth:z2,mate:z});a.mesh=id2;b.mesh=id;return [a,b]}
 pair(['barrel','barrel',d.barrel,.55,.8],['centrePinion','centre',d.centerPin,.45,.9])
 const pinTip=parts[1].tip,rim=parts[0],drum=Math.min(4.5,DIST.barrel-pinTip-.12,rim.radius-1.3*rim.module-.05)
 add('drum','barrel','plain',-.55,.85,{radius:drum})
 pair(['centreWheel','centre',d.center,1,1.15],['thirdPinion','third',d.thirdPin,.95,1.2])
 pair(['thirdWheel','third',d.third,1.3,1.43],['fourthPinion','fourth',d.fourthPin,1.23,1.5])
 pair(['fourthWheel','fourth',d.fourth,1.58,1.7],['escapePinion','escape',d.escapePin,1.5,1.78])
 add('escapeWheel','escape','escape',.05,.17,{radius:2.1,teeth:15})
 add('pallet','pallet','pallet',0,.22,{radius:.45})
 add('balance','balance','balance',.72,1.24,{radius:4.2})
 add('roller','balance','plain',.3,.5,{radius:1.1})
 add('hairspring','balance','plain',1.36,1.48,{radius:2.4})
 pair(['cannonPinion','centre',15,-1.17,-1],['minuteWheel','minuteWheel',45,-1.16,-1])
 pair(['minutePinion','minuteWheel',12,-1.42,-1.2],['hourWheel','hourWheel',48,-1.4,-1.23])
 // Winding. Both reversers engage the reduction wheel, so either rotor direction winds the barrel.
 pair(['rotorGear','rotor',60,1.76,1.9],['reverserA','reverserA',41,1.76,1.9])
 pair(['reverserPinionA','reverserA',10,1.56,1.72],['reductionWheel','reduction',60,1.56,1.72])
 pair(['reductionPinion','reduction',12,1.2,1.5],['ratchet','barrel',80,1.2,1.5])
 parts.at(-1).arbor='barrelArbor'
 add('crownWheel','crownWheel','wheel',1.2,1.5,{module:.077,teeth:44,mate:80,radius:4.7-parts.at(-1).radius})
 parts.at(-1).module=parts.at(-1).radius*2/44;parts.at(-1).mesh='ratchet'
 const A1=parts.find(p=>p.id==='reverserA'),A2=parts.find(p=>p.id==='reverserPinionA')
 for(const [q,id] of [[A1,'reverserB'],[A2,'reverserPinionB']])parts.push({...q,id,arbor:'reverserB',...A.reverserB})
 add('rotor','rotor','rotor',ROTOR[0],ROTOR[1],{radius:12.3})
 const byId=Object.fromEntries(parts.map(p=>[p.id,p]))
 // Turn each arbor so its teeth fall in the gaps of the part that drives it.
 const turned=new Set(['barrel','centre'])
 const phase=(from,to)=>{const a=byId[from],b=byId[to],al=Math.atan2(b.y-a.y,b.x-a.x);b.phase=al+pi+pi/b.teeth-(a.phase-al)*a.teeth/b.teeth}
 for(const [a,b] of [['barrel','centrePinion'],['centreWheel','thirdPinion'],['thirdWheel','fourthPinion'],['fourthWheel','escapePinion'],['cannonPinion','minuteWheel'],['minutePinion','hourWheel'],['rotorGear','reverserA'],['reverserA','reverserB'],['reverserPinionA','reductionWheel'],['reductionWheel','reverserPinionB'],['reductionPinion','ratchet'],['ratchet','crownWheel']])phase(a,b)
 const stem={x0:-PLATE,x1:-7,y:0,h:.5,r:.6}
 const jewels=['third','fourth','escape','pallet','balance','reduction','reverserA','reverserB'].map(k=>({id:k,x:A[k].x,y:A[k].y}))
 const escapeAxis=line*rad
 // Turns per hour of the centre is 1 by design. The train then sets how fast the balance has to beat.
 const fourthRpm=d.center/d.thirdPin*d.third/d.fourthPin/60,escapeRpm=fourthRpm*d.fourth/d.escapePin,vph=escapeRpm*1800
 const c={parts,byId,axes:A,pallet:{...A.pallet,angle:escapeAxis},stem,jewels,vph,fourthRpm,drum,height:HEIGHT,plate:PLATE}
 c.clashes=clashes(c);return c}

const LIFT_TIME=.007,ease=t=>t*t*(3-2*t)
// Angle of every arbor after t seconds of running, plus how far each hand has moved.
// The escapement releases the train in steps, as in a real lever watch.
export function angles(d,t,c=caliber(d)){
 const f=c.vph/7200,A=(d.amplitude??280)*rad,beats=t*2*f,n=Math.floor(beats),step=n+ease(Math.min(1,(beats-n)/(2*f)/LIFT_TIME))
 const escape=-step*tau/30,fourth=-escape*d.escapePin/d.fourth,third=-fourth*d.fourthPin/d.third,centre=-third*d.thirdPin/d.center,barrel=-centre*d.centerPin/d.barrel
 const minuteWheel=-centre/3,hourWheel=centre/12
 // Wrist movement swings the rotor. The reversers pass both directions on as winding.
 const rotor=1.1*Math.sin(t*1.7)+.7*Math.sin(t*.63),wind=rotor*c.byId.rotorGear.teeth/c.byId.reverserA.teeth
 const wound=(1.1*1.7+.7*.63)*2/pi*t*(60/41)*(10/60) // average one-way travel of the reduction wheel
 const ratchet=-wound*12/80
 return {escape,fourth,third,centre,barrel,minuteWheel,hourWheel,balance:A*Math.sin(tau*f*t),pallet:(n%2?-1:1)*5.25*rad*(1-2*ease(Math.min(1,(beats-n)/(2*f)/LIFT_TIME)))*-1,
  rotor,reverserA:-wind,reverserB:wind,reduction:wound,barrelArbor:ratchet,crownWheel:-ratchet*80/44,hour:hourWheel,minute:centre,second:fourth}}

// Any two parts on different arbors that touch without being a gear pair. Each part is a cylinder at its tip radius.
const SHAFT={centre:.32,third:.12,fourth:.12,escape:.1,pallet:.12,balance:.25,minuteWheel:.2,reduction:.3,reverserA:.25,reverserB:.25,crownWheel:.4}
export function clashes(c){
 const solid=[],out=[]
 for(const p of c.parts)solid.push({...p,r:p.tip})
 for(const k in SHAFT){const own=c.parts.filter(p=>p.arbor===k);solid.push({id:k+' arbor',arbor:k,...c.axes[k],r:SHAFT[k],h0:Math.min(...own.map(p=>p.h0)),h1:Math.max(...own.map(p=>p.h1))})}
 for(let x=c.stem.x0;x<=c.stem.x1;x+=.3)solid.push({id:'stem',arbor:'stem',x,y:c.stem.y,r:c.stem.r,h0:c.stem.h-c.stem.r,h1:c.stem.h+c.stem.r})
 const seen=new Set()
 for(let i=0;i<solid.length;i++)for(let j=i+1;j<solid.length;j++){
  const a=solid[i],b=solid[j],dist=gap(a,b);if(a.arbor===b.arbor||dist<1e-6)continue
  if(a.mesh===b.id||b.mesh===a.id||[a.arbor,b.arbor].sort().join()==='escape,pallet'||[a.arbor,b.arbor].sort().join()==='balance,pallet')continue
  // The reversers are the same wheel twice and mesh with each other and with the reduction wheel.
  const rev=q=>q.id.startsWith('reverser');if(rev(a)&&rev(b)||rev(a)&&b.arbor==='reduction'||rev(b)&&a.arbor==='reduction')continue
  // A wheel runs close beside the arbor of the pinion it drives, so there it only has to miss.
  const partner=(p,q)=>q.id.endsWith(' arbor')&&c.byId[p.mesh]?.arbor===q.arbor,near=partner(a,b)||partner(b,a)?0:.05
  const radial=dist-a.r-b.r,axial=Math.max(a.h0,b.h0)-Math.min(a.h1,b.h1)
  if(radial<near&&axial<.045){const k=a.id+b.id;if(!seen.has(k)){seen.add(k);out.push({a:a.id,b:b.id,overlap:+Math.max(0,-radial).toFixed(2)})}}}
 for(const p of c.parts)if(p.kind!=='rotor'&&Math.hypot(p.x,p.y)+p.tip>c.plate+1e-6)out.push({a:p.id,b:'case',overlap:+(Math.hypot(p.x,p.y)+p.tip-c.plate).toFixed(2)})
 return out}

// Running figures. Energy values are estimates from textbook formulas, not a measured movement.
export function performance(d,c=caliber(d)){
 const R=c.drum-.25,r=1.3,height=1.1e-3,sigma=2.8e9,E=210e9,Q=300,train=.95**4,escapement=.4
 const f=c.vph/7200,I=(d.balanceI??4.5)*1e-10,A=(d.amplitude??280)*rad,lift=(d.lift??50)*rad,w=A*tau*f
 const strip=(Math.sqrt(2*(R*R+r*r))-(R+r))/d.turns                     // mm, thickest spring that still gives the turns
 const energy=sigma**2*(pi*(R*R-r*r)*1e-6/2*height)/(6*E)              // J, spring filling half the drum
 const power=tau*f*(I*w*w/2)/Q/train/escapement                         // W drawn from the barrel
 return {vph:c.vph,hz:f,geared:d.turns*d.barrel/d.centerPin,energy:energy/power/3600,strip,torque:energy/(tau*d.turns)*1e3,power:power*1e6,
  stiffness:I*(tau*f)**2,crossing:2*Math.asin(Math.min(1,lift/2/A))/(tau*f)*1e3,rotorTurns:41/60*6*80/12,seconds:c.fourthRpm}}
