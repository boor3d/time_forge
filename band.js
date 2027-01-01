// The metal bracelet as parts a bracelet maker can quote: end links, rows of links on pins, and a folding clasp.
// Every link is hinged on two pins half a pitch apart. The side facing the wrist is rounded around each pin,
// so the bracelet bends inward freely and stops just past straight.
import {path,circle} from './step.js'
import {wristPath,STEP,CLASP,barAt} from './bracelet.js'
const HALF=STEP/2,PIN=.6,NOSE=1.27 // pin pitch, pin radius, radius of a link end
export const isMetalBand=d=>d.band==='Steel'||d.band==='Jubilee'
const rect=(x0,y0,x1,y1)=>path([[x0,y0],[x1,y0],[x1,y1],[x0,y1]])
// Pins along one half of the band, each exactly half a pitch from the last.
export function pinLine(d){
 const p=wristPath(d),out=[];let s=p.first-HALF/2
 for(let k=0;k<=2*p.links;k++){const q=p.at(s);out.push([q.y,q.z]);let lo=s+HALF*.9,hi=s+HALF*1.2;for(let i=0;i<40;i++){const m=(lo+hi)/2,t=p.at(m);if(Math.hypot(t.y-q.y,t.z-q.z)<HALF)lo=m;else hi=m}s=lo}
 return {path:p,pins:out,rows:p.links}}
function linkOutline(top,bead){
 const h=HALF/2,e=h+NOSE
 return {start:[-h,-NOSE],segs:[{to:[h,-NOSE]},{to:[e,0],c:[h,0],ccw:true},...[[e,top-.25],[e-.25,top],...(bead?[[.4,top],[0,top-.45],[-.4,top]]:[]),[-e+.25,top],[-e,top-.25],[-e,0]].map(to=>({to})),{to:[-h,-NOSE],c:[-h,0],ccw:true}]}}
// add() is the one from parts() in construct.js.
export function bandParts(d,s,add,barZ,{ext,rev,disc}){
 const {path:P,pins,rows}=pinLine(d),W=d.W,metal=d.caseMetal,jub=d.band==='Jubilee',who={supplier:'Bracelet maker'},grain={Brushed:'satin brushed along the band',Polished:'polished',Blasted:'fine bead blasted'}[d.caseFinish]+(metal==='Black'?', then black DLC':'')
 const wide=i=>W-.32-d.taper*Math.min(1,(P.first+i*STEP)/(P.S-CLASP)),share=jub?.54:.46,f2=v=>+v.toFixed(2)
 // Places a side outline (along the band, outward) between pins k and k+1. left and right are across the watch.
 const between=(k,x0,w)=>[1,-1].map(j=>{const [a,b]=[pins[k],pins[k+1]],c=(b[0]-a[0])/HALF,n=(b[1]-a[1])/HALF;return {at:[j>0?x0:-x0,j*(a[0]+b[0])/2,(a[1]+b[1])/2],z:[j,0,0],x:[0,j*c,n],ref:(j>0?'12':'6')+' side'}})
 const across=(len,y,z)=>({at:[-len/2,y,z],z:[1,0,0],x:[0,1,0]}),hole=(x,r)=>circle([x,0],r,false)
 // End link, in place at 12 o'clock.
 {const B=W/2+.09,R=s.rc+.06,yi=Math.sqrt(R*R-B*B),bar=barAt(d),yo=bar+1.5,zc=P.at(1.9).z-1.35,[py,pz]=pins[0],nose=wide(0)*share
  const body={start:[B,yi],segs:[{to:[B,yo]},{to:[-B,yo]},{to:[-B,yi]},{to:[B,yi],c:[0,0],ccw:false}]},side={x:[0,1,0],z:[1,0,0]}
  const tongue={start:[yo-.4,pz-NOSE],segs:[{to:[py,pz-NOSE]},{to:[py,pz+NOSE],c:[py,pz],ccw:true},{to:[yo-.4,pz+NOSE]},{to:[yo-.4,pz-NOSE]}]}
  add('Strap','End link',metal,{plate:{outer:body,holes:[],z0:zc-1.5,z1:zc+1.5},cad:{cut:[{fuse:[ext(body,zc-1.5,zc+1.5),ext(tongue,-nose/2,nose/2,[],side)]},rev(disc(.925,-B-1,B+1),{at:[0,bar,barZ],...side}),rev(disc(PIN+.025,-B-1,B+1),{at:[0,py,pz],...side})]}},
   {...who,uses:[{ref:'End link 12'},{x:[-1,0,0],ref:'End link 6'}],process:'Milled from solid',finish:grain,note:'Fits this case only. Check it in the case, with its spring bar, before the finish is applied.',key:[['Width between the lugs',2*B,-.02,.01,'Gap of 0.02 to 0.04 to each lug','Micrometer'],['Radius against the case',R,0,.03,'Follows the case without touching','Vision'],['Spring bar hole Ø',1.85,0,.05,'Bar turns freely','Pin gauge'],['Pin hole Ø',2*PIN+.05,0,.02,'Link moves freely','Pin gauge']]})}
 const H=HALF/2,outer=linkOutline(1.45),centre=linkOutline(1.55,jub)
 for(let i=0;i<rows;i++){
  const w=wide(i),ow=w*(jub?.225:.26),x=w*(jub?.385:.365),a=between(2*i,x-ow/2),b=between(2*i,-x-ow/2)
  add('Strap','Outer link '+(i+1),metal,{plate:{outer,holes:[hole(-H,PIN),hole(H,PIN)],z0:0,z1:ow}},{...who,uses:[a[0],b[0],a[1],b[1]],family:['Outer link','Row',i+1,f2(ow)],process:'Milled or cut from drawn bar',finish:grain,note:'Pins are pressed in here. Rows are counted from the case. Break the long top edges 0.3.',key:[['Pin hole Ø',2*PIN,-.015,-.005,'Holds the pin','Pin gauge'],['Pin hole spacing',HALF,-.01,.01,'Even bend, no stretch','Vision'],['Width',ow,-.03,0,'No rubbing between links','Micrometer']]})}
 for(let i=0;i<rows;i++){
  // The next row is narrower, so it sets the width.
  const w=wide(Math.min(i+1,rows-1))*share,uses=between(2*i+1,-w/2),block={outer:centre,holes:[hole(-H,PIN+.025),hole(H,PIN+.025)],z0:0,z1:w}
  const groove=[1/6*2,1/6*4].map(k=>ext(path([[1.65,-.35],[1.65,.35],[1.15,0]]),-4,4,[],{at:[0,0,w*k],z:[1,0,0],x:[0,1,0]}))
  add('Strap','Centre link '+(i+1),metal,{plate:block,...(jub&&{cad:{cut:[ext(centre,0,w,block.holes),...groove]}})},{...who,uses,family:['Centre link','Row',i+1,f2(w)],process:'Milled or cut from drawn bar',finish:jub?'polished':d.caseFinish==='Brushed'?'polished, or brushed to match':grain,note:(jub?'One piece that looks like six small links. ':'')+'Joins its row to the next. Turns freely on both pins. Row '+rows+' joins the clasp.',key:[['Pin hole Ø',2*PIN+.05,0,.02,'Link moves freely','Pin gauge'],['Pin hole spacing',HALF,-.01,.01,'Even bend, no stretch','Vision'],['Width',w,-.03,0,'No rubbing between links','Micrometer']]})}
 for(let i=0;i<rows;i++){
  const len=f2(wide(i)*.99-.2),screw=i>=rows-3
  add('Strap',(screw?'Link screw ':'Link pin ')+(i+1),'Hard steel',{turned:disc(PIN,0,len)},{...who,uses:[2*i,2*i+1].flatMap(k=>[1,-1].map(j=>({...across(len,j*pins[k][0],pins[k][1]),ref:(j>0?'12':'6')+' side'}))),family:[screw?'Link screw':'Link pin','Row',i+1,len],process:'Turned',finish:'polished',note:screw?'These rows come out to size the bracelet. Slotted head one end, thread the other, with low strength thread lock. Drawn as a plain pin.':'Pressed into the outer links, free in the centre link.',key:[['Ø',2*PIN,-.005,0,'Press and turning fit','Micrometer'],['Length',len,-.05,0,'Stays below the edge of the link','Caliper']]})}
 clasp(d,add,P,pins.at(-1),wide(rows-1),share,metal,grain,who,{ext,rev,disc,across})}

// Folding clasp on one arc. Positions run along the arc from its middle, toward 12 o'clock. Lift is outward.
function clasp(d,add,P,[py,pz],row,share,metal,finish,who,{ext,rev,disc,across}){
 const dz=pz-P.at(P.S).z,R=(py*py+dz*dz)/(2*dz),zc=P.at(P.S).z+R,e=Math.asin(py/R)*R,E=17.4
 const spot=(a,l)=>[(R+l)*Math.sin(a/R),zc-(R+l)*Math.cos(a/R)]
 const band=(a0,a1,l0,l1)=>({start:spot(a0,l1),segs:[{to:spot(a1,l1),c:[0,zc],ccw:true},{to:spot(a1,l0)},{to:spot(a0,l0),c:[0,zc],ccw:false},{to:spot(a0,l1)}]})
 const knob=(a,l,r)=>circle(spot(a,l),r,true),rod=(a,l,r,w)=>ext(knob(a,l,r),-w,w),place=[{z:[1,0,0],x:[0,1,0]}]
 const W=row+.7,in2=W/2-.8,blade=row*(jubWide(share)),b=blade/2,c=b*.48,slot=row*share/2+.1,A=[13.6,.6],B=[-6,-.1],L=[-9.5,.8],end=(a,l,len)=>across(len,...spot(a,l))
 const part=(name,outer,z0,z1,cad,x)=>add('Strap',name,metal,{plate:{outer,holes:[],z0,z1},cad},{...who,uses:place,finish,note:'A bought folding clasp of the same width and pin sizes can replace the clasp parts.',...x})
 const plate=band(-E,E,1.6,2.4),wall=band(-E,E,-.3,2.4)
 part('Clasp cover',plate,-W/2,W/2,{cut:[{fuse:[ext(plate,-W/2,W/2),ext(wall,-W/2,-in2),ext(wall,in2,W/2)]},rod(-e,0,.42,W),rod(-e+2.5,0,.42,W),rod(...A,.5,W),rod(...L,.5,W)]},{process:'Stamped or milled',note:'Logo: '+(d.brandText||'none')+'. Two bar positions, 2.5 apart, for fine sizing. The closing catch is the clasp maker\'s standard part.',key:[['Inside width',2*in2,0,.05,'Last link fits with little play','Caliper'],['Spring bar hole Ø',.84,0,.03,'Bar tip seats fully','Pin gauge']]})
 const one=band(B[0],A[0],.1,.9)
 part('Clasp long blade',one,-b,b,{cut:[{fuse:[{cut:[ext(one,-b,b),ext(band(B[0]-2,B[0]+1,-.2,1.5),-b-1,-c),ext(band(B[0]-2,B[0]+1,-.2,1.5),c,b+1)]},ext(knob(...A,.8),-b,b),ext(knob(...B,.8),-c,c)]},rod(...A,.52,b+1),rod(...B,.52,b+1)]},{process:'Stamped'})
 const two=band(B[0],e,-1.1,-.3)
 part('Clasp short blade',two,-b,b,{cut:[{fuse:[{cut:[ext(two,-b,b),ext(band(B[0]-2,B[0]+1,-2,1),-c-.1,c+.1),ext(band(e-1.6,e+4,-3,3),-slot,slot)]},...[[-b,-c-.1],[c+.1,b]].map(([x,y])=>ext(knob(...B,.8),x,y)),...[[-b,-slot],[slot,b]].map(([x,y])=>ext(knob(e,0,1.2),x,y))]},rod(...B,.52,b+1),rod(e,0,PIN,b+1)]},{process:'Stamped'})
 const lid=band(-E-.2,-8.6,2.5,3),cheek=band(-E-.2,-8.6,.2,3)
 part('Clasp safety lock',lid,-W/2-.7,W/2+.7,{cut:[{fuse:[ext(lid,-W/2-.7,W/2+.7),ext(cheek,-W/2-.7,-W/2-.1),ext(cheek,W/2+.1,W/2+.7)]},rod(...L,.5,W)]},{process:'Stamped'})
 const pin=(name,a,l,len,r=.5)=>add('Strap',name,'Hard steel',{turned:disc(r,0,len)},{...who,uses:[end(a,l,len)],process:'Turned',note:'Ø'+(2*r).toFixed(2)+', riveted or pressed flush.'})
 pin('Clasp cover pin',...A,W-.1);pin('Clasp blade pin',...B,blade-.1);pin('Clasp lock pin',...L,W+1.3);pin('Clasp end pin',e,0,blade-.1,PIN)
 const q=2*in2-.1;add('Strap','Clasp spring bar','Hard steel',{turned:path([[0,0],[.4,0],[.4,.7],[PIN,.7],[PIN,q+.7],[.4,q+.7],[.4,q+1.4],[0,q+1.4]])},{...who,uses:[end(-e,0,q+1.4)],make:'Buy',process:'Turned',note:'Ø1.2, tips Ø0.8.'})}
const jubWide=share=>share>.5?.74:.62
// Bands that are bought by size rather than made to a drawing.
export function bandOrder(d){
 const end=d.W-d.taper,size=d.W+' mm at the lugs, '+end+' mm at the buckle, for a '+d.wrist+' mm wrist, Ø1.8 spring bars'
 return {Rubber:[['Rubber strap','FKM rubber, colour '+d.strapColor+', curved ends, '+size],['Folding clasp',NAMEOF(d)+', '+end+' mm']],Leather:[['Leather strap','Colour '+d.strapColor+', stitching '+d.stitchColor+', '+size],['Pin buckle',NAMEOF(d)+', '+end+' mm']],NATO:[['One piece fabric strap','Colour '+d.strapColor+', stripe '+d.stitchColor+', '+d.W+' mm, for a '+d.wrist+' mm wrist, steel keepers']],Mesh:[['Mesh bracelet with clasp',NAMEOF(d)+', '+size+', straight ends']]}[d.band]||[]}
const NAMEOF=d=>({Steel:'Steel 316L',Black:'Steel 316L, black DLC'})[d.caseMetal]||d.caseMetal
