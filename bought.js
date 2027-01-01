// The look of a bought automatic through the display back. Diameter, height and beat come from movements.js.
// The layout inside is a typical three-hand Swiss automatic, drawn without the maker's drawings or photos,
// so the places of the bridges, wheels and balance are approximate. Never take a size for manufacture from here.
// Drawn for a 25.6 x 4.6 movement and scaled to the chosen one. Same frame as movement.js: seen from the caseback,
// x right, y up, z rising from the main plate toward the viewer, stem coming in from the left.
import * as T from 'three'
import {outline} from './caliber.js'
import {workshop,rotorOn,balanceOn,arcs,round,polar,crossings,flat} from './movement.js'
import {revolve,tube,extrude,brush} from './shapes.js'
const pi=Math.PI,tau=pi*2,rad=pi/180
const R=12.8,SEAT=-1.5,TALL=4.6,M=.09
const from=(a,r,deg)=>({x:a.x+r*Math.cos(deg*rad),y:a.y+r*Math.sin(deg*rad)})
const turn=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)

const o={x:0,y:0},balance={x:-3.6,y:-7.4},escape={x:2,y:-7.9},third={x:4.5,y:-3.3},barrel={x:-3.4,y:6}
const lever=turn(escape,balance),pallet=from(escape,2.425,lever/rad),crownWheel=from(barrel,(80+42)/2*M,235)
const reverserA=from(o,(44+42)/2*M,40),reverserB=from(reverserA,42*M,65)
const reduction=from(reverserB,(12+58)/2*M,150)
// Wheels as [id, arbor, centre, teeth, mate, h0, h1, material, spokes, module].
const WHEELS=[
 ['rotorGear','rotor',o,44,42,1.93,2.05,'steel',0],['reverserA','reverserA',reverserA,42,44,1.93,2.05,'gilt',0],['reverserB','reverserB',reverserB,42,42,1.93,2.05,'gilt',0],
 ['reverserPinion','reverserB',reverserB,12,58,1.5,1.63,'chrome',0],['reductionWheel','reduction',reduction,58,12,1.52,1.62,'gilt',4],
 ['ratchet','barrelArbor',barrel,80,42,1.22,1.48,'snail',0],['crownWheel','crownWheel',crownWheel,42,80,1.22,1.48,'snail',0],
 ['thirdWheel','third',third,76,14,.5,.62,'gilt',5]]
// Each wheel is turned so its teeth fall in the gaps of the one before it.
const PHASE={};for(const [a,b] of [['rotorGear','reverserA'],['reverserA','reverserB'],['reverserPinion','reductionWheel'],['ratchet','crownWheel']]){
 const f=WHEELS.find(w=>w[0]===a),t=WHEELS.find(w=>w[0]===b),al=turn(f[2],t[2]);PHASE[b]=al+pi+pi/t[3]-((PHASE[a]||0)-al)*f[3]/t[3]}

export function bought(kit,m,group,seat){
 const k=m.fit/2/R,kz=m.height/TALL;group.scale.set(k,k,kz);group.position.z=seat+SEAT*kz
 const {d,mesh,turning,chrome,steel,forged}=kit,shop=workshop(kit),{make,geneva,plate,gilt,snail,ruby,post,inlay,lift,screw,jewel}=shop
 const looks={gilt,snail,chrome,steel}
 mesh(make('b-plate',()=>{const s=new T.Shape();s.absarc(0,0,R,0,tau,false);s.holes.push(round(barrel.x,barrel.y,5.35));return flat(extrude(s,1,.1),10)}),[plate,chrome],0,0,-1)
 mesh(forged('b-flange',[m.over/m.fit],()=>brush(revolve([[6.2,SEAT],[R*m.over/m.fit,SEAT],[R*m.over/m.fit,-1.1],[R-.1,-1.1],[R-.1,-.98],[6.2,-.98]],.05),'round')),snail)
 mesh(make('b-floor',()=>brush(revolve([[.5,-1],[9,-1],[9,-.9],[.5,-.9]],.02),'round')),snail)
 mesh(forged('b-holder',[kit.bore/k],()=>tube(kit.bore/k-.1,R+.05,1,.06)),steel,0,0,-.5)
 mesh(make('b-stem',()=>tube(.42,0,6,.05,32).rotateY(pi/2)),steel,-R+3,0,.3)

 mesh(make('b-drum',()=>brush(revolve([[0,-.6],[5.2,-.6],[5.2,.82],[0,.82]],.12),'round')),gilt,barrel.x,barrel.y)
 const arbors={};for(const w of WHEELS)(arbors[w[1]]??=[]).push(w)
 for(const [name,list] of Object.entries(arbors))if(name!=='rotor'||d.rotor!=='None')turning(name,()=>{
  for(const [id,,,z,mate,h0,h1,look,spokes] of list){
   const radius=z*M/2
   lift(mesh(make('b-'+id,()=>{
    const s=arcs(new T.Shape(),outline({module:M,teeth:z,radius,kind:z<20?'pinion':'wheel',mate}));s.closePath()
    if(id==='rotorGear')s.holes.push(round(0,0,radius*.6))
    if(spokes)crossings(s,radius-.42,radius*.24,spokes,radius*.05+.03)
    return brush(extrude(s,h1-h0,.025,.45,3),'round')}),looks[look]),h0).rotation.z=PHASE[id]||0
   if(id==='ratchet'||id==='crownWheel')screw(0,0,h1+.15,id==='ratchet'?1.05:.66)
   if(id.startsWith('reverser')&&z>20){mesh(make('b-cap',()=>brush(revolve([[.3,h1-.01],[1.25,h1-.01],[1.25,h1+.05],[.3,h1+.05]],.02,64),'round')),snail)}}},list[0][2].x,list[0][2].y)

 turning('fourth',()=>mesh(make('b-fourth',()=>revolve([[0,.4],[.14,.4],[.14,1.26],[0,1.26]],.02,24)),chrome))
 turning('escape',()=>lift(mesh(make('b-escape',()=>{
  const s=new T.Shape();for(let i=0;i<15;i++)for(const [n,[r,q]] of [[1.5,0],[1.56,6],[1.98,10.5],[2.1,16.5],[2.02,17.5],[1.62,12.5],[1.5,17]].entries())s[i||n?'lineTo':'moveTo'](...polar(r,i*24+q))
  s.closePath();return brush(extrude(crossings(s,1.28,.42,4,.1),.12,.02,.4),'round')}),chrome),.05),escape.x,escape.y)
 turning('pallet',()=>{
  const g=new T.Shape(),pts=[[2.3,.34],[2.75,.38],[2.75,.2],[2.42,.13],[2.42,-.13],[2.75,-.2],[2.75,-.38],[2.3,-.34],[1.9,-.12],[.4,-.2],[.1,-.55],[-.42,-1.2],[-.72,-1.02],[-.35,-.4],[-.35,.4],[-.72,1.02],[-.42,1.2],[.1,.55],[.4,.2],[1.9,.12]]
  mesh(make('b-fork',()=>{pts.forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](x,y));g.closePath();return extrude(g,.16,.03)}),chrome,0,0,.03).rotation.z=lever},pallet.x,pallet.y)
 turning('balance',()=>balanceOn(kit,shop,{radius:4.2,h0:.72,h1:1.2},{radius:2.3,h0:1.32,h1:1.44},false),balance.x,balance.y)

 // Bridges: flat plates with polished edges, each on its own foot.
 const W=12.5,bridge=(id,h0,h1,draw,holes=[],feet=[],dir=.55)=>{
  mesh(make('b-'+id,()=>{const s=draw(new T.Shape());for(const h of holes)s.holes.push(h.length?round(...h):h);return flat(extrude(s,h1-h0,.07,.5,48),6.4,dir)}),[geneva,chrome],0,0,h0)
  for(const [n,[a0,a1,r0,r1,base=0]] of feet.entries())mesh(make('b-foot-'+id+n,()=>{const s=new T.Shape();s.absarc(0,0,r1,a0*rad,a1*rad,false);s.absarc(0,0,r0,a1*rad,a0*rad,true);s.closePath();return extrude(s,h0-base+.02,.03,.5,24)}),post,0,0,base)}
 const fix=(list,h)=>list.forEach(a=>screw(...polar(11.5,a),h)),seat2=a=>[...polar(11.5,a),.74]
 bridge('barrel',.9,1.16,s=>{s.absarc(0,0,W,72*rad,186*rad,false);s.lineTo(-3.4,-1.25);s.quadraticCurveTo(-1.6,-1.2,-1.4,.6);s.quadraticCurveTo(-1,3,1.6,4.4);s.quadraticCurveTo(3.2,6,...polar(W,72));return s},[seat2(80),seat2(168),seat2(122)],[[73,185,11,12.35]])
 fix([80,122,168],1.14)
 const t=third,window=new T.Path();window.absarc(t.x,t.y,2.95,-70*rad,55*rad,false);window.absarc(t.x,t.y,1.25,55*rad,-70*rad,true);window.closePath()
 bridge('train',.9,1.16,s=>{s.absarc(0,0,W,-64*rad,70*rad,false);s.quadraticCurveTo(3,5.6,1.9,4.1);s.quadraticCurveTo(-.7,2.6,-1.1,.4);s.quadraticCurveTo(-1.4,-1.6,.4,-2.2);s.bezierCurveTo(2,-3,.6,-6.4,1.2,-8.6);s.quadraticCurveTo(1.9,-9.7,...polar(W,-64));return s},
  [[t.x,t.y,.5],[escape.x,escape.y,.5],[0,0,.5],seat2(-52),seat2(4),seat2(48),window],[[-63,69,11,12.35]])
 for(const q of [t,escape,o])jewel(q.x,q.y,1.14,.42);fix([-52,4,48],1.14)
 {const e=from(pallet,4,-75),a=turn(pallet,e);mesh(make('b-palletBridge',()=>{const s=new T.Shape();s.absarc(0,0,.7,pi/2,pi*1.5,false);s.absarc(4,0,.7,-pi/2,pi/2,false);s.closePath();s.holes.push(round(0,0,.38));return brush(extrude(s,.22,.05),[1,0,0])}),[snail,chrome],pallet.x,pallet.y,.28).rotation.z=a;jewel(pallet.x,pallet.y,.48,.36);screw(e.x,e.y,.66,.5)}

 // Plate that carries the winding wheels of the rotor.
 const show=new T.Path();show.absarc(reduction.x,reduction.y,2.2,100*rad,300*rad,false);show.absarc(reduction.x,reduction.y,.95,300*rad,100*rad,true);show.closePath()
 bridge('automatic',1.66,1.88,s=>{s.absarc(0,0,W,14*rad,58*rad,false);s.bezierCurveTo(5,10.9,3,11.2,1.2,10.6);s.bezierCurveTo(-1.6,9.6,-1.9,6.6,-.9,4.9);s.bezierCurveTo(-.1,3.4,-2.6,2.6,-2.75,0);s.absarc(0,0,2.75,pi,tau-12*rad,false);s.bezierCurveTo(4.4,-.4,7,2.6,...polar(W,14));return s},
  [[reduction.x,reduction.y,.5],seat2(22),seat2(50),show],[[15,57,10.9,12.35,1.14]],-.5)
 fix([22,50],1.86);jewel(reduction.x,reduction.y,1.86,.42);for(const q of [reverserA,reverserB])jewel(q.x,q.y,2.12,.36)

 // Balance cock on one foot, shock protection and the regulator with its fine adjustment.
 const b=balance,foot=polar(11.3,205),dir=turn(b,{x:foot[0],y:foot[1]})
 bridge('cock',1.56,1.84,s=>{s.absarc(b.x,b.y,1.75,dir-80*rad-tau+pi*2,dir+80*rad,true);s.bezierCurveTo(-7,-7.1,-8,-7.6,...polar(W,217));s.absarc(0,0,W,217*rad,193*rad,true);s.bezierCurveTo(-9.6,-3.4,-7.4,-4.6,b.x+1.75*Math.cos(dir-80*rad),b.y+1.75*Math.sin(dir-80*rad));return s},[[b.x,b.y,1],[...foot,.74]],[[194,216,10.4,12.35]],-.9)
 screw(...foot,1.84)
 mesh(make('b-shock',()=>revolve([[.5,-.2],[.98,-.2],[.98,.02],[.5,-.07]],.02,48)),inlay,b.x,b.y,1.86);jewel(b.x,b.y,1.84,.48)
 mesh(make('b-clip',()=>new T.TubeGeometry(new T.CatmullRomCurve3([[-.62,.3],[-.3,-.1],[-.34,-.6],[0,-.3],[.34,-.6],[.3,-.1],[.62,.3],[0,.72]].map(([x,y])=>new T.Vector3(x,y,0)),true),72,.045,8)),inlay,b.x,b.y,1.9)
 const arm=(id,a,len,w,h,m)=>mesh(make('b-'+id,()=>{const s=new T.Shape(),q=Math.asin(w/1.42);s.absarc(0,0,1.42,q,tau-q,false);s.lineTo(len,-w*.45);s.absarc(len,0,w*.45,-pi/2,pi/2,false);s.closePath();s.holes.push(round(0,0,1.08));return brush(extrude(s,.07,.02,.5,40),[1,0,0])}),m,b.x,b.y,h).rotation.z=a
 arm('index',dir+62*rad,3,.34,1.86,chrome);arm('stud',dir-100*rad,2.5,.42,1.94,steel)
 const e=from(b,2.5,dir/rad-100);screw(e.x,e.y,2.08,.3)
 {const q=from(b,3,dir/rad+28);screw(q.x,q.y,1.9,.4,chrome)}

 if(d.rotor!=='None')turning('rotor',()=>rotorOn(kit,shop,12.3,2.24,2.96,d.rotor,d.calibre.toUpperCase()+'  ·  AUTOMATIC'))}

const ease=t=>t*t*(3-2*t)
// Angle of every moving part after t seconds, at the beat the maker states. The hands follow real time.
export function boughtAngles(m,t){
 const f=m.vph/7200,beats=t*2*f,n=Math.floor(beats),go=ease(Math.min(1,(beats-n)/(2*f)/.007)),step=n+go,second=step/(2*f)*tau/60,minute=second/60
 const rotor=1.1*Math.sin(t*1.7)+.7*Math.sin(t*.63),wind=rotor*44/42,wound=(1.1*1.7+.7*.63)*2/pi*t*(44/42)*(12/58),ratchet=-wound*.5
 return {rotor,reverserA:-wind,reverserB:wind,reduction:-wound,barrelArbor:ratchet,crownWheel:-ratchet*80/42,third:-second/7.5,fourth:second,escape:-step*tau/30,
  pallet:(n%2?1:-1)*5.25*rad*(1-2*go),balance:280*rad*Math.sin(tau*f*t),hour:minute/12,minute,second}}
