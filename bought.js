// The look of a bought automatic through the display back. Diameter, height and beat come from movements.js.
// The layout follows the back view and assembly drawings in Sellita's technical documentation for the SW200-1
// (revision 07, 2 September 2024): positions are read off those pictures, heights between parts are estimates.
// Other bought movements borrow this layout at their own size. Never take a size for manufacture from here.
// Coordinates are as in that back view: x right toward the stem, y up, z rising from the main plate toward the viewer.
import * as T from 'three'
import {outline} from './caliber.js'
import {workshop,balanceOn,rotorOn,arcs,round,polar,crossings} from './movement.js'
import {revolve,tube,extrude,brush,knurl} from './shapes.js'
const pi=Math.PI,tau=pi*2,rad=pi/180
const R=12.8,SEAT=-1.5,TALL=4.6
export const TRUE_LAYOUT='Sellita SW200-1'
const turn=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x),gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const along=(a,r,u)=>({x:a.x+r*Math.cos(u),y:a.y+r*Math.sin(u)})

const o={x:0,y:0},balance={x:.35,y:-6.5},escape={x:-3,y:-1.95},third={x:-4.1,y:5.2},barrel={x:3.1,y:7},crownWheel={x:7.3,y:2}
const reverserA={x:-3.1,y:-3.3},reverserB={x:-4.4,y:.7},reduction={x:-3.7,y:3.2},driver={x:-.9,y:4.6}
const lever=turn(escape,balance),pallet=along(escape,2.425,lever)
// Wheels as [id, arbor, centre, teeth, mate, radius, h0, h1, material, spokes].
const AB=gap(reverserA,reverserB)/2,RC=gap(barrel,crownWheel),WHEELS=[
 ['reverserA','reverserA',reverserA,40,40,AB,1.42,1.54,'brown',0],['reverserB','reverserB',reverserB,40,40,AB,1.42,1.54,'brown',0],
 ['reductionWheel','reduction',reduction,44,12,2.2,1.2,1.32,'gilt',0],['driver','driver',driver,56,10,2.75,1.42,1.54,'gilt',0],
 ['ratchet','barrelArbor',barrel,76,30,RC*76/114,1.2,1.42,'gilt',0],['crownWheel','crownWheel',crownWheel,38,76,RC*38/114,1.2,1.42,'chrome',0],
 ['centreWheel','fourth',o,76,12,3.55,.5,.62,'gilt',6],['thirdWheel','third',third,70,12,2.3,.3,.42,'gilt',5]]
const PHASE={};for(const [a,b] of [['reverserA','reverserB'],['ratchet','crownWheel']]){
 const f=WHEELS.find(w=>w[0]===a),t=WHEELS.find(w=>w[0]===b),u=turn(f[2],t[2]);PHASE[b]=u+pi+pi/t[3]-((PHASE[a]||0)-u)*f[3]/t[3]}

export function bought(kit,m,group,seat){
 const k=m.fit/2/R,kz=m.height/TALL;group.scale.set(k,k,kz);group.position.z=seat+SEAT*kz
 // The drawing has the stem on the right. Seen through the caseback the crown is on the left.
 const inner=kit.inside(group);inner.rotation.z=pi
 const {d,mesh,mat,turning,chrome,steel,forged,printed}=kit,shop=workshop(kit),{make,gilt,snail,ruby,inlay,lift,jewel}=shop
 const nickel=mat(0xa9a9a7,1,.36),satin=mat(0xd2d2d0,1,.42,{anisotropy:.6}),brown=mat(0x8a5436,1,.34,{anisotropy:.4}),black=mat(0x3a3b3f,1,.32)
 const looks={gilt,brown,chrome,snail},screw=(x,y,h,r=.62,m=chrome)=>shop.screw(x,y,h,r,m)
 const pin=(x,y,h,r=.42)=>mesh(make('b-pin'+r,()=>tube(r,r*.62,.1,.02,40)),black,x,y,h)
 const poly=(points)=>{const s=new T.Shape();points.forEach((q,i)=>s[i?'lineTo':'moveTo'](...q));s.closePath();return s}
 const plate=(id,h0,h1,draw,holes=[],m=nickel)=>mesh(make('b-'+id,()=>{const s=draw(new T.Shape());for(const h of holes)s.holes.push(h.length?round(...h):h);return extrude(s,h1-h0,.05,.5,56)}),[m,chrome],0,0,h0)
 const sector=(c,r0,r1,a0,a1)=>{const h=new T.Path();h.absarc(c.x,c.y,r1,a0*rad,a1*rad,false);h.absarc(c.x,c.y,r0,a1*rad,a0*rad,true);h.closePath();return h}

 // Main plate with the sinks for the barrel and the balance.
 plate('plate',-1,0,s=>{s.absarc(0,0,R,0,tau,false);return s},[[barrel.x,barrel.y,5.15],[balance.x,balance.y,1.5],[4.1,-8.6,.95]])
 mesh(forged('b-flange',[m.over/m.fit],()=>brush(revolve([[6.2,SEAT],[R*m.over/m.fit,SEAT],[R*m.over/m.fit,-1.1],[R-.1,-1.1],[R-.1,-.98],[6.2,-.98]],.05),'round')),snail)
 mesh(make('b-floor',()=>brush(revolve([[.5,-1.05],[12,-1.05],[12,-.95],[.5,-.95]],.02),'round')),snail)
 mesh(forged('b-holder',[kit.bore/k],()=>tube(kit.bore/k-.1,R+.05,1,.06)),steel,0,0,-.5)
 mesh(make('b-stem',()=>tube(.45,0,5,.05,32).rotateY(pi/2)),steel,R-1.5,0,.3)
 mesh(make('b-rim',()=>tube(12.72,12.35,.5,.05)),nickel,0,0,.2)
 mesh(make('b-drum',()=>brush(revolve([[0,-.9],[5,-.9],[5,.7],[0,.7]],.12),'round')),satin,barrel.x,barrel.y)

 const arbors={};for(const w of WHEELS)(arbors[w[1]]??=[]).push(w)
 for(const [name,list] of Object.entries(arbors))turning(name,()=>{
  for(const [id,,,z,mate,radius,h0,h1,look,spokes] of list){
   lift(mesh(make('b-'+id,()=>{
    const s=arcs(new T.Shape(),outline({module:radius*2/z,teeth:z,radius,kind:'wheel',mate}));s.closePath()
    if(spokes)crossings(s,radius-.42,radius*.24,spokes,radius*.05+.03)
    if(look==='brown')for(let i=0;i<7;i++)s.holes.push(round(...polar(radius*.62,i*360/7),.17))
    return brush(extrude(s,h1-h0,.025,.45,3),'round')}),looks[look]),h0).rotation.z=PHASE[id]||0
   mesh(make('b-arbor'+h0,()=>revolve([[0,h0-.2],[.16,h0-.2],[.16,h1+.12],[0,h1+.12]],.02,24)),chrome)
   if(id==='ratchet')screw(0,0,h1+.14,.9)
   if(id==='crownWheel'){mesh(make('b-crownCap',()=>brush(revolve([[.3,h1-.02],[1.5,h1-.02],[1.5,h1+.06],[.3,h1+.06]],.02,64),'round')),snail);screw(0,0,h1+.2,.8)}}},list[0][2].x,list[0][2].y)
 turning('escape',()=>lift(mesh(make('b-escape',()=>{
  const s=new T.Shape();for(let i=0;i<15;i++)for(const [n,[r,q]] of [[1.5,0],[1.56,6],[1.98,10.5],[2.1,16.5],[2.02,17.5],[1.62,12.5],[1.5,17]].entries())s[i||n?'lineTo':'moveTo'](...polar(r,i*24+q))
  s.closePath();return brush(extrude(crossings(s,1.28,.42,4,.1),.12,.02,.4),'round')}),chrome),.05),escape.x,escape.y)
 turning('pallet',()=>mesh(make('b-fork',()=>extrude(poly([[2.3,.34],[2.75,.38],[2.75,.2],[2.42,.13],[2.42,-.13],[2.75,-.2],[2.75,-.38],[2.3,-.34],[1.9,-.12],[.4,-.2],[.1,-.55],[-.42,-1.2],[-.72,-1.02],[-.35,-.4],[-.35,.4],[-.72,1.02],[-.42,1.2],[.1,.55],[.4,.2],[1.9,.12]]),.16,.03)),chrome,0,0,.03).rotation.z=lever,pallet.x,pallet.y)
 turning('balance',()=>balanceOn(kit,shop,{radius:5.35,h0:.6,h1:.95},{radius:2.3,h0:1.02,h1:1.12},false),balance.x,balance.y)

 // Train bridge on the left, barrel bridge on the right, each with a raised inner step.
 const W=12.3
 const left=(r,a1)=>s=>{s.absarc(0,0,r,96*rad,a1*rad,false);s.lineTo(-6.6,-8);s.lineTo(-5.9,-5.4);s.lineTo(-4.6,-.6);s.quadraticCurveTo(-1,-1.9,1,-.9);s.quadraticCurveTo(1.6,1,.1,2.4);s.quadraticCurveTo(-1.6,4,-1.9,7.6);s.closePath();return s}
 const right=r=>s=>{s.absarc(0,0,r,4*rad,91*rad,false);s.lineTo(-1.2,7.6);s.quadraticCurveTo(-1,4.6,.8,3);s.lineTo(3.9,1.6);s.lineTo(4.4,-3.2);s.lineTo(7.4,-3.3);s.lineTo(9.6,-1.6);s.closePath();return s}
 plate('train',.66,.96,left(W,229),[[-10.7,-5.7,.62],[third.x,third.y,.5]]);plate('trainStep',.9,1.14,left(10.3,231),[[third.x,third.y,.5],[-7.1,-6.15,.9]])
 plate('barrel',.74,.96,right(W));plate('barrelStep',.9,1.14,right(10.2))
 jewel(third.x,third.y,1.12,.42);screw(-7.1,-6.15,1.16,.78);screw(-10.7,-5.7,.92,.55)
 for(const q of [[-8.2,-4.3,1.14,.5],[-8.6,-7.6,.96],[-6.9,10,.96],[9,8,.96]])pin(...q);for(const q of [[-9.3,6.6],[6.5,9.6]])screw(...q,.98,.7)

 // Pallet bridge, low under the balance.
 plate('pallets',.24,.44,()=>poly([[-2.3,-5.2],[-4.9,-5.9],[-5.7,-7.6],[-4.6,-9],[-.8,-9.9],[1.2,-9.4],[1.6,-7.6],[-.6,-6.9]]),[[balance.x,balance.y,1.5]])
 jewel(pallet.x,pallet.y,.46,.36);screw(-1.9,-8.9,.5,.6);pin(-3.5,-8.25,.44)

 // Balance cock: a broad foot at the stem side and an arm that reaches over the balance staff.
 const b=balance
 plate('cock',1.2,1.52,s=>{
  s.moveTo(12.1,-2.2);s.lineTo(9.95,-2.35);s.quadraticCurveTo(9.5,-3.7,8.8,-3.85);s.lineTo(8.6,-4.1);s.absarc(7.7,-4.2,.95,0,pi*1.02,true);s.lineTo(1,-4.5);s.absarc(b.x,b.y,2.25,72*rad,295*rad,false)
  s.quadraticCurveTo(2.4,-8.3,3.4,-8.15);s.lineTo(5.3,-8.2);s.quadraticCurveTo(6.1,-8.5,7.2,-10.1);s.quadraticCurveTo(8.3,-9.6,9.2,-8.7);s.quadraticCurveTo(10.6,-7.4,11.1,-6);s.quadraticCurveTo(10.7,-4.6,11.9,-4);s.closePath();return s},[[b.x,b.y,1.05]])
 mesh(make('b-cockFoot',()=>extrude(poly([[10,-2.5],[12,-2.4],[11.7,-3.9],[10.9,-4.8],[10.9,-6],[9.1,-8.6],[7.3,-9.9],[6.5,-8.8],[7.2,-5.4],[9.2,-4]]),1.2,.04)),nickel,0,0,.02)
 screw(8.2,-6.4,1.54,.78);screw(7.7,-4.2,1.2,.72);pin(7.3,-8.9,1.52);pin(11.05,-2.85,1.52)
 // Regulator: stud carrier and index ring round the shock setting, with an eccentric screw in the fork.
 mesh(make('b-studRing',()=>brush(revolve([[1.5,0],[1.9,0],[1.9,.1],[1.5,.1]],.03,96),'round')),black,b.x,b.y,1.54)
 mesh(make('b-index',()=>{const s=new T.Shape(),q=34*rad;s.absarc(0,0,1.5,q,tau-q,false);s.lineTo(3.6,-1.2);s.lineTo(4.6,-1.2);s.lineTo(4.7,-.86);s.lineTo(3.9,-.82);s.absarc(4.65,0,1,230*rad,130*rad,true);s.lineTo(3.9,.82);s.lineTo(4.7,.86);s.lineTo(4.6,1.2);s.lineTo(3.6,1.2);s.closePath();s.holes.push(round(0,0,1.02));return brush(extrude(s,.12,.03,.5,40),[1,0,0])}),black,b.x,b.y,1.6)
 screw(5.05,-6.45,1.72,.74)
 mesh(make('b-stud',()=>extrude(poly([[-.45,-.42],[.45,-.42],[.45,.42],[-.45,.42]]),.3,.06)),black,-2.05,-8.1,1.46).rotation.z=.5
 mesh(make('b-studArm',()=>extrude(poly([[1.6,-.25],[2.7,-.25],[2.7,.25],[1.6,.25]]),.1,.03)),black,b.x,b.y,1.54).rotation.z=turn(b,{x:-2.05,y:-8.1})
 mesh(make('b-shock',()=>brush(revolve([[.52,-.2],[1,-.2],[1,.06],[.52,-.06]],.02,64),'round')),chrome,b.x,b.y,1.7);jewel(b.x,b.y,1.68,.5)
 mesh(make('b-clip',()=>new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:24},(_,i)=>{const u=i/24*tau,r=.52+.13*Math.cos(4*u);return new T.Vector3(r*Math.cos(u),r*Math.sin(u),0)}),true),96,.045,8)),inlay,b.x,b.y,1.72)
 // Scale for the fine adjustment, printed on the cock.
 {const map=printed('regulator',[],g=>{g.strokeStyle=g.fillStyle='#17181a';g.lineWidth=.045;for(let i=-3;i<=3;i++){const u=i*.42;g.beginPath();g.moveTo(.62*Math.cos(u),.62*Math.sin(u));g.lineTo(.86*Math.cos(u),.86*Math.sin(u));g.stroke()}g.font='bold .36px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('+',.52,.8);g.fillText('−',.52,-.8)},256)
  mesh(new T.CircleGeometry(1.55,48),mat(0xffffff,.2,.6,{map,transparent:true,depthWrite:false}),5.05,-6.45,1.526)}

 // Automatic framework. It carries the rotor and leaves windows over the reversing wheels.
 plate('frame',1.68,1.98,s=>{
  s.absarc(0,0,8.45,118*rad,232*rad,false);s.lineTo(-1.95,-5.75);s.quadraticCurveTo(-1,-4.3,.4,-4.1);s.lineTo(4,-4.4);s.quadraticCurveTo(6.4,-4.2,7.7,-3);s.absarc(0,0,8.3,-21*rad,20*rad,false)
  s.quadraticCurveTo(6.9,4.6,4.9,5.1);s.quadraticCurveTo(3.7,3.9,2.7,4.9);s.quadraticCurveTo(2.2,6,.9,6.2);s.quadraticCurveTo(-1.8,6.4,8.45*Math.cos(118*rad),8.45*Math.sin(118*rad));return s},
  [[7,.3,1.05],sector(reverserA,1.25,2.45,165,288),sector(reverserB,1.35,2.4,155,212),[reverserA.x,reverserA.y,.42],[reverserB.x,reverserB.y,.42],[reduction.x,reduction.y,.42],[-7.4,-.8,.78],[4.5,-3.3,.78]])
 for(const q of [reverserA,reverserB,reduction])jewel(q.x,q.y,1.98,.36)
 screw(-7.4,-.8,1.96,.72,black);screw(4.5,-3.3,1.96,.72,black);pin(-5.4,-5.4,1.98,.36)

 if(d.rotor==='None')return
 if(d.rotor!=='Standard')return void turning('rotor',()=>rotorOn(kit,shop,12.5,2.1,3,d.rotor,d.calibre.toUpperCase()+'  ·  AUTOMATIC'))
 // The maker's own rotor: heavy outer segment, two brushed steps and a black ball bearing.
 turning('rotor',()=>{
  const half=(r0,r1,y=.2)=>{const s=new T.Shape(),a=Math.asin(y/r1),q=Math.asin(y/r0);s.absarc(0,0,r1,a,pi-a,false);s.absarc(0,0,r0,pi-q,q,true);s.closePath();return s}
  mesh(make('b-heavy',()=>brush(extrude(half(9.85,12.65),.95,.12,.5,72),'radial')),[satin,chrome],0,0,2.06)
  mesh(make('b-step',()=>brush(extrude(half(7.35,9.95),.34,.04,.5,72),'radial')),[satin,chrome],0,0,2.44)
  mesh(make('b-web',()=>{const s=new T.Shape(),q=Math.asin(.3/7.45);s.absarc(0,0,7.45,q,pi-q,false);s.lineTo(-4.7,.5);s.quadraticCurveTo(-3.95,.5,-3.98,-.4);s.absarc(0,0,4,186*rad,354*rad,false);s.quadraticCurveTo(3.95,.5,4.7,.5);s.closePath();s.holes.push(round(0,0,2.4));return brush(extrude(s,.34,.04,.5,72),[1,.25,0])}),[satin,chrome],0,0,2.56)
  mesh(make('b-knurl',()=>knurl(2.52,.1,44,.3,.04,1)),black,0,0,2.72)
  for(const [r1,r0,h,m] of [[2.42,1.75,2.9,black],[1.72,1.3,2.84,snail],[1.26,.98,2.9,black]])mesh(make('b-race'+r1,()=>brush(tube(r1,r0,.3,.03,96),'round')),m,0,0,h-.15)
  for(let i=0;i<7;i++)mesh(make('b-ball',()=>new T.SphereGeometry(.13,16,12)),chrome,...polar(1.5,i*360/7),2.82)
  screw(0,0,3.02,.9)
  const words=d.calibre===TRUE_LAYOUT?'26 TWENTY-SIX JEWELS SWISS MADE':d.calibre.toUpperCase(),map=printed('b-rotor',[words],g=>{const n=words.length,step=Math.min(.092,2.9/n);g.fillStyle='#1b1c1e';g.textAlign='center';g.textBaseline='middle';g.font='600 .105px Arial';g.rotate(-(n-1)/2*step);for(const ch of words){g.fillText(ch,0,-.88);g.rotate(step)}},2048)
  mesh(new T.RingGeometry(5.6,7.3,96,1,0,pi),mat(0xffffff,.3,.5,{map,transparent:true,depthWrite:false}),0,0,2.906)})}

const ease=t=>t*t*(3-2*t)
// Angle of every moving part after t seconds, at the beat the maker states. The hands follow real time.
export function boughtAngles(m,t){
 const f=m.vph/7200,beats=t*2*f,n=Math.floor(beats),go=ease(Math.min(1,(beats-n)/(2*f)/.007)),step=n+go,second=step/(2*f)*tau/60,minute=second/60
 const rotor=1.1*Math.sin(t*1.7)+.7*Math.sin(t*.63),wind=rotor*2.43/AB,wound=(1.1*1.7+.7*.63)*2/pi*t*.25,ratchet=-wound*.04
 return {rotor,reverserA:-wind,reverserB:wind,reduction:-wound,driver:wound*.2,barrelArbor:ratchet,crownWheel:-ratchet*2,third:-second/7.5,fourth:second,escape:-step*tau/30,
  pallet:(n%2?1:-1)*5.25*rad*(1-2*go),balance:280*rad*Math.sin(tau*f*t),hour:minute/12,minute,second}}
