// The whole bracelet or strap, from the lugs round the wrist to the clasp.
import * as T from 'three'
import {revolve,tube,extrude,brush} from './shapes.js'
import {METALS,isLight} from './watchparts.js'
const pi=Math.PI,tau=pi*2
export const STEP=5.24,CLASP=17.5 // link pitch, half the clasp
export const barAt=d=>d.L/2-1.45 // spring bar, from the centre line
// Centre of the first link. It starts clear of the end link, which wraps the spring bar.
export const first=d=>(barAt(d)+2.85-d.D/2+.85)/Math.cos(.2)+STEP/4
// Length along the band, from the lugs, that the short view keeps.
export const SHORT=5.6+8*STEP

// Curve of one half, in the plane through 12 and 6 o'clock. It leaves the lugs almost flat, bends most
// at the side of the wrist and meets the other half at the clasp. Metal bracelets come in whole links.
export function wristPath(d){
 const FIRST=first(d),y0=d.D/2-.85,z0=d.H/2-7.7,a=.155,wish=(d.wrist+14)/2-y0,links=Math.max(7,Math.round((wish-CLASP-FIRST+STEP/2)/STEP)),S=CLASP+FIRST+links*STEP-STEP/2,N=600,h=S/N
 function trace(m){
  const w=u=>.35+Math.exp(-(((u-m)/.2)**2));let total=0
  for(let i=0;i<N;i++)total+=w((i+.5)/N)
  const c=(pi-a)/total,out=[[y0,z0,a]];let y=y0,z=z0,t=a
  for(let i=0;i<N;i++){const q=c*w((i+.5)/N);y+=Math.cos(t+q/2)*h;z-=Math.sin(t+q/2)*h;t+=q;out.push([y,z,t])}
  return out}
 let lo=.05,hi=.9;for(let i=0;i<40;i++){const m=(lo+hi)/2;if(trace(m)[N][0]>0)hi=m;else lo=m}
 const line=trace((lo+hi)/2)
 // s may run past the clasp centre, onto the other half.
 const at=s=>{
  if(s>S){const p=at(2*S-s);return {y:-p.y,z:p.z,t:tau-p.t}}
  if(s<0)return {y:y0+s*Math.cos(a),z:z0-s*Math.sin(a),t:a}
  const f=s/h,i=Math.min(N-1,Math.floor(f)),k=f-i,p=line[i],q=line[i+1];return {y:p[0]+(q[0]-p[0])*k,z:p[1]+(q[1]-p[1])*k,t:p[2]+(q[2]-p[2])*k}}
 return {S,links,first:FIRST,at,depth:z0-line[N][1]}}

// Leather grain: rounded cells packed tightly, light on top and dark in the creases.
function hide(g){
 g.fillStyle='#000';g.fillRect(-1,-1,2,2)
 let seed=7,rnd=()=>(seed=seed*16807%2147483647)/2147483647,n=30
 for(let i=0;i<n;i++)for(let k=0;k<n;k++){
  let x=-1+(i+.5+(k%2)/2+(rnd()-.5)*.5)*2/n,y=-1+(k+.5+(rnd()-.5)*.5)*2/n,R=(1.05+rnd()*.35)/n
  for(let dx of [-2,0,2])for(let dy of [-2,0,2]){if(Math.abs(x+dx)>1.1||Math.abs(y+dy)>1.1)continue
   let c=g.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,R);c.addColorStop(0,'#fff');c.addColorStop(.7,'#ddd');c.addColorStop(1,'#fff0');g.fillStyle=c;g.beginPath();g.arc(x+dx,y+dy,R,0,tau);g.fill()}}
}

export function strap(kit){
 const {d,r,rc,w,base,top,box,mesh,mat,metal,brushed,mirror,rubber,dark,printed}=kit,{W,band}=d,path=wristPath(d),{S,at,first:FIRST}=path
 const end=kit.short?Math.min(SHORT,S-CLASP):S,half=s=>w-.16-d.taper/2*Math.min(1,Math.max(0,s)/(S-CLASP))
 const slab=(lo,hi,e)=>b=>[[-b,lo+e],[-b,hi-e],[-b+e,hi],[b-e,hi],[b,hi-e],[b,lo+e],[b-e,lo],[-b+e,lo]]
 // Sweeps a cross-section along the curve from s0 to s1. corners(b,s) returns [across, thickness] pairs.
 // crisp keeps the edges between faces sharp, for metal parts.
 function sweep(j,corners,m,s0,s1,{crisp=false,wide=half}={}){
  const N=Math.max(8,Math.ceil((s1-s0)/1.1)),rings=[],pts=[],uvs=[],idx=[],faces=[]
  for(let n=0;n<=N;n++){const s=s0+(s1-s0)*n/N,p=at(s),b=wide(s);rings.push(corners(b,s).map(([x,q])=>[[x,j*(p.y+q*Math.sin(p.t)),p.z+q*Math.cos(p.t)],[x/b/2+.5,s/36]]))}
  const c=rings[0].length,tri=(a,b,e)=>j>0?idx.push(a,b,e):idx.push(a,e,b)
  if(crisp)for(let a=0;a<c;a++){const n0=pts.length/3;rings.forEach((g,n)=>{for(const k of [a,(a+1)%c]){pts.push(...g[k][0]);uvs.push(...g[k][1])}if(n){const h=n0+2*n;tri(h-2,h,h-1);tri(h-1,h,h+1)}})}
  else rings.forEach((g,n)=>{for(const [q,t] of g){pts.push(...q);uvs.push(...t)}if(n)for(let a=0;a<c;a++){const h=n*c+a,f=n*c+(a+1)%c;tri(h-c,h,f);tri(f,f-c,h-c)}})
  for(const e of [0,N]){const n0=pts.length/3;for(const [q,t] of rings[e]){pts.push(...q);uvs.push(...t)}for(let a=1;a<c-1;a++)e?tri(n0,n0+a,n0+a+1):tri(n0,n0+a+1,n0+a)}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(idx);geo.computeVertexNormals();m.side=T.DoubleSide
  return mesh(geo,m,0,0,0)}
 // A block, or any mesh drawn flat, laid on the band at s. lift is measured outward from its middle.
 const lay=(o,j,s,lift=0,x=0)=>{const p=at(s);o.position.set(x,j*(p.y+lift*Math.sin(p.t)),p.z+lift*Math.cos(p.t));o.rotation.x=-j*p.t;return o}
 const block=(j,s,x,width,len,depth,m,b=.38,lift=0)=>lay(box(0,0,0,width,len,depth,m,b),j,s,lift,x)
 const thread=mat(d.stitchColor,.02,.8)

 // Folding clasp: a curved cover over two blades, a flip lock and the maker's name.
 function clasp(width,outer){
  const e=.32,cover=b=>[[-b,-.2],[-b,outer-e],[-b+e,outer],[b-e,outer],[b,outer-e],[b,-.2],[b-.7,-.2],[b-.7,outer-.8],[-b+.7,outer-.8],[-b+.7,-.2]]
  sweep(1,cover,brushed,S-CLASP+.1,S+CLASP-5.4,{crisp:true,wide:()=>width})
  sweep(1,cover,mirror,S+CLASP-5.3,S+CLASP-.1,{crisp:true,wide:()=>width})
  block(1,S+CLASP-3,0,width*1.1,2.2,.5,brushed,.2,outer+.12)
  for(const [lift,len] of [[.3,CLASP-1.2],[-.65,CLASP-3]])sweep(1,slab(lift-.35,lift+.35,.12),metal,S-len,S+len,{crisp:true,wide:()=>width*.62})
  for(const k of [-1,1])lay(mesh(tube(.75,0,width*1.9,.1,32).rotateY(pi/2),mirror),1,S+k*(CLASP-1.1),.1)
  const ink=isLight('#'+METALS[d.caseMetal][0].toString(16).padStart(6,'0'))?'#1b1c1ee0':'#d5d7dae0'
  const map=printed('clasp',[d.brandText,ink],g=>{g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font='bold .5px Georgia';const l=g.measureText(d.brandText).width;if(l>1.7)g.font='bold '+.85/l+'px Georgia';g.rotate(-pi/2);g.fillText(d.brandText,0,0)},512)
  lay(mesh(new T.PlaneGeometry(9,9),mat(0xffffff,.3,.6,{map,transparent:true,depthWrite:false})),1,S-2.4,outer+.035)}

 // Pin buckle: frame, tongue, the punched tail lying over the other half, and two keepers.
 function buckle(m,lo,hi,keeper=m){
  const b=half(S)+.1,u=S+4,at2=hi+.15
  const tail=(q)=>q.map(([x,t])=>[x,t+hi-lo+.12]),s1=S+26
  sweep(1,(b,s)=>{const point=Math.min(1,Math.max(.12,(s1-s)/7)**.5);return tail(slab(lo,hi,.2)(b*point))},m,S-3,s1,{wide:()=>b-.35})
  const frame=new T.Shape(),X=b+1.7,Y=4.4;frame.moveTo(-X+1.4,-Y);frame.lineTo(X-1.4,-Y);frame.quadraticCurveTo(X,-Y,X,-Y+1.4);frame.lineTo(X,Y-1.4);frame.quadraticCurveTo(X,Y,X-1.4,Y);frame.lineTo(-X+1.4,Y);frame.quadraticCurveTo(-X,Y,-X,Y-1.4);frame.lineTo(-X,-Y+1.4);frame.quadraticCurveTo(-X,-Y,-X+1.4,-Y)
  const gap=new T.Path();for(const [n,[x,y]] of [[-b-.2,-Y+1.7],[-b-.2,Y-1.5],[b+.2,Y-1.5],[b+.2,-Y+1.7]].entries())gap[n?'lineTo':'moveTo'](x,y);gap.closePath();frame.holes.push(gap)
  lay(mesh(extrude(frame,1.5,.28),mirror),1,u,at2+(hi-lo)*.45)
  block(1,u-.2,0,1.15,7.6,.6,mirror,.2,at2+hi-lo+.55)
  for(const k of [12.5,19])sweep(1,q=>{const o=hi*2-lo+.75;return [[-q,lo-.5],[-q,o],[q,o],[q,lo-.5],[q-.45,lo-.1],[q-.45,o-.4],[-q+.45,o-.4],[-q+.45,lo-.1]]},keeper,S+k-1.6,S+k+1.6,{crisp:true,wide:()=>b+.65})
  for(let i=0;i<4;i++)lay(mesh(new T.CircleGeometry(.62,24),dark),1,S+9+i*5.6-(i>0?0:.4),2*hi-lo+.135)}

 // Solid end pieces fill the space between the lugs.
 // They follow the round case on the inside, and the centre runs on to meet the first link.
 const endLink=j=>{const b=w+.09,R=rc+.06,p=at(1.9),in1=b*.47,edge=barAt(d)+1.5
  for(const [x0,x1,y1,m] of [[-b,-in1-.04,edge,brushed],[-in1,in1,edge+(band==='Jubilee'?0:2.5),metal],[in1+.04,b,edge,brushed]]){
   const g=new T.Shape(),n=16;for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n;g[i?'lineTo':'moveTo'](x,j*Math.sqrt(R*R-x*x))}g.lineTo(x1,j*y1);g.lineTo(x0,j*y1);g.closePath()
   mesh(extrude(g,3,.22),m,0,0,p.z-1.35)}}
 if(band==='Rubber'||band==='Leather'){
  const lo=band==='Rubber'?-2:-1.2,thin=s=>1-.45*Math.min(1,Math.max(0,s)/30)
  if(band==='Leather'){rubber.bumpMap=kit.fixed('hide',hide,512);rubber.bumpScale=1.4;rubber.roughness=.62}
  const profile=band==='Rubber'
   ?(b,s)=>slab(lo*thin(s),1.99*thin(s),.45*thin(s))(b)
   :(b,s)=>{const t=thin(s);return [[-b,lo*t],[-b,.75*t],[-b*.86,1.1*t],[-b*.5,1.95*t],[b*.5,1.95*t],[b*.86,1.1*t],[b,.75*t],[b,lo*t]]}
  for(const j of [-1,1]){
   const stop=kit.short?end:band==='Rubber'?S-CLASP+1:S+(j<0?3:0)
   sweep(j,profile,rubber,-3,stop)
   if(band==='Rubber')for(const k of [-1,1])sweep(j,(b,s)=>[[-.5,1.86],[-.5,2.08],[-.3,2.3],[.3,2.3],[.5,2.08],[.5,1.86],[.3,1.72],[-.3,1.72]].map(([x,q])=>[k*b*.62+x,q*thin(s)]),rubber,-3,stop-(kit.short?0:1))
   else for(const k of [-1,1])for(let s=-1.4;s<Math.min(stop,S-6)-1;s+=2.05)block(j,s,k*half(s)*.88,.28,1.25,.22,thread,.09,1.11*thin(s))}
  if(!kit.short)band==='Rubber'?clasp(half(S)+.5,2.2):buckle(rubber,lo*.55,1.05)
  return}
 if(band==='NATO'){
  const map=printed('nato',[d.strapColor,d.stitchColor],g=>{g.fillStyle=d.strapColor;g.fillRect(-1,-1,2,2);g.fillStyle=d.stitchColor;g.fillRect(-.42,-1,.24,2);g.fillRect(.18,-1,.24,2);g.fillStyle='#0002';for(let i=0;i<160;i++)g.fillRect(-1,i/80-1,2,.005)},1024)
  map.wrapT=T.RepeatWrapping;const cloth=mat(0xffffff,.02,.85,{map})
  box(0,0,-top-.75,W-.4,d.L-6,1.1,cloth,.3)
  for(const j of [-1,1])sweep(j,slab(-.2,1,.2),cloth,-3,kit.short?end:S+(j<0?3:0))
  if(!kit.short)buckle(cloth,-.2,1,mirror)
  return}
 if(band==='Mesh'){
  const map=printed('mesh',[],g=>{g.fillStyle='#777';g.fillRect(-1,-1,2,2);for(let i=0;i<8;i++)for(let k=0;k<8;k++){let x=(i+(k%2)/2)/4-1,y=k/4-1;g.save();g.translate(x+.12,y+.12);g.rotate(k%2?.6:-.6);g.fillStyle='#fff';g.fillRect(-.13,-.05,.26,.1);g.fillStyle='#bbb';g.fillRect(-.13,.02,.26,.03);g.restore()}},512)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(4,7);const weave=mat(METALS[d.caseMetal][1],1,.34,{map})
  for(const j of [-1,1]){sweep(j,slab(-1.1,1.1,.4),weave,-3,kit.short?end:S-CLASP+1);box(0,j*(r-.9),at(0).z-.3,W-.32,3.6,3,metal,.45)}
  if(!kit.short)clasp(half(S)+.45,1.7)
  return}

 // Oyster and Jubilee links, all the way to the clasp.
 const pin=tube(.62,0,.1,.03,32).rotateY(pi/2)
 for(const j of [-1,1]){
  endLink(j)
  for(let i=0;i<path.links;i++){
   const s=FIRST+i*STEP;if(s>end-STEP/2+.1)break
   const xw=2*half(s),link=(x,o,width,depth,m,b=.38,len=STEP-.08)=>block(j,s+o,x,width,len,depth,m,b)
   if(band==='Jubilee'){
    for(const k of [-1,1])link(k*xw*.385,0,xw*.225,2.9,brushed)
    for(const k of [-1,0,1])for(const o of [-1.31,1.31])link(k*xw*.182,o,xw*.176,3.2,mirror,.6,STEP/2-.07)
   }else{
    for(const k of [-1,1])link(k*xw*.365,0,xw*.26,2.9,brushed)
    link(0,STEP/2,xw*.46,3.15,metal)}
   // Link screws show on the edge of the bracelet.
   for(const k of [-1,1]){lay(mesh(pin,mirror),j,s,0,k*(xw*.495+.01));lay(box(0,0,0,.05,1,.17,dark,.01),j,s,0,k*(xw*.495+.05)).rotation.x+=i*1.1}
  }}
 if(!kit.short)clasp(half(S)+.35,2)
}
