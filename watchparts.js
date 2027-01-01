// Selectable watch geometry. Each builder receives the kit made in model.js build():
// d (design), a (dial radius), face (dial height), mesh/box/disk/ring/poly helpers and named materials.
import * as T from 'three'
import {FontLoader} from 'three/addons/loaders/FontLoader.js'
import {revolve,tube,knurl,extrude,brush,dome,ridge} from './shapes.js'
import {engraveCrown,engraveFont,engraveInk} from './engraving.js'
import {movement} from './movements.js'
import typeface from 'three/examples/fonts/helvetiker_bold.typeface.json'
const pi=Math.PI,tau=pi*2,rad=pi/180
const font=new FontLoader().parse(typeface)

// [satin, polished]
export const METALS={
 Steel:[0xcfcfce,0xdcdcdc],Titanium:[0x94918d,0xaeaba7],Black:[0x1f2125,0x2c2f34],
 Gold:[0xd9a94f,0xf0c56e],'Rose gold':[0xd0937a,0xe9b093],Bronze:[0x9a6c3d,0xb88450]}
export const DIALS={Ink:'#10151c',Atlantic:'#16467b',Forest:'#12513f',Frost:'#c4cbd3'}
export const BEZELS={Black:'#11151a',Blue:'#183c67',Burgundy:'#72283b',Steel:'#8a9199'}
export const ACCENTS={Ice:'#2f9fe0',Amber:'#e8920f',Red:'#d01f14'}
export const ROMAN=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
export const CROWN={"3 o'clock":0,"4 o'clock":-30,"9 o'clock":180}
export const TACHY=[500,400,300,240,200,170,150,130,120,110,100,90,80,70,60]
export const spaced=t=>[...t].join(' ')
export const isLight=hex=>{let n=parseInt(hex.slice(1),16);return (n>>16)*.299+(n>>8&255)*.587+(n&255)*.114>140}
export const dialHex=d=>d.dial==='Custom'?d.dialColor:DIALS[d.dial]
export const bezelHex=d=>d.bezel==='Custom'?d.bezelColor:BEZELS[d.bezel]
export const accentHex=d=>d.accent==='Custom'?d.accentColor:ACCENTS[d.accent]
export const printHex=d=>({White:'#f3f4ed',Black:'#161f2d',Gold:'#d9b26a'})[d.printTone]||(isLight(dialHex(d))?'#161f2d':'#f3f4ed')
// The date disc belongs to the movement, so its printed ring stays put however large the dial is.
// Date window centre and sub-dial centres, in mm from the dial centre (y up)
export function datePos(d){let k=movement(d).date;return {"3 o'clock":[k,0],'4:30':[k*Math.SQRT1_2,-k*Math.SQRT1_2],"6 o'clock":[0,-k]}[d.date]}
export function subdialsAt(d){let a=d.aperture/2,R=a*.2;return d.subdials==='None'?[]:d.subdials==='Small seconds'?[[0,-(movement(d).sub?.[0]??a*.47),a*.23]]:[[a*.47,0,R],[0,-a*.47,R],[-a*.47,0,R]]}
export const dialHoles=d=>{let at=datePos(d);return [...subdialsAt(d).map(([x,y,r])=>({x,y,r:r-.06})),...(at?[{x:at[0],y:at[1],w:movement(d).window[0],h:movement(d).window[1]}]:[])]}
export const skipMarker=(d,i)=>d.date==="3 o'clock"&&i===3||d.date==="6 o'clock"&&i===6

function numeral(kit,text,size,x,y,z,turn=0){
 let {mesh,trim,lume}=kit,shapes=font.generateShapes(text,size)
 for(let [m,h,lift,b] of [[trim,.3,0,.03],[lume,.03,.34,0]]){
  let g=new T.ExtrudeGeometry(shapes,{depth:h,curveSegments:8,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:1})
  g.computeBoundingBox();let c=g.boundingBox.getCenter(new T.Vector3());g.translate(-c.x,-c.y,0)
  mesh(g,m,x,y,z+lift).rotation.z=turn}
}
// Outline and advance width of one numeral character, for solid numerals.
export const glyph=(c,size)=>({shapes:font.generateShapes(c,size),width:typeface.glyphs[c].ha*size/typeface.resolution})
export function markers(kit){
 let {d,a,face,poly,box,ring,pip,trim,lume}=kit,s=d.markerSize,style=d.marker,script=style==='Arabic'||style==='Roman'
 for(let i=0;i<12;i++){
  if(skipMarker(d,i))continue
  let u=tau*i/12,x=Math.sin(u)*(a-3),y=Math.cos(u)*(a-3)
  if(style==='Roman')numeral(kit,ROMAN[i],2.1*s,x,y,face+.05,-u)
  else if(style==='Arabic'||style==='3-6-9'&&i&&i%3===0)numeral(kit,String(i||12),2.5*s,Math.sin(u)*(a-3.3),Math.cos(u)*(a-3.3),face+.05)
  else if(!i){let q=(v,c)=>c+(v-c)*s,c=a-3.4
   for(let k of [-1,1]){poly([[k*.12,q(a-1.97,c)],[k*1.84*s,q(a-1.97,c)],[k*.12,q(a-5.2,c)]],face,.42,trim,.07);poly([[k*.29,q(a-2.16,c)],[k*1.54*s,q(a-2.16,c)],[k*.29,q(a-4.52,c)]],face+.38,.09,lume,.03)}}
  else if(style==='Round'&&i%3){ring(.99*s,.78*s,face+.21,.42,trim,.07,x,y);pip(.8*s,face+.27,x,y)}
  else{box(x,y,face+.21,1.46*s,3.02*s,.42,trim,.1).rotation.z=-u;box(x,y,face+.42,1.1*s,2.66*s,.12,lume,.05).rotation.z=-u}
 }
}
export function handOutline(style,h,wide,f,b){
 let j=wide*f/2,tip=h-b*.4
 if(style==='Baton')return [[-j,b],[j,b],[j,h-(b>0?.7:0)],[-j,h-(b>0?.7:0)]]
 if(style==='Dauphine'){let s=h*.2;return b>0?[[0,s*.6],[j*1.3,s+.6],[0,h-2.2],[-j*1.3,s+.6]]:[[0,b*1.6],[j*1.7,s],[0,h],[-j*1.7,s]]}
 if(style==='Leaf'){
  let right=[],n=14,lo=b,hi=b>0?h-2.4:h
  for(let i=0;i<=n;i++){let t=i/n;right.push([j*(.16+1.25*Math.sin(pi*Math.pow(t,1.15))**1.4),lo+(hi-lo)*t])}
  return [...right,...right.slice().reverse().map(([x,y])=>[-x,y])]}
 return [[-j,b],[j,b],[j,h-1.98],[0,tip],[-j,h-1.98]]
}
// The seconds hand reaches the minute track whatever the dial size.
export const secondReach=a=>.94*a/13.6
export function hands(kit){
 let {d,a,face,poly,box,disk,ring,pip,mesh,trim,lume,red}=kit
 let turns=[-(d.hour%12+d.minute/60)*30*rad,-d.minute*6*rad]
 for(let n of [0,1])kit.turning(n?'minute':'hour',()=>{
  let h=a*(n?d.minLen:d.hourLen)/100,wide=(n?1.36:1.7)*d.handW,hub=n?1.05:1.25,z=face+(n?1.12:.82),turn=turns[n],part=(pts,m=trim,up=0,t=.17,b=.05)=>poly(pts,z+up,t,m,b).rotation.z=turn
  ring(hub,.3,z+.085,.19,trim,.05)
  if(d.hands==='Mercedes'&&!n){
   let R=1.72*d.handW,c=h*.62,x=-Math.sin(turn)*c,y=Math.cos(turn)*c,stem=.42*d.handW
   part([[-stem,.4],[stem,.4],[stem,c-R+.2],[-stem,c-R+.2]]);part([[-stem*1.3,c+R-.2],[stem*1.3,c+R-.2],[.05,h],[-.05,h]])
   ring(R,R-.34,z+.085,.19,trim,.05,x,y);disk(R-.3,z+.07,.1,lume,x,y)
   for(let k=0;k<3;k++){let q=turn+k*tau/3;box(x-Math.sin(q)*R*.45,y+Math.cos(q)*R*.45,z+.09,.24,R*.9,.17,trim).rotation.z=q}
   return}
  if(d.hands==='Dauphine'||d.hands==='Leaf'){
   // Dress hands are solid metal with a centre ridge, one flank catching the light at a time.
   let j=wide/2,leaf=d.hands==='Leaf',half=leaf?handOutline('Leaf',h,wide,1,-1).slice(0,15):[[.7,0],[j*1.7,h*.2],[.02,h]]
   mesh(ridge(half,.05,.22,leaf),trim,0,0,z).rotation.z=turn;return}
  if(d.hands==='Sword'||d.hands==='Mercedes'){
   let j=wide/2,q=Math.max(.12,j-.2)
   part([[-j*.5,.4],[j*.5,.4],[j*.62,2],[j,2.9],[j,h-1.9],[.07,h-.08],[-.07,h-.08],[-j,h-1.9],[-j,2.9],[-j*.62,2]],trim,0,.17,.06)
   part([[-q,3.15],[q,3.15],[q,h-2],[0,h-.72],[-q,h-2]],lume,.13,.07,.025);return}
  part(handOutline(d.hands,h,wide,1,-1));part(handOutline(d.hands,h,wide,.67,1.65),lume,.13,.07,.02)
 })
 if(d.gmtHand==='On')kit.turning('gmt',()=>{
  let h=a*.8,turn=-(d.gmtHour+d.minute/60)*15*rad,z=face+.69
  poly([[-.17,-1],[.17,-1],[.17,h-2.6],[-.17,h-2.6]],z,.08,red,.02).rotation.z=turn
  poly([[-1.15,h-2.6],[1.15,h-2.6],[0,h]],z,.08,red,.02).rotation.z=turn})
 // A chronograph at rest has its central hand and both counters at zero. The left register runs.
 let u=(d.subdials==='Chronograph'?0:-d.second)*6*rad
 if(d.secondHand!=='None'&&d.subdials!=='Small seconds')kit.turning('second',()=>{
  // Small dials get a shorter hand so the tip clears the dial ring.
  let k=secondReach(a),hand=(pts,z,h,m,b)=>poly(pts.map(([x,y])=>[x,y*k]),z,h,m,b).rotation.z=u,ball=d.secondHand==='Lollipop'
  hand([[-.17,-4.4],[.17,-4.4],[ball?.09:.045,ball?10.1:13.6],[ball?-.09:-.045,ball?10.1:13.6]],face+1.44,.1,red,.025)
  // The counterweight balances the hand, so the luminous disc needs a much heavier one.
  if(ball)hand([[-.5,-6.4],[.5,-6.4],[.8,-5.8],[.55,-2.3],[.2,-1.4],[-.2,-1.4],[-.55,-2.3],[-.8,-5.8]],face+1.41,.18,red,.05);else hand([[-.42,-4.7],[.42,-4.7],[.3,-2.2],[-.3,-2.2]],face+1.43,.13,red,.04)
  if(ball){hand([[-.085,11.9],[.085,11.9],[.045,13.6],[-.045,13.6]],face+1.44,.1,red,.02)
   let x=-11*k*Math.sin(u),y=11*k*Math.cos(u);ring(.98,.68,face+1.5,.15,red,.04,x,y);pip(.7,face+1.46,x,y)}
  disk(.78,face+1.52,.22,red)})
 else disk(.78,face+1.38,.4,trim)
 for(let [i,[x,y,R]] of subdialsAt(d).entries()){
  let q=d.subdials==='Small seconds'?u:[0,0,-d.second*6*rad][i],m=d.subdials==='Small seconds'?red:trim
  let draw=()=>{box(-Math.sin(q)*R*.3,Math.cos(q)*R*.3,face+.2,.2,R*1.1,.08,m).rotation.z=q;disk(.32,face+.22,.16,m)}
  if(d.subdials==='Small seconds'||i===2)kit.turning('second',draw,x,y);else kit.turning('rest',draw,x,y)}
 mesh(revolve([[0,0],[.42,0],[.42,.1],[0,.17]],.05,48),trim,0,0,face+1.62)
}
// Snailed floor a little below the dial, with a polished chamfer round the edge.
export function subdialWells(kit,base){
 let {d,face,mesh,trim}=kit
 for(let [x,y,R] of subdialsAt(d)){
  mesh(brush(new T.RingGeometry(.05,R,96,1),'round'),base,x,y,face-.16)
  mesh(revolve([[R-.1,-.17],[R+.05,-.17],[R+.05,.03],[R-.02,.03]],.02,96),trim,x,y,face)}
}
const dateMap=({d,printed})=>printed('date',[d.dateDay],g=>{g.fillStyle='#f6f4ec';g.fillRect(-1,-1,2,2);g.fillStyle='#14171b';g.textAlign='center';g.textBaseline='middle';g.font='bold 1.9px Arial';g.scale(.8,1);g.fillText(d.dateDay,0,.08)},256)
export function dateWindow(kit){
 let at=datePos(kit.d);if(!at)return
 let {d,face,box,mesh,mat,trim}=kit,[x,y]=at
 let map=dateMap(kit)
 mesh(new T.PlaneGeometry(...movement(kit.d).window),mat(0xffffff,0,.6,{map}),x,y,face-.3)
 for(let s of [-1,1]){box(x,y+s*1.09,face-.17,2.98,.2,.62,trim,.07);box(x+s*1.4,y,face-.17,.2,2.38,.62,trim,.07)}
}
// Dial base under the print. Sunburst is brushed metal, matte is paint. Ink stays painted unless smoked.
export function dialBase({d,mat,grain}){
 const hex=dialHex(d),light=isLight(hex),color={Ink:d.dialFinish==='Smoked'?0x4a5059:0x0c0d10,Atlantic:0x1c5fae,Forest:0x147056,Frost:0xe3e6e8}[d.dial]??hex
 if(d.dialFinish==='Matte')return mat(hex,0,.9)
 if(d.dial==='Ink'&&d.dialFinish!=='Smoked')return mat(color,0,.6)
 return light?mat(color,.8,.42,{map:grain,anisotropy:.6}):mat(color,.95,.33,{map:grain,anisotropy:.85})
}
// Every setting the printed layer depends on. The renderer redraws it only when one of these changes.
export const DIAL_ART=['dial','dialColor','dialFinish','aperture','track','brandText','line1','line1Color','line2','printTone','subdials']
// Printed artwork. Canvas spans the dial, -1..1 with y down.
export function dialArt(g,d){
 let ink=printHex(d),a=d.aperture/2,low=d.subdials!=='None'
 const smoked=d.dialFinish==='Smoked'
 if(smoked||d.dialFinish==='Sunburst'&&d.dial!=='Ink'){let grad=g.createRadialGradient(0,0,smoked?.2:.5,0,0,1);grad.addColorStop(0,'#0000');if(smoked)grad.addColorStop(.85,'#000c');grad.addColorStop(1,smoked?'#000e':isLight(dialHex(d))?'#0003':'#000b');g.fillStyle=grad;g.fillRect(-1,-1,2,2)}
 g.strokeStyle=g.fillStyle=ink;g.textAlign='center'
 if(d.track!=='None')for(let i=0;i<60;i++){g.fillRect(-.004,-.957,.008,i%5?.037:.059);g.rotate(tau/60)}
 if(d.track==='Railroad'){g.lineWidth=.004;for(let r of [.957,.92]){g.beginPath();g.arc(0,0,r,0,tau);g.stroke()}}
 for(let [x,y,R] of subdialsAt(d)){
  g.save();g.translate(x/a,-y/a);R/=a
  g.fillStyle=isLight(dialHex(d))?'#0002':'#0006';g.beginPath();g.arc(0,0,R,0,tau);g.fill()
  g.lineWidth=.006;g.beginPath();g.arc(0,0,R,0,tau);g.stroke();g.fillStyle=ink
  for(let i=0;i<60;i++){g.fillRect(-.002,-R+.008,.004,i%5?.014:.032);g.rotate(tau/60)}
  // Right: 30 minutes. Bottom: 12 hours. Left, or alone: running seconds.
  if(d.subdials==='Chronograph'){let marks=x>0?[30,10,20]:y<0?[12,3,6,9]:[60,15,30,45];g.font='bold .046px Arial';g.textBaseline='middle';marks.forEach((v,i)=>{let q=i*tau/marks.length;g.fillText(v,Math.sin(q)*R*.66,-Math.cos(q)*R*.66)});g.textBaseline='alphabetic'}
  g.restore()}
 let put=(text,font,size,y,room)=>{if(!text)return;g.font=font(size);let w=g.measureText(text).width;if(w>room)g.font=font(size*room/w);g.fillText(text,0,y)}
 put(d.brandText,s=>'bold '+s+'px Georgia',.155,low?-.43:-.39,.86)
 put(spaced(d.line2),s=>s+'px Arial',low?.045:.055,low?-.255:.532,low?.5:.9)
 g.fillStyle=d.line1Color;put(spaced(d.line1),s=>'bold '+s+'px Arial',low?.052:.066,low?-.335:.438,low?.6:.9)
}
// Bezel insert artwork. Canvas spans the insert, inner = inner / outer radius.
export function bezelArt(g,d,inner){
 let m=(1+inner)/2,band=1-inner,size=Math.min(.112,band*.63),color=bezelHex(d),ink=isLight(color)||d.bezel==='Steel'?'#0c0e10':'#efeadb'
 g.fillStyle=color;g.fillRect(-1,-1,2,2)
 if(d.bezelType==='GMT'){g.fillStyle=d.bezelColor2;g.fillRect(-1,0,2,1);if(isLight(color)!==isLight(d.bezelColor2))ink='#efeadb'}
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
 let {d,r,a,base,box,ring,lathe,pip,mesh,mat,metal,mirror,printed}=kit,type=d.bezelType
 if(type==='Smooth')return lathe([[a+.03,base+.17],[r-.3,base+.17],[r-.3,base+1.7],[(r+a)/2+.6,base+2.95],[a+.03,base+3.3]],mirror,.7)
 lathe([[a+.03,base+.17],[r-.36,base+.17],[r-.36,base+2.72],[a+.03,base+2.72]],metal,.1);ring(a+.36,a+.02,base+2.9,.8,mirror,.1)
 if(type==='Fluted'){
  ring(r-.02,r-.6,base+1.5,2.5,mirror,.3)
  for(let i=0,n=90,m=(r+a)/2-.05;i<n;i++){let u=i*tau/n,o=box(m*Math.sin(u),m*Math.cos(u),base+2.82,.78,r-a-.95,.78,mirror,.05);o.rotation.order='ZYX';o.rotation.set(0,pi/4,-u)}
  return}
 if(type==='Tachymeter')ring(r-.05,r-.6,base+1.5,2.5,mirror,.4);else mesh(knurl(r,.4,120,2.5,.42,1.3),mirror,0,0,base+1.5)
 ring(r-.3,r-.64,base+2.62,.66,mirror,.12)
 let insert=printed('insert',[a,r,type,d.bezel,d.bezelColor,d.bezelColor2],g=>bezelArt(g,d,(a+.3)/(r-.62)),2560)
 let slope=new T.RingGeometry(a+.3,r-.62,240,1),inner=slope.attributes.position,flat=slope.attributes.uv.clone();for(let i=0;i<=240;i++)inner.setZ(i,.32)
 slope.computeVertexNormals();brush(slope,'round').setAttribute('uv',flat)
 mesh(slope,d.bezel==='Steel'&&type!=='GMT'?mat(0xffffff,1,.3,{map:insert,anisotropy:.7}):mat(0xffffff,0,.32,{map:insert,clearcoat:1,clearcoatRoughness:.03}),0,0,base+2.88)
 if(type==='Dive'){ring(.8,.6,base+3.05,.24,mirror,.05,0,(a+r)/2);pip(.62,base+3.04,0,(a+r)/2)}
}
// What the date magnifier shows: each pixel looks through the lens to the date disc, enlarged about the
// line of sight through the lens centre, and stays clear where that misses the window.
function lens(kit,x,y,z){
 let {d,face,mesh,mat}=kit,map=dateMap(kit),m=mat(0xffffff,0,.6,{map})
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 lensAt,lensEye;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlensAt=position;lensEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;')
  s.fragmentShader='varying vec3 lensAt,lensEye;\n'+s.fragmentShader.replace('#include <map_fragment>',`vec3 look=lensAt-lensEye;vec2 q=lensAt.xy/1.5+look.xy/look.z*${((face-.3-z)*.6).toFixed(3)};if(look.z>=0.||abs(q.x)>1.3||abs(q.y)>1.)discard;diffuseColor*=texture2D(map,q/vec2(2.6,2.)+.5);`)}
 let o=mesh(new T.PlaneGeometry(3.3,2.6),m,x,y,z);o.castShadow=false;o.receiveShadow=false;o.userData.viewOnly=true}
export function crystal(kit){
 let {d,a,top,ring,mesh,box,glass,edge}=kit,c=a-.22,sag=d.crystal==='Domed'?1.15:.3,lift=d.crystal==='Box'?1.1:0
 let rim=ring(a+.01,a-.42,top+(lift-d.crystalT)/2,d.crystalT+lift,edge,.22);rim.userData.solid=true
 mesh(dome(c,sag),glass,0,0,top-.16+lift).renderOrder=5
 let at=d.magnifier==='On'&&datePos(d)
 if(at){let [x,y]=at;box(x,y,top-.16+lift+sag*(1-(x*x+y*y)/(c*c))+.12,3.6,2.9,.5,glass,.24).renderOrder=6;lens(kit,x,y,top-.2+lift+sag*(1-(x*x+y*y)/(c*c)))}
}
export function crown(kit){
 let {d,r,rc,base,box,mesh,metal,mirror,flank,brushed}=kit,k=d.crownD/6.6,e=d.crownD/2-3.3,h=d.crownL,z=kit.crownZ,on=(g,m,x)=>mesh(g.rotateY(pi/2),m,x,0,z)
 if(d.guards==='On')for(let s of [-1,1]){
  let g=new T.Shape(),y0=3.7+e,clear=y=>Math.sqrt(Math.max(0,(kit.bore+.3)**2-y*y));g.moveTo(clear(y0),s*y0);g.lineTo(r+1.5,s*y0);g.quadraticCurveTo(r+2.35,s*(y0+.05),r+2.25,s*(y0+1));g.bezierCurveTo(r+2,s*(6.6+e),rc*Math.cos(.42)+1.1,s*(rc*Math.sin(.42)-1.6+e),rc*Math.cos(.5),s*rc*Math.sin(.5));for(let k=0;k<=8;k++){const y=7+e-(3.3)*k/8;g.lineTo(clear(y),s*y)}g.closePath()
  mesh(extrude(g,kit.mid[1]-kit.mid[0]-.5,.32),[brushed,flank],0,0,kit.mid[0]+.3)}
 let body=h-.65
 on(tube(2.5*k,0,3.2,.1,64),metal,r-.8);on(knurl(3.3*k,.38,Math.round(32*k),body,.42,1.6),mirror,r+.375+body/2)
 on(revolve([[0,-.3],[2.86*k,-.3],[2.86*k,.06],[2.5*k,.2],[0,.3]],.1,96),flank,r+h-.25)
 if(d.crownText)engraveCrown(kit,r+h+.07,z,k)
 else for(let s of [-1,1])box(r+h+.06,s*.62*k,z,.16,.34,1.9*k,mirror,.06).rotation.x=s*.43
 if(d.pushers==='On')for(let s of [-1,1]){
  let u=s*pusherAngle(d)*rad,at=(q,x,len,m,b)=>mesh(tube(q,0,len,b,64).rotateY(pi/2),m,Math.cos(u)*x,Math.sin(u)*x,z).rotation.z=u
  at(1.75,r+.3,1.6,metal,.15);at(1.15,r+1.4,2.4,mirror,.05);at(1.75,r+2.8,1.5,mirror,.3)}
}
export const pusherAngle=d=>Math.asin((d.crownD/2+6.15)/(d.D/2))/rad
export function solidBack(kit){
 let {d,top,lathe,ring,mesh,mat,box,turned,mirror,printed}=kit,ink=isLight('#'+METALS[d.caseMetal][0].toString(16).padStart(6,'0'))?'#1b1c1ee0':'#d5d7dae0'
 let plate=lathe([[0,-top+.12],[13.4,-top+.12],[13.4,-top+1.5],[0,-top+1.5]],turned,.1);plate.geometry=brush(plate.geometry,'round');ring(13.2,12.7,-top+.14,.3,mirror,.08)
 let map=printed('solid',[d.brandText,ink],g=>{
  g.fillStyle=g.strokeStyle=ink;g.textAlign='center';g.textBaseline='middle';g.lineWidth=.008;for(let R of [.62,.9]){g.beginPath();g.arc(0,0,R,0,tau);g.stroke()}
  g.font='bold .34px Georgia';let w=g.measureText(d.brandText).width;if(w>1)g.font='bold '+.34/w+'px Georgia';g.fillText(d.brandText,0,0)},1024)
 mesh(new T.CircleGeometry(12.6,128),mat(0xffffff,.3,.6,{map,transparent:true,depthWrite:false}),0,0,-top+.1).rotation.y=pi
 for(let i=0;i<6;i++){let u=i*tau/6;box(12.9*Math.cos(u),12.9*Math.sin(u),-top+.05,1,1.6,.5,mirror,.1).rotation.z=u}
}
// The letters around the caseback ring and their height in mm.
export function backWords(d){
 let metal={Steel:'STAINLESS STEEL',Black:'BLACK STEEL'}[d.caseMetal]||d.caseMetal.toUpperCase(),words=[d.backText,metal,...(d.back==='Solid'?[]:['SAPPHIRE CRYSTAL'])].filter(Boolean).join('  ·  ')+'  ·  ',chars=[...words.repeat(Math.ceil(36/words.length))]
 return {chars,size:Math.min(1.15*d.engraveSize,tau*13.6/chars.length*1.25)}}
// Engraving around the caseback ring. Canvas spans the ring, outer is its radius in mm.
export function backArt(g,d,outer){
 let {chars,size}=backWords(d)
 g.fillStyle=engraveInk(d);g.textAlign='center';g.textBaseline='middle';g.font=engraveFont(d,size/outer)
 for(let c of chars){g.fillText(c,0,-(13.1+outer)/2/outer);g.rotate(tau/chars.length)}
}
