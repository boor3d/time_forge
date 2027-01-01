// The look of our own movement: bridges, finishing, jewels, screws and rotor, drawn on the wheels from caliber.js.
// Everything sits in a frame seen from the caseback, x right, y up, z rising from the main plate toward the viewer.
import * as T from 'three'
import {caliber,outline,PLATE,DIAL_SIDE} from './caliber.js'
import {revolve,tube,extrude,brush} from './shapes.js'
const pi=Math.PI,tau=pi*2,rad=pi/180
const ROTORS={Gold:0xe2ad5c,Steel:0xd2d2d1,Black:0x2a2c30}

export const arcs=(path,{start,segs})=>{let at=start;path.moveTo(...start);for(const {to,c,ccw} of segs){if(c)path.absarc(...c,Math.hypot(at[0]-c[0],at[1]-c[1]),Math.atan2(at[1]-c[1],at[0]-c[0]),Math.atan2(to[1]-c[1],to[0]-c[0]),!ccw);else path.lineTo(...to);at=to}return path}
export const round=(x,y,r)=>{const h=new T.Path();h.absarc(x,y,r,0,tau,false);return h}
export const polar=(r,deg)=>[r*Math.cos(deg*rad),r*Math.sin(deg*rad)]
// Openings between the spokes of a wheel.
export function crossings(shape,out,hub,n,t){
 for(let i=0;i<n;i++){const a=i/n*tau,b=(i+1)/n*tau,o=Math.asin(t/out),q=Math.asin(Math.min(.95,t/hub)),h=new T.Path();if(b-a<2*q+.05)continue
  h.absarc(0,0,out,a+o,b-o,false);h.absarc(0,0,hub,b-q,a+q,true);h.closePath();shape.holes.push(h)}
 return shape}
// Lays texture coordinates flat over a part, in mm divided by size.
export function flat(geo,size,turn=0){
 const p=geo.attributes.position,u=geo.attributes.uv,c=Math.cos(turn),s=Math.sin(turn),tan=new Float32Array(p.count*4),n=geo.attributes.normal,N=new T.Vector3(),X=new T.Vector3()
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);u.setXY(i,(x*c+y*s)/size,(-x*s+y*c)/size)
  N.fromBufferAttribute(n,i);X.set(c,s,0).addScaledVector(N,-(c*N.x+s*N.y));if(X.lengthSq()<1e-5)X.set(0,0,1);X.normalize();tan.set([X.x,X.y,X.z,1],i*4)}
 geo.setAttribute('tangent',new T.BufferAttribute(tan,4));return geo}

// Côtes de Genève as real relief: each band is a shallow scallop, so the stripes shift as the watch turns.
const genevaMap=g=>{const N=1024,im=g.createImageData(N,N),bands=4;for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 const u=x/N*bands%1,line=Math.sin(((x/N*bands)%1-.5)**2*9+y/N*620)*.03,tilt=(u-.5)*.5+line,i=4*(y*N+x);im.data.set([127.5+127.5*tilt,127.5,255*Math.sqrt(1-tilt*tilt)*.5+127.5,255],i)}
 g.putImageData(im,0,0)}
// Perlage stores the direction of the polishing marks in each overlapping spot.
const perlageMap=g=>{const N=1024,im=g.createImageData(N,N),n=12,s=N/n,R=s*.72;for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 // The spot laid down last, row by row, is the one on top.
 let hit=null;for(let j=Math.floor(y/s)+1;j>=Math.floor(y/s)-1&&!hit;j--)for(let i=Math.floor(x/s)+1;i>=Math.floor(x/s)-1;i--){const dx=x-(i+.5)*s,dy=y-(j+.5)*s;if(dx*dx+dy*dy<R*R){hit=[dx,dy];break}}
 const [dx,dy]=hit||[1,0],l=Math.hypot(dx,dy)||1;im.data.set([127.5+127.5*dx/l,127.5-127.5*dy/l,Math.min(1,l/R*3)*255,255],4*(y*N+x))}
 g.putImageData(im,0,0)}

// Materials and small parts that every movement shares. `make` keeps a shape until the design needs another one.
export function workshop(kit){
 const {d,mesh,mat,fixed,forged,chrome,steel,dark}=kit
 const make=(id,fn)=>forged('mv-'+id,[],fn)
 const geneva=mat(0xd9d8d5,1,.24,{normalMap:fixed('geneva',genevaMap,1024),anisotropy:.55}),plate=mat(0xcfcdc9,1,.3,{anisotropyMap:fixed('perlage',perlageMap,1024),anisotropy:.65})
 const gilt=mat(0xdca95b,1,.25,{anisotropy:.6}),snail=mat(0xd4d4d3,1,.2,{anisotropy:.85}),violet=mat(0x9c3b4a,1,.26,{anisotropy:.5}),blued=mat(0x1d378c,1,.18),ruby=mat(0xa8062f,0,.05,{clearcoat:1}),heavy=mat(ROTORS[d.rotorMetal],1,.3,{anisotropy:.45}),post=mat(0xb9b9b8,1,.42),inlay=mat(0xd9a650,1,.35)
 const lift=(o,h)=>{o.position.z=h;return o}

 // Screw with a polished head and a real slot. Jewel with its oil sink and pivot.
 const head=R=>make('screw'+R,()=>{const s=new T.Shape(),w=R*.13,k=Math.asin(w/R);s.absarc(0,0,R,k,pi-k,false);s.closePath();return extrude(s,.2,.035)})
 const screw=(x,y,h,R=.62,m=blued)=>{const t=x*2.3+y;for(const k of [0,pi])mesh(head(R),m,x,y,h-.2).rotation.z=t+k;mesh(make('slot'+R,()=>revolve([[0,0],[R-.04,0],[R-.04,.06],[0,.06]],.01,32)),dark,x,y,h-.2)}
 const jewel=(x,y,h,R=.5)=>{mesh(make('jewel'+R,()=>revolve([[.09,-.2],[R,-.2],[R,-.03],[R*.72,0],[.16,-.09]],.02,40)),ruby,x,y,h);mesh(make('pivot',()=>revolve([[0,-.2],[.085,-.2],[.085,-.04],[0,.0]],.02,20)),chrome,x,y,h)}

 return {make,geneva,plate,gilt,snail,violet,blued,ruby,heavy,post,inlay,lift,screw,jewel}}

// Winding rotor on its ball bearing, between heights h0 and h1. A dense rim gives it the weight to turn.
export function rotorOn(kit,shop,R,h0,h1,style,words){
 const {d,mesh,mat,printed,chrome,steel}=kit,{make,geneva,snail,heavy,inlay,screw}=shop
  const mid=120*rad,plainSteel=style==='Standard'
  const ringSector=(r0,r1,a,bb)=>{const s=new T.Shape();s.absarc(0,0,r1,a,bb,false);s.absarc(0,0,r0,bb,a,true);s.closePath();return s}
  const set=o=>{o.rotation.z=mid-pi/2;return o}
  set(mesh(make('rotorRim'+R,()=>brush(extrude(ringSector(R-2.1,R,0,pi),h1-h0,.14,.5,64),'round')),plainSteel?[snail,chrome]:[heavy,heavy],0,0,h0))
  const solid=style!=='Openworked',web=make('rotorWeb'+style+R,()=>{
   const s=new T.Shape();s.absarc(0,0,R-2,.0,pi,false);s.bezierCurveTo(-7,-.1,-3.4,-.4,-2.35,-1.2);s.absarc(0,0,2.64,207*rad,333*rad,false);s.bezierCurveTo(3.4,-.4,7,-.1,R-2,0);s.closePath()
   const hub=new T.Path();hub.absarc(0,0,1.75,0,tau,false);s.holes.push(hub)
   if(!solid)for(const [a,bb] of [[9,55],[63,117],[125,171]]){const h=new T.Path();h.absarc(0,0,R-2.75,(a)*rad,(bb)*rad,false);h.absarc(0,0,3.3,(bb-6)*rad,(a+6)*rad,true);h.closePath();s.holes.push(h)}
   return flat(extrude(s,.24,.07,.5,64),6.4,1.2)})
  set(mesh(web,[geneva,chrome],0,0,h0+.12))
  mesh(make('race'+h0+h1,()=>brush(revolve([[1.2,h0],[1.8,h0],[1.8,h1-.08],[1.2,h1-.08]],.04,72),'round')),snail)
  for(let i=0;i<9;i++)mesh(make('ball'+h0+h1,()=>new T.SphereGeometry(.17,20,14)),chrome,1.06*Math.cos(i*tau/9),1.06*Math.sin(i*tau/9),h1-.2)
  mesh(make('cage'+h0+h1,()=>revolve([[.8,h0],[1.3,h0],[1.3,h1-.3],[.8,h1-.3]],.02,48)),inlay)
  mesh(make('rotorPost'+h0+h1,()=>revolve([[0,h0],[.92,h0],[.92,h1-.12],[0,h1-.12]],.05,48)),steel);screw(0,0,h1+.03,.72)
  // Raised maker's name on the rim.
  const map=printed('rotor',[words,d.rotorMetal,style],g=>{const step=.075,t=words;g.fillStyle=d.rotorMetal==='Black'&&!plainSteel?'#d9a650':'#2a2118';g.textAlign='center';g.textBaseline='middle';g.font='600 .085px Georgia';g.rotate(-(t.length-1)/2*step);for(const ch of t){g.fillText(ch,0,-.918);g.rotate(step)}},2048)
  const o=mesh(new T.RingGeometry(R-2,R-.15,96,1),mat(0xffffff,.3,.5,{map,transparent:true,depthWrite:false}),0,0,h1+.006);o.rotation.z=mid-pi/2}

// Balance with its blue hairspring. A free-sprung one carries timing nuts inside the rim.
export function balanceOn(kit,shop,p,q,nuts=true){
 const {mesh,chrome}=kit,{make,gilt,inlay,blued,lift}=shop
  const mid=(p.h0+p.h1)/2
  mesh(make('rim'+p.radius,()=>brush(revolve([[p.radius-.55,p.h0],[p.radius,p.h0],[p.radius,p.h1],[p.radius-.55,p.h1]],.07),'round')),gilt)
  if(nuts)for(const k of [0,1])lift(mesh(make('arm'+p.radius,()=>{const s=new T.Shape(),l=p.radius-.4;s.moveTo(-l,-.3);s.quadraticCurveTo(0,-.12,l,-.3);s.lineTo(l,.3);s.quadraticCurveTo(0,.12,-l,.3);s.closePath();return brush(extrude(s,.2,.03),[1,0,0])}),gilt),mid-.1).rotation.z=.4+k*pi/2
  else for(const k of [0,1,2])lift(mesh(make('spoke'+p.radius,()=>{const s=new T.Shape(),l=p.radius-.4;s.moveTo(0,-.2);s.lineTo(l,-.42);s.lineTo(l,.42);s.lineTo(0,.2);s.closePath();return brush(extrude(s,.2,.03),[1,0,0])}),gilt),mid-.1).rotation.z=-1.2+k*tau/3
  mesh(make('hub',()=>revolve([[0,p.h0],[.6,p.h0],[.6,p.h1+.1],[0,p.h1+.1]],.04,40)),chrome)
  if(nuts)for(let i=0;i<4;i++){const u=.4+pi/4+i*pi/2;const o=mesh(make('nut',()=>{const s=new T.Shape();for(let k=0;k<8;k++)s[k?'lineTo':'moveTo'](...polar(.36,k*45));s.closePath();return extrude(s,.34,.05)}),inlay,3.32*Math.cos(u),3.32*Math.sin(u),mid);o.rotation.set(0,pi/2,0);o.rotation.order='ZYX';o.rotation.z=u}
  const N=720,turns=13,coil=mesh(make('coil'+q.radius+q.h0,()=>{
   const pts=[],h=(q.h0+q.h1)/2;for(let i=0;i<=N;i++){const u=i/N,r=.62+(q.radius-.62)*u,a=u*turns*tau;pts.push([r*Math.cos(a),r*Math.sin(a),h,u])}
   // A flat ribbon, taller than it is thick.
   const pos=[],idx=[],at=[],t=.022,H=(q.h1-q.h0)/2;pts.forEach(([x,y,z,u],i)=>{const l=Math.hypot(x,y),nx=x/l,ny=y/l;for(const [s,k] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pos.push(x+nx*s*t,y+ny*s*t,z+k*H);at.push(u)}
    if(i)for(let e=0;e<4;e++){const a=i*4+e,b=i*4+(e+1)%4;idx.push(a-4,b-4,a,a,b-4,b)}})
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(idx);g.computeVertexNormals();g.userData.rest=new Float32Array(pos);g.userData.along=at;return g}),blued)
  coil.material.side=T.DoubleSide;coil.userData.spring=true}

export function movement(kit){
 const {d,mesh,mat,turning,fixed,forged,printed,chrome,steel,dark}=kit,c=caliber(d),{byId:P,axes:A}=c,sig=[d.barrel,d.centerPin,d.center,d.thirdPin,d.third,d.fourthPin,d.fourth,d.escapePin]
 const shop=workshop(kit),{make,geneva,plate,gilt,snail,violet,blued,ruby,post,inlay,lift,screw,jewel}=shop,part=(id,fn)=>forged('mv-'+id,sig,fn)
 // Main plate: perlage, a sink for the mainspring barrel, and the dial side below it.
 const B=A.barrel
 mesh(part('plate',()=>{const s=new T.Shape();s.absarc(0,0,PLATE,0,tau,false);s.holes.push(round(B.x,B.y,c.drum+.18));return flat(extrude(s,1,.12),10)}),[plate,chrome],0,0,-1)
 mesh(make('under',()=>brush(revolve([[6.2,DIAL_SIDE],[PLATE-.2,DIAL_SIDE],[PLATE-.2,-.96],[6.2,-.96]],.08),'round')),snail)
 mesh(make('floor',()=>brush(revolve([[.5,-1],[8.6,-1],[8.6,-.9],[.5,-.9]],.02),'round')),snail)
 mesh(forged('mv-holder',[kit.bore],()=>tube(kit.bore-.1,PLATE+.05,1.4,.06)),steel,0,0,DIAL_SIDE+.7)

 // Wheels and pinions, grouped by the arbor they turn on.
 const looks={barrel:[gilt,0],centreWheel:[gilt,5],thirdWheel:[gilt,5],fourthWheel:[gilt,5],ratchet:[snail,0],crownWheel:[snail,0],reductionWheel:[gilt,4],reverserA:[violet,3],reverserB:[violet,3],rotorGear:[steel,0],minuteWheel:[gilt,0],hourWheel:[gilt,0]}
 const arbors={};for(const p of c.parts)(arbors[p.arbor]??=[]).push(p)
 for(const [name,list] of Object.entries(arbors)){
  if(name==='rotor'&&d.rotor==='None')continue
  turning(name,()=>{
   for(const p of list){
    if(p.module){
     const [m,spokes]=looks[p.id]||[chrome,0],h=p.h1-p.h0
     lift(mesh(part(p.id,()=>{
      const s=arcs(new T.Shape(),outline(p));s.closePath();if(p.id==='rotorGear')s.holes.push(round(0,0,p.radius*.62))
      if(spokes&&p.radius>1.2)crossings(s,p.radius-Math.max(.34,p.radius*.13),Math.max(.6,p.radius*.24),spokes,p.radius*.045+.03)
      return brush(extrude(s,h,Math.min(.03,h*.2),.45,3),'round')}),m),p.h0).rotation.z=p.phase
     if(p.id==='ratchet'||p.id==='crownWheel')screw(0,0,p.h1+.16,p.id==='ratchet'?1.05:.6,p.id==='ratchet'?chrome:blued)}
    else if(p.id==='drum')mesh(part('drum',()=>brush(revolve([[0,p.h0],[p.radius,p.h0],[p.radius,p.h1],[0,p.h1]],.12),'round')),gilt)
    else if(p.id==='roller')mesh(make('roller',()=>revolve([[0,p.h0],[p.radius*.75,p.h0],[p.radius*.75,p.h1],[0,p.h1]],.03,48)),chrome)}
   const solid=list.filter(p=>p.kind!=='rotor'&&p.id!=='hairspring');if(solid.length&&!['rotor','hourWheel','barrelArbor','pallet'].includes(name)){
    const lo=Math.min(...solid.map(p=>p.h0)),hi=Math.max(...solid.map(p=>p.h1));mesh(make('shaft-'+name,()=>revolve([[0,lo-.05],[name==='centre'?.3:.13,lo-.05],[name==='centre'?.3:.13,hi+.04],[0,hi+.04]],.02,24)),chrome)}
   if(name==='escape')lift(mesh(make('escape',()=>{
    const s=new T.Shape();for(let i=0;i<15;i++){const a=i*24;for(const [n,[r,q]] of [[1.5,0],[1.56,6],[1.98,10.5],[2.1,16.5],[2.02,17.5],[1.62,12.5],[1.5,17]].entries())s[i||n?'lineTo':'moveTo'](...polar(r,a+q))}
    s.closePath();return brush(extrude(crossings(s,1.28,.42,5,.1),.12,.02,.4),'round')}),chrome),.05)
   if(name==='balance')balanceOn(kit,shop,P.balance,P.hairspring)
   if(name==='rotor')rotorOn(kit,shop,P.rotor.radius,P.rotor.h0,P.rotor.h1,d.rotor==='Solid'?'Solid':'Openworked',d.brandText.toUpperCase()+'  ·  AUTOMATIC')
  },A[name==='barrelArbor'?'barrel':name].x,A[name==='barrelArbor'?'barrel':name].y)}

 // Lever with its ruby pallets, held by a small steel cock.
 const fork=A.pallet
 turning('pallet',()=>{
  const add=(o)=>{const x=o.position.x,y=o.position.y,q=c.pallet.angle;o.position.x=x*Math.cos(q)-y*Math.sin(q);o.position.y=x*Math.sin(q)+y*Math.cos(q);o.rotation.z+=q;return o}
  add(mesh(make('fork',()=>{const s=new T.Shape(),pts=[[2.3,.34],[2.75,.38],[2.75,.2],[2.42,.13],[2.42,-.13],[2.75,-.2],[2.75,-.38],[2.3,-.34],[1.9,-.12],[.4,-.2],[.1,-.55],[-.42,-1.2],[-.72,-1.02],[-.35,-.4],[-.35,.4],[-.72,1.02],[-.42,1.2],[.1,.55],[.4,.2],[1.9,.12]];pts.forEach(([x,y],i)=>s[i?'lineTo':'moveTo'](x,y));s.closePath();return extrude(s,.16,.03)}),chrome,0,0,.03))
  for(const k of [-1,1])add(mesh(make('stone',()=>extrude(new T.Shape([new T.Vector2(-.3,-.1),new T.Vector2(.3,-.1),new T.Vector2(.3,.1),new T.Vector2(-.3,.1)]),.2,.02)),ruby,-.72,k*1.08,.01)).rotation.z+=k*.5
 },fork.x,fork.y)
 const cock=(x0,y0,x1,y1,r,h0,h1,m)=>{const a=Math.atan2(y1-y0,x1-x0),l=Math.hypot(x1-x0,y1-y0);const o=mesh(make('cock'+[x0,x1],()=>{const s=new T.Shape();s.absarc(0,0,r,pi/2,pi*1.5,false);s.absarc(l,0,r,-pi/2,pi/2,false);s.closePath();s.holes.push(round(0,0,r*.55));return brush(extrude(s,h1-h0,.05),[1,0,0])}),m,x0,y0,h0);o.rotation.z=a}
 cock(fork.x,fork.y,1.5,-7.6,.72,.3,.52,[snail,chrome]);jewel(fork.x,fork.y,.5,.36);screw(1.5,-7.6,.68,.5)

 // Bridge plate with polished, bevelled edges. Pillars carry it down to the main plate.
 function bridge(id,h0,h1,draw,{turn=.5,holes=[],pillars=[]}={}){
  mesh(make('bridge-'+id,()=>{const s=draw(new T.Shape());for(const h of holes)s.holes.push(h.length===3?round(...h):h);return flat(extrude(s,h1-h0,.075,.5,48),6.4,turn)}),[geneva,chrome],0,0,h0)
  for(const [n,[a0,a1,r0,r1,base=0]] of pillars.entries())mesh(make('pillar-'+id+n,()=>{const s=new T.Shape();s.absarc(0,0,r1,a0*rad,a1*rad,false);s.absarc(0,0,r0,a1*rad,a0*rad,true);s.closePath();return extrude(s,h0-base+.02,.03,.5,24)}),post,0,0,base)}
 const W=12.45,red=A.reduction
 bridge('barrel',.9,1.16,s=>{s.absarc(0,0,W,57*rad,206*rad,false);s.absarc(0,0,3.85,206*rad,57*rad,true);s.closePath();return s},
  {turn:.55,holes:[...[68,118,202].map(a=>[...polar(11.55,a),.74]),[A.reverserA.x,A.reverserA.y,.62],[A.reverserB.x,A.reverserB.y,.62]],pillars:[[58,205,10.9,12.3]]})
 for(const a of [68,118,202])screw(...polar(11.55,a),1.14)
 for(const k of ['reverserA','reverserB'])jewel(A[k].x,A[k].y,1.14)
 jewel(A.reverserA.x,A.reverserA.y,1.98,.34);jewel(A.reverserB.x,A.reverserB.y,1.98,.34);jewel(red.x,red.y,1.8,.4)
 // Click that stops the ratchet wheel from running back.
 {const o=mesh(make('click',()=>{const s=new T.Shape();s.moveTo(-.5,-.45);s.quadraticCurveTo(-.75,.2,0,.62);s.quadraticCurveTo(.9,.5,1.75,-.1);s.lineTo(1.6,-.32);s.quadraticCurveTo(.6,-.1,.35,-.45);s.quadraticCurveTo(-.1,-.9,-.5,-.45);return extrude(s,.26,.05)}),chrome,B.x-2.1,B.y+3.35,1.2);o.rotation.z=-.9;screw(B.x-2.1,B.y+3.35,1.58,.38)}

 const b=A.balance,e=A.escape,t3=A.third,crescent=new T.Path();crescent.absarc(t3.x,t3.y,3.75,-46*rad,62*rad,false);crescent.absarc(t3.x,t3.y,2,62*rad,-46*rad,true);crescent.closePath()
 bridge('train',1.75,1.97,s=>{
  s.absarc(0,0,W,-3*rad,50*rad,false);s.quadraticCurveTo(5.4,6.6,...polar(4.9,52));s.lineTo(...polar(3.2,50))
  s.absarc(0,0,3.2,50*rad,-104*rad,true);s.absarc(e.x,e.y,1.25,Math.PI*.86,Math.PI*1.62,false);s.absarc(b.x,b.y,4.75,168*rad,40*rad,true);s.closePath();return s},
  {turn:.55,holes:[[t3.x*1.04,t3.y*1.04,.5],[e.x*1.02,e.y*1.04,.5],[...polar(11.5,42),.74],[...polar(11.5,4),.74],crescent],pillars:[[-2,49,10.7,12.3]]})
 jewel(t3.x*1.04,t3.y*1.04,1.95,.42);jewel(e.x*1.02,e.y*1.04,1.95,.42);for(const a of [42,4])screw(...polar(11.5,a),1.95)

 // Traversing balance bridge, held on both sides, with shock protection over the balance staff.
 const f1=polar(11.35,-12),f2=polar(11.35,-81)
 bridge('balance',1.56,1.88,s=>{
  s.moveTo(...polar(W,-5.5));s.bezierCurveTo(9.4,-2.4,8,-3.4,b.x+1.15,b.y+1.35);s.bezierCurveTo(b.x-.2,b.y+1.75,b.x-1.7,b.y+.4,b.x-1.45,b.y-1.0)
  s.bezierCurveTo(3.4,-7.6,2.2,-9.2,...polar(W,-88));s.absarc(0,0,W,-88*rad,-74*rad,false);s.bezierCurveTo(4.6,-9.6,5.6,-8.4,b.x+1.1,b.y-1.75);s.bezierCurveTo(8.2,-5.6,9.4,-5.6,...polar(W,-19.5));s.absarc(0,0,W,-19.5*rad,-5.5*rad,false);return s},
  {turn:-.8,holes:[[b.x,b.y,1.02],[...f1,.74],[...f2,.74]],pillars:[[-19,-6,11,12.3],[-87.5,-74.5,11,12.3]]})
 for(const f of [f1,f2])screw(...f,1.86)
 mesh(make('shockSeat',()=>revolve([[.52,-.2],[1,-.2],[1,-.02],[.52,-.09]],.02,48)),inlay,b.x,b.y,1.88);jewel(b.x,b.y,1.86,.5)
 {const pts=[];for(const s of [1,-1]){const half=[[.1,-.78],[.42,-.52],[.2,-.1],[.42,.28],[.62,.42]].map(([x,y])=>new T.Vector3(s*x,y,0));pts.push(...(s>0?half.reverse():half))}
  mesh(make('lyre',()=>new T.TubeGeometry(new T.CatmullRomCurve3(pts),60,.045,8)),inlay,b.x,b.y,1.93)}

 // Winding stem, in line with the crown.
 {const {x0,x1,y,h,r}=c.stem;mesh(make('stem',()=>tube(r*.62,0,x1-x0,.05,32).rotateY(pi/2)),steel,(x0+x1)/2,y,h)}

 // Gold-filled engraving on the barrel bridge.
 {const text=(d.brandText+'  CAL. 01  ·  '+Math.round(c.vph).toLocaleString('en-US')+' A/h').toUpperCase(),map=printed('calibre',[text],g=>{g.fillStyle='#c9943a';g.textAlign='center';g.textBaseline='middle';g.font='600 .062px Arial';const n=text.length,step=.0415;g.rotate(-(n-1)/2*step);for(const ch of text){g.fillText(ch,0,-.912);g.rotate(step)}},2048)
  const o=mesh(new T.RingGeometry(10.4,12.3,96,1,0,tau),mat(0xffffff,.6,.35,{map,transparent:true,depthWrite:false}),0,0,1.168);o.rotation.z=71*rad}
 return c}
