// Selectable watch geometry. Each builder receives the kit made in model.js build():
// d (design), a (dial radius), face (dial height), mesh/box/disk/ring/poly helpers and named materials.
import * as T from 'three'
import {FontLoader} from 'three/addons/loaders/FontLoader.js'
import typeface from 'three/examples/fonts/helvetiker_bold.typeface.json'
const pi=Math.PI,tau=pi*2,rad=pi/180
const font=new FontLoader().parse(typeface)

// [satin, polished, tint for the brushed grain texture]
export const METALS={
 Steel:[0xbac1c6,0xdbe2ea,0xffffff],Titanium:[0x8b8e91,0xa7aaad,0xb9b7b4],Black:[0x1c1e22,0x2b2e34,0x33363c],
 Gold:[0xd3a24a,0xf0c56e,0xffcf7c],'Rose gold':[0xcb8d6b,0xe9b093,0xffc0a0],Bronze:[0x94673a,0xb88450,0xd09a62]}
export const DIALS={Ink:'#10151c',Atlantic:'#16467b',Forest:'#12513f',Frost:'#c4cbd3'}
export const BEZELS={Black:'#11151a',Blue:'#183c67',Burgundy:'#72283b',Steel:'#8a9199'}
export const ACCENTS={Ice:'#46bafa',Amber:'#f1a51d',Red:'#e7291e'}
export const ROMAN=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
export const CROWN={"3 o'clock":0,"4 o'clock":-30,"9 o'clock":180}
export const TACHY=[500,400,300,240,200,170,150,130,120,110,100,90,80,70,60]
export const spaced=t=>[...t].join(' ')
export const isLight=hex=>{let n=parseInt(hex.slice(1),16);return (n>>16)*.299+(n>>8&255)*.587+(n&255)*.114>140}
export const dialHex=d=>d.dial==='Custom'?d.dialColor:DIALS[d.dial]
export const bezelHex=d=>d.bezel==='Custom'?d.bezelColor:BEZELS[d.bezel]
export const accentHex=d=>d.accent==='Custom'?d.accentColor:ACCENTS[d.accent]
export const printHex=d=>({White:'#f3f4ed',Black:'#161f2d',Gold:'#d9b26a'})[d.printTone]||(isLight(dialHex(d))?'#161f2d':'#f3f4ed')
// Date window centre and sub-dial centres, in mm from the dial centre (y up)
export function datePos(d){let a=d.aperture/2,k=a-4.6;return {"3 o'clock":[a-3.1,0],'4:30':[k*Math.SQRT1_2,-k*Math.SQRT1_2],"6 o'clock":[0,-a+2.9]}[d.date]}
export function subdialsAt(d){let a=d.aperture/2,R=a*.2;return d.subdials==='None'?[]:d.subdials==='Small seconds'?[[0,-a*.47,a*.23]]:[[a*.47,0,R],[0,-a*.47,R],[-a*.47,0,R]]}
export const skipMarker=(d,i)=>d.date==="3 o'clock"&&i===3||d.date==="6 o'clock"&&i===6

function numeral(kit,text,size,x,y,z,turn=0){
 let {mesh,trim,lume}=kit,shapes=font.generateShapes(text,size)
 for(let [m,h,lift,b] of [[trim,.3,0,.03],[lume,.03,.34,0]]){
  let g=new T.ExtrudeGeometry(shapes,{depth:h,curveSegments:8,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:1})
  g.computeBoundingBox();let c=g.boundingBox.getCenter(new T.Vector3());g.translate(-c.x,-c.y,0)
  mesh(g,m,x,y,z+lift).rotation.z=turn}
}
export function markers(kit){
 let {d,a,face,poly,box,disk,trim,lume}=kit,s=d.markerSize,style=d.marker,script=style==='Arabic'||style==='Roman'
 for(let i=0;i<12;i++){
  if(skipMarker(d,i))continue
  let u=tau*i/12,x=Math.sin(u)*(a-3),y=Math.cos(u)*(a-3)
  if(style==='Roman')numeral(kit,ROMAN[i],2.1*s,x,y,face+.05,-u)
  else if(style==='Arabic'||style==='3-6-9'&&i&&i%3===0)numeral(kit,String(i||12),2.5*s,Math.sin(u)*(a-3.3),Math.cos(u)*(a-3.3),face+.05)
  else if(!i){let q=(v,c)=>c+(v-c)*s,c=a-3.4
   for(let k of [-1,1]){poly([[k*.12,q(a-1.97,c)],[k*1.84*s,q(a-1.97,c)],[k*.12,q(a-5.2,c)]],face+.01,.4,trim);poly([[k*.27,q(a-2.14,c)],[k*1.57*s,q(a-2.14,c)],[k*.27,q(a-4.6,c)]],face+.43,.03,lume,.01)}}
  else if(style==='Round'&&i%3){disk(.99*s,face+.19,.38,trim,x,y);disk(.8*s,face+.39,.06,lume,x,y)}
  else{box(x,y,face+.22,1.46*s,3.02*s,.44,trim).rotation.z=-u;box(x,y,face+.44,1.12*s,2.65*s,.05,lume).rotation.z=-u}
 }
}
function handOutline(style,h,wide,f,b){
 let j=wide*f/2,tip=h-b*.4
 if(style==='Baton')return [[-j,b],[j,b],[j,h-(b>0?.7:0)],[-j,h-(b>0?.7:0)]]
 if(style==='Dauphine'){let s=h*.2;return b>0?[[0,s*.6],[j*1.3,s+.6],[0,h-2.2],[-j*1.3,s+.6]]:[[0,b*1.6],[j*1.7,s],[0,h],[-j*1.7,s]]}
 if(style==='Leaf'){
  let right=[],n=14,lo=b,hi=b>0?h-2.4:h
  for(let i=0;i<=n;i++){let t=i/n;right.push([j*(.16+1.25*Math.sin(pi*Math.pow(t,1.15))**1.4),lo+(hi-lo)*t])}
  return [...right,...right.slice().reverse().map(([x,y])=>[-x,y])]}
 return [[-j,b],[j,b],[j,h-1.98],[0,tip],[-j,h-1.98]]
}
export function hands(kit){
 let {d,a,face,poly,box,disk,ring,mesh,trim,lume,red,dark}=kit
 let turns=[-(d.hour%12+d.minute/60)*30*rad,-d.minute*6*rad]
 for(let n of [0,1]){
  let h=a*(n?d.minLen:d.hourLen)/100,wide=(n?1.32:1.66)*d.handW,z=face+(n?.96:.64),turn=turns[n]
  if(d.hands==='Mercedes'&&!n){
   let R=1.72*d.handW,c=h*.62,at=(m,z)=>{m.position.set(-Math.sin(turn)*c,Math.cos(turn)*c,z);return m},stem=.42*d.handW
   poly([[-stem,-1],[stem,-1],[stem,c-R+.2],[-stem,c-R+.2]],z,.11,trim).rotation.z=turn
   poly([[-stem*1.3,c+R-.2],[stem*1.3,c+R-.2],[0,h]],z,.11,trim).rotation.z=turn
   at(ring(R,R-.34,0,.17,trim),z+.055);at(disk(R-.3,0,.08,lume),z+.05)
   for(let k=0;k<3;k++){let q=turn+k*tau/3;box(-Math.sin(turn)*c-Math.sin(q)*R*.45,Math.cos(turn)*c+Math.cos(q)*R*.45,z+.06,.24,R*.9,.16,trim).rotation.z=q}
   continue}
  poly(handOutline(d.hands,h,wide,1,-1),z,.11,trim).rotation.z=turn
  poly(handOutline(d.hands,h,wide,.67,1.65),z+.14,.11,lume).rotation.z=turn
 }
 if(d.gmtHand==='On'){
  let h=a*.8,turn=-d.gmtHour*15*rad,z=face+.5
  poly([[-.17,-1],[.17,-1],[.17,h-2.6],[-.17,h-2.6]],z,.06,red,.01).rotation.z=turn
  poly([[-1.15,h-2.6],[1.15,h-2.6],[0,h]],z,.06,red,.01).rotation.z=turn}
 let u=-d.second*6*rad
 if(d.secondHand!=='None'&&d.subdials!=='Small seconds'){
  box(-Math.sin(u)*4.6,Math.cos(u)*4.6,face+1.32,.17,18,.1,red).rotation.z=u
  if(d.secondHand==='Lollipop')for(let [m,h,k] of [[red,1.34,.81],[lume,1.42,.58]])disk(k,face+h,.08,m,-11*Math.sin(u),11*Math.cos(u))}
 for(let [i,[x,y,R]] of subdialsAt(d).entries()){
  let q=d.subdials==='Small seconds'?u:[-.9,0,.6][i],m=d.subdials==='Small seconds'?red:trim
  box(x-Math.sin(q)*R*.3,y+Math.cos(q)*R*.3,face+.2,.2,R*1.1,.08,m).rotation.z=q;disk(.32,face+.22,.16,m,x,y)}
 disk(.83,face+1.4,.28,trim);disk(.4,face+1.56,.08,dark)
}
export function dateWindow(kit){
 let at=datePos(kit.d);if(!at)return
 let {d,face,box,mesh,mat,trim,texture}=kit,[x,y]=at
 let map=texture(g=>{g.fillStyle='#f6f4ec';g.fillRect(-1,-1,2,2);g.fillStyle='#14171b';g.textAlign='center';g.textBaseline='middle';g.font='bold 1.25px Arial';g.scale(.8,1);g.fillText(d.dateDay,0,.08)},256)
 mesh(new T.PlaneGeometry(2.6,2),mat(0xffffff,.05,.6,{map}),x,y,face+.03)
 for(let s of [-1,1]){box(x,y+s*1.05,face+.08,2.86,.14,.14,trim);box(x+s*1.36,y,face+.08,.14,2.2,.14,trim)}
}
// Printed artwork. Canvas spans the dial, -1..1 with y down.
export function dialArt(g,d){
 let ink=printHex(d),a=d.aperture/2,low=d.subdials!=='None'
 g.strokeStyle=g.fillStyle=ink;g.textAlign='center'
 if(d.track!=='None')for(let i=0;i<60;i++){g.fillRect(-.004,-.957,.008,i%5?.037:.059);g.rotate(tau/60)}
 if(d.track==='Railroad'){g.lineWidth=.004;for(let r of [.957,.92]){g.beginPath();g.arc(0,0,r,0,tau);g.stroke()}}
 for(let [x,y,R] of subdialsAt(d)){
  g.save();g.translate(x/a,-y/a);R/=a
  g.fillStyle=isLight(dialHex(d))?'#0002':'#0006';g.beginPath();g.arc(0,0,R,0,tau);g.fill()
  g.lineWidth=.006;g.beginPath();g.arc(0,0,R,0,tau);g.stroke();g.fillStyle=ink
  for(let i=0;i<60;i++){g.fillRect(-.002,-R+.008,.004,i%5?.014:.032);g.rotate(tau/60)}
  g.restore()}
 let put=(text,font,size,y,room)=>{if(!text)return;g.font=font(size);let w=g.measureText(text).width;if(w>room)g.font=font(size*room/w);g.fillText(text,0,y)}
 put(d.brandText,s=>'bold '+s+'px Georgia',.155,low?-.43:-.39,.86)
 put(spaced(d.line2),s=>s+'px Arial',low?.045:.055,low?-.255:.532,low?.5:.9)
 g.fillStyle='#ed5037';put(spaced(d.line1),s=>'bold '+s+'px Arial',low?.052:.066,low?-.335:.438,low?.6:.9)
}
// Bezel insert artwork. Canvas spans the insert, inner = inner / outer radius.
export function bezelArt(g,d,inner){
 let m=(1+inner)/2,band=1-inner,size=Math.min(.112,band*.63),color=bezelHex(d),ink=isLight(color)?'#14181d':'#fffbee'
 g.fillStyle=color;g.fillRect(-1,-1,2,2)
 if(d.bezelType==='GMT'){g.fillStyle=d.bezelColor2;g.fillRect(-1,0,2,1);if(isLight(color)!==isLight(d.bezelColor2))ink='#fffbee'}
 g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font='bold '+size+'px Arial'
 let pip=()=>{g.beginPath();g.moveTo(-.083,-.98);g.lineTo(.083,-.98);g.lineTo(0,-inner-.01);g.fill()}
 if(d.bezelType==='GMT')for(let i=0;i<24;i++){if(!i)pip();else if(i%2)g.fillRect(-.011,-m-.02,.022,.04);else g.fillText(i,0,-m);g.rotate(tau/24)}
 else if(d.bezelType==='Tachymeter'){
  g.font='bold '+size*.72+'px Arial'
  for(let v of TACHY){g.save();g.rotate(tau*60/v);g.fillText(v,0,-m+.012);g.fillRect(-.006,-.985,.012,band*.17);g.restore()}
  g.font='bold '+size*.5+'px Arial';g.save();g.rotate(tau*.055);g.fillText('TACHY',0,-m);g.restore()}
 else for(let i=0;i<60;i++){
  if(i%10===0&&i)g.fillText(i,0,-m)
  else if(i)g.fillRect(i%5?-.006:-.016,-.98,i%5?.012:.032,band*(i%5?.29:.73))
  else pip()
  g.rotate(tau/60)}
}
export function bezel(kit){
 let {d,r,a,base,box,ring,disk,mesh,mat,metal,mirror,lume,texture}=kit,type=d.bezelType
 if(type==='Smooth'||type==='Fluted'){
  ring(r-.34,a+.03,base+1.54,2.75,mirror,type==='Smooth'?.9:.3)
  if(type==='Fluted')for(let i=0,n=90,m=(r+a)/2-.1;i<n;i++){let u=i*tau/n,o=box(m*Math.sin(u),m*Math.cos(u),base+2.86,.78,r-a-1.1,.78,mirror,.05);o.rotation.order='ZYX';o.rotation.set(0,pi/4,-u)}
  return}
 ring(r-.34,a+.03,base+1.54,2.75,mirror,.18)
 if(type!=='Tachymeter')for(let i=0;i<120;i++){let u=i*tau/120;box((r-.34)*Math.sin(u),(r-.34)*Math.cos(u),base+1.51,.53,.64,2.27,metal,.16).rotation.z=-u}
 let insert=texture(g=>bezelArt(g,d,(a+.3)/(r-.62)))
 mesh(new T.RingGeometry(a+.3,r-.62,192),mat(0xffffff,.36,.21,{map:insert}),0,0,base+2.93)
 if(type==='Dive'){disk(.77,base+3,.14,mirror,0,(a+r)/2);disk(.58,base+3.1,.09,lume,0,(a+r)/2)}
}
export function crystal(kit){
 let {d,a,top,ring,circle,mesh,box,mirror,glass}=kit,c=a-.16,lift=0
 ring(a+.01,a-.19,top-.63,1.26,mirror,.085)
 if(d.crystal==='Domed'){let h=lift=.95,R=(c*c+h*h)/(2*h);mesh(new T.SphereGeometry(R,96,24,0,tau,0,Math.asin(c/R)).rotateX(pi/2),glass,0,0,top-R+h)}
 else if(d.crystal==='Box'){lift=1.1;mesh(new T.CylinderGeometry(c-.25,c,lift,144,1,true).rotateX(pi/2),glass,0,0,top+lift/2);circle(c-.25,top+lift,glass)}
 else circle(c,top,glass)
 let at=d.magnifier==='On'&&datePos(d)
 if(at){let R=c,x=at[0],y=at[1],z=d.crystal==='Domed'?lift*(1-(x*x+y*y)/(R*R)):lift;box(x,y,top+z+.12,3.6,2.9,.5,glass,.24)}
}
export function crown(kit){
 let {d,r,base,box,disk,metal,mirror,dark}=kit,R=d.crownD/2,h=d.crownL,z=base-2.9
 if(d.guards==='On')for(let s of [-1,1])box(r-1.4,s*(R+2.4),z,6.4,3.9,4.8,metal,.94)
 disk(R-.02,z,h+.8,metal,r+(h-.8)/2,0).rotation.y=pi/2
 disk(R-.42,z,.26,mirror,r+h+.03,0).rotation.y=pi/2
 let n=Math.round(R*12)
 for(let i=0;i<n;i++){let u=i*tau/n;box(r+(h-.8)/2+.08,(R-.01)*Math.cos(u),z+(R-.01)*Math.sin(u),h+.07,.35,.33,mirror).rotation.x=u}
 for(let k of [-1,1])box(r+h+.2,k*1.02*R/3.3,z,.16,.48,2.12*R/3.3,dark,.06).rotation.x=k*.43
 if(d.pushers==='On')for(let s of [-1,1]){
  let u=s*pusherAngle(d)*rad,at=(q,x,len,m)=>{let o=disk(q,z,len,m,Math.cos(u)*x,Math.sin(u)*x);o.rotation.order='ZYX';o.rotation.set(0,pi/2,u)}
  at(1.25,r+.6,3,metal);at(1.75,r+2.6,1.7,mirror)}
}
export const pusherAngle=d=>Math.asin((d.crownD/2+6.15)/(d.D/2))/rad
// Sweeps a cross-section along the hanging curve of a strap. corners(b) returns [across, thickness] pairs.
function sweep(kit,j,corners,m){
 let {d,r,w,base,mesh}=kit,y=r-.85,z=base-2.94,pts=[],uvs=[],idx=[],N=56,c
 for(let n=0;n<=N;n++){
  let l=n*36/N,t=.16+l/53,Y=y-3+53*(Math.sin(t)-Math.sin(.16)),Z=z+.5+53*(Math.cos(t)-Math.cos(.16)),b=w-.18-d.taper/2*Math.min(l/30,1)
  let ring=corners(b);c=ring.length
  for(let [x,q] of ring){pts.push(x,j*(Y+q*Math.sin(t)),Z+q*Math.cos(t));uvs.push(x/b/2+.5,l/36)}
  if(n)for(let a=0;a<c;a++){let h=n*c+a,f=n*c+(a+1)%c;idx.push(h-c,h,f,f,f-c,h-c)}
 }
 for(let a=1;a<c-1;a++)idx.push(0,a,a+1,N*c,N*c+a+1,N*c+a)
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(idx);geo.computeVertexNormals();m.side=T.DoubleSide
 return mesh(geo,m,0,0,0)
}
export function strap(kit){
 let {d,r,w,base,top,box,mat,metal,brushed,mirror,rubber,texture}=kit,{W,band}=d
 rubber.color.set(d.strapColor)
 let slab=(lo,hi,e)=>b=>[[-b,lo+e],[-b,hi-e],[-b+e,hi],[b-e,hi],[b,hi-e],[b,lo+e],[b-e,lo],[-b+e,lo]]
 let thread=mat(d.stitchColor,.02,.8),weave,cloth
 if(band==='Mesh'){
  let map=texture(g=>{g.fillStyle='#777';g.fillRect(-1,-1,2,2);for(let i=0;i<8;i++)for(let k=0;k<8;k++){let x=(i+(k%2)/2)/4-1,y=k/4-1;g.save();g.translate(x+.12,y+.12);g.rotate(k%2?.6:-.6);g.fillStyle='#fff';g.fillRect(-.13,-.05,.26,.1);g.fillStyle='#bbb';g.fillRect(-.13,.02,.26,.03);g.restore()}},512)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(4,7);weave=mat(metal.color.getHex(),.9,.34,{map})}
 if(band==='NATO'){
  let map=texture(g=>{g.fillStyle=d.strapColor;g.fillRect(-1,-1,2,2);g.fillStyle=d.stitchColor;g.fillRect(-.42,-1,.24,2);g.fillRect(.18,-1,.24,2);g.fillStyle='#0002';for(let i=0;i<160;i++)g.fillRect(-1,i/80-1,2,.005)},1024)
  cloth=mat(0xffffff,.02,.85,{map})
  box(0,0,-top-.75,W-.4,d.L-6,1.1,mat(d.strapColor,.02,.85),.3)}
 for(let j of [-1,1]){
  if(band==='Rubber'){
   sweep(kit,j,slab(-2,1.99,.49),rubber)
   for(let k of [-1,1])sweep(kit,j,b=>[[-.5,1.86],[-.5,2.08],[-.3,2.3],[.3,2.3],[.5,2.08],[.5,1.86],[.3,1.72],[-.3,1.72]].map(([x,q])=>[k*b*.62+x,q]),rubber)
   continue}
  if(band==='Leather'){
   sweep(kit,j,b=>[[-b,-1.2],[-b,.75],[-b*.86,1.1],[-b*.5,1.95],[b*.5,1.95],[b*.86,1.1],[b,.75],[b,-1.2]],rubber)
   for(let k of [-1,1])for(let n=0;n<17;n++){
    let l=1.6+n*2.05,t=.16+l/53,Y=r-3.85+53*(Math.sin(t)-Math.sin(.16)),Z=base-2.44+53*(Math.cos(t)-Math.cos(.16)),b=w-.18-d.taper/2*Math.min(l/30,1),q=1.13
    box(k*b*.88,j*(Y+q*Math.sin(t)),Z+q*Math.cos(t),.28,1.25,.22,thread).rotation.x=-j*t}
   continue}
  if(band==='NATO'){sweep(kit,j,slab(-.2,1,.2),cloth);continue}
  if(band==='Mesh'){sweep(kit,j,slab(-1.1,1.1,.4),weave);box(0,j*(r-.9),base-3.2,W-.32,3.6,3.2,metal,.45);continue}
  let y=r-.85,z=base-2.94
  for(let i=0;i<7;i++){
   let t=.155+i*.098,step=5.24,xw=W-.32-Math.min(d.taper,i*.58*d.taper/3)
   function link(x,offset,width,depth,m,b=.38,len=step-.08){let q=box(x,j*(y+Math.cos(t)*offset),z-Math.sin(t)*offset,width,len,depth,m,b);q.rotation.x=-j*t}
   if(band==='Jubilee'){
    for(let k of [-1,1])link(k*xw*.385,0,xw*.225,3.75,brushed)
    for(let k of [-1,0,1])for(let o of [-1.31,1.31])link(k*xw*.182,o,xw*.176,4.1,mirror,.6,step/2-.07)
   }else{
    for(let k of [-1,1])link(k*xw*.365,0,xw*.26,3.75,brushed)
    link(0,1.58,xw*.46,4.03,metal)}
   if(!i)box(0,j*(y-1),z-.35,xw,4,3,metal,.45)
   y+=Math.cos(t)*step;z-=Math.sin(t)*step
  }}
}
export function solidBack(kit){
 let {d,top,disk,ring,mesh,mat,box,metal,mirror,texture}=kit,tint='#'+metal.color.getHexString()
 disk(13.4,-top+.8,1.4,metal);ring(13.2,12.6,-top+.14,.3,mirror,.08)
 let map=texture(g=>{
  g.fillStyle=tint;g.fillRect(-1,-1,2,2)
  for(let i=0;i<900;i++){g.rotate(tau/900);g.fillStyle='rgba(255,255,255,'+Math.random()*.12+')';g.fillRect(0,.02,.003,1)}
  g.fillStyle=isLight(tint)?'#2b2f34':'#c9ccd0';g.textAlign='center';g.textBaseline='middle'
  let text=[...d.backText],step=Math.min(.16,5.4/Math.max(1,text.length));g.font='bold .13px Arial'
  text.forEach((c,i)=>{g.save();g.rotate((i-(text.length-1)/2)*step);g.fillText(c,0,-.76);g.restore()})
  g.lineWidth=.008;g.strokeStyle=g.fillStyle;for(let R of [.62,.9]){g.beginPath();g.arc(0,0,R,0,tau);g.stroke()}
  g.font='bold .34px Georgia';let w=g.measureText(d.brandText).width;if(w>1)g.font='bold '+.34/w+'px Georgia';g.fillText(d.brandText,0,0)},1024)
 mesh(new T.CircleGeometry(12.6,128),mat(0xffffff,.85,.4,{map}),0,0,-top+.05).rotation.y=pi
 for(let i=0;i<6;i++){let u=i*tau/6;box(12.9*Math.cos(u),12.9*Math.sin(u),-top,1,1.6,.5,metal,.1).rotation.z=u}
}
