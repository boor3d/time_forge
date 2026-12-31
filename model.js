import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {studioRenderer} from './render.js'
import {revolve,tube,knurl,extrude,outline,gear,loft,brush,dome} from './shapes.js'
const node=id=>document.getElementById(id),pi=Math.PI,tau=pi*2,rad=pi/180
function studio(){
const panel=node('viewport'),rig=studioRenderer(panel),{scene,camera,renderer,render,resize}=rig,controls=new OrbitControls(camera,renderer.domElement)
controls.minDistance=35;controls.maxDistance=310;controls.enablePan=true;controls.zoomSpeed=.7
controls.addEventListener('change',render)
new ResizeObserver(resize).observe(panel)
let root,prev,parts,split=0
function texture(fn,N=1536){
 let c=document.createElement('canvas');c.width=c.height=N;let g=c.getContext('2d');g.translate(N/2,N/2);g.scale(N/2,N/2);fn(g)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
// Printed artwork is redrawn only when something on it changes, which keeps the sliders responsive.
const art=new Map();let used=new Set()
const printed=(id,on,fn,N)=>{const key=id+JSON.stringify(on);used.add(key);if(!art.has(key)){const t=texture(fn,N);keep.add(t);art.set(key,t)}return art.get(key)}
// Surface textures that never change with the design. They are drawn once and survive rebuilds.
const keep=new Set(),fixed=(fn,N)=>{const t=texture(fn,N);t.wrapS=t.wrapT=T.RepeatWrapping;keep.add(t);return t}
const grain=fixed(g=>{g.fillStyle='#e9e9e9';g.fillRect(-1,-1,2,2);for(let i=0;i<2600;i++){let k=205+Math.random()*50;g.fillStyle='rgba('+k+','+k+','+k+',.55)';g.fillRect(Math.random()*2-1,-1,.0015+Math.random()*.004,2)}},1024)
const perlage=fixed(g=>{g.fillStyle='#c4c5c6';g.fillRect(-1,-1,2,2);const n=18,s=2/n
 for(let j=-1;j<=n;j++)for(let i=-1;i<=n;i++){const x=-1+(i+.5)*s,y=-1+(j+.5)*s,c=g.createConicGradient(.6,x,y)
  for(const [k,v] of [[0,'#dddedf'],[.14,'#bfc1c2'],[.36,'#c6c7c8'],[.5,'#e6e7e8'],[.66,'#bdbfc0'],[.88,'#cacbcc'],[1,'#dddedf']])c.addColorStop(k,v)
  g.fillStyle=c;g.beginPath();g.arc(x,y,s*.68,0,tau);g.fill();g.strokeStyle='#5b5e6138';g.lineWidth=.002;for(let k=1;k<6;k++){g.beginPath();g.arc(x,y,s*.68*k/5,0,tau);g.stroke()}}},1024)
const stripes=fixed(g=>{for(let i=0;i<8;i++){const x=-1+i/4,c=g.createLinearGradient(x,0,x+.25,0);c.addColorStop(0,'#8b8d8f');c.addColorStop(.5,'#eceded');c.addColorStop(.94,'#b4b6b8');c.addColorStop(1,'#77797b');g.fillStyle=c;g.fillRect(x,-1,.252,2)}},512)
const speckle=fixed(g=>{g.fillStyle='#f4f4f4';g.fillRect(-1,-1,2,2);for(let i=0;i<9000;i++){const k=215+Math.random()*40;g.fillStyle='rgb('+k+','+k+','+k+')';g.fillRect(Math.random()*2-1,Math.random()*2-1,.011,.011)}},512)
function build(d){
 let key=JSON.stringify(d);if(key===prev)return;prev=key
 if(root){scene.remove(root);root.traverse(o=>{o.geometry?.dispose();for(const m of [o.material].flat())if(m){if(m.map&&!keep.has(m.map))m.map.dispose();m.dispose()}})}
 root=new T.Group();scene.add(root)
 parts=['Case','Bracelet','Dial','Bezel','Sapphire','Exhibition'].map(name=>{let p=new T.Group();p.name=name;root.add(p);return p})
 let p=parts[0]
 const mat=(color,metalness=.95,roughness=.22,x={})=>new (x.anisotropy||x.clearcoat||x.specularIntensity!==undefined?T.MeshPhysicalMaterial:T.MeshStandardMaterial)({color,metalness,roughness,...x})
 const metal=mat(0xcacac9,1,.2),mirror=mat(0xdcdcdc,1,.07),dark=mat(0x0b0c0e,.4,.5),rubber=mat(0x15171a,0,.72)
 const lume=mat(0xf3eed6,0,.78,{map:speckle}),red=mat({Ice:0x2f9fe0,Amber:0xe8920f,Red:0xd01f14}[d.accent],0,.3,{clearcoat:1,clearcoatRoughness:.06})
 const gold=mat(0xe0ab5e,1,.24),ruby=mat(0xa3062f,0,.06,{clearcoat:1}),blued=mat(0x3558c4,1,.16)
 const brushed=mat(0xcfcfce,1,.3,{map:grain,anisotropy:.8}),turned=mat(0xcfcfce,1,.27,{anisotropy:.7})
 let serial=0
 function mesh(geo,m,x=0,y=0,z=0){
 if([m].flat().includes(brushed)&&!geo.attributes.tangent)geo=brush(geo.clone(),[0,1,0],(serial++*.377)%1)
 let o=new T.Mesh(geo,m);p.add(o);o.position.set(x,y,z);o.castShadow=o.receiveShadow=!m.transparent;return o}
 const boxes=new Map()
 function box(x,y,z,w,h,t,m,b=.09){
 b=Math.min(b,.45*Math.min(w,h,t));let key=[w,h,t,b].join(',')
 if(!boxes.has(key))boxes.set(key,Math.max(w,h,t)<.5?new T.BoxGeometry(w,h,t):new RoundedBoxGeometry(w,h,t,3,b))
 return mesh(boxes.get(key),m,x,y,z)}
 function disk(r,z,h,m,x=0,y=0){return mesh(revolve([[0,-h/2],[r,-h/2],[r,h/2],[0,h/2]],Math.min(.05,h*.3),r>5?160:48),m,x,y,z)}
 function ring(r,a,z,h,m,b=.04,x=0,y=0){return mesh(tube(r,a,h,b,r>5?192:64),m,x,y,z)}
 function lathe(points,m,b=.04,seg=192){return mesh(revolve(points,b,seg),m)}
 function circle(r,z,m){return mesh(new T.CircleGeometry(r,192),m,0,0,z)}
 function poly(points,z,h,m,b=.03){return mesh(extrude(outline(points),h,b),m,0,0,z)}
 const {D,H,W,L}=d,r=D/2,a=d.aperture/2,w=W/2,top=H/2,base=top-4,face=top-3.15
 // Case middle, with lugs that leave it on a tangent, drop toward the wrist and carry a polished chamfer.
 const rc=r-.3,flank=mat(0xd3d3d2,1,.13)
 lathe([[0,base-5.2],[rc,base-5.2],[rc,base-.3],[0,base-.3]],flank,.3);disk(r-1,base-.05,.6,dark)
 lathe([[13,-top+.1],[r-2.6,-top+.1],[r-1.5,-top+1.1],[r-.95,base-5],[13,base-5]],turned,.22).geometry=brush(p.children.at(-1).geometry,'round')
 const tipX=w+3.05,tipY=L/2,reach=Math.hypot(tipX,tipY),lean=Math.atan2(tipY,tipX)-Math.acos(rc/reach),bendX=rc*Math.cos(lean),bendY=rc*Math.sin(lean)
 function section(y,inset){
 let t=Math.max(0,(y-9)/(tipY-9)),xo=y<bendY?Math.sqrt(rc*rc-y*y):bendX+(tipX-bendX)*(y-bendY)/(tipY-bendY)+.35*Math.sin(pi*(y-bendY)/(tipY-bendY))
 let xi=w+.12+inset,zt=base-.5-1.55*t*t-inset,zb=base-5.2-.25*t*t+inset,c=.42+.5*t;xo-=inset
 return {y,ring:[[xi,zb+.25],[xi+.25,zb],[xo-.35,zb],[xo,zb+.35],[xo,zt-c],[xo-c,zt],[xi+.16,zt],[xi,zt-.16]]}}
 const stations=[];for(let i=0;i<=26;i++)stations.push(section(4+(tipY-4.45)*i/26,0));for(let i=1;i<=5;i++){let u=i*pi/10;stations.push(section(tipY-.45+.45*Math.sin(u),.45*(1-Math.cos(u))))}
 for(let i of [-1,1])for(let j of [-1,1])loft(stations,[i,j]).forEach((g,k)=>mesh(g,k===5?brushed:k===4?mirror:flank))
 for(let s of [-1,1]){
 let g=new T.Shape();g.moveTo(r-3,s*3.7);g.lineTo(r+1.5,s*3.7);g.quadraticCurveTo(r+2.35,s*3.75,r+2.25,s*4.7);g.bezierCurveTo(r+2,s*6.6,rc*Math.cos(.42)+1.1,s*(rc*Math.sin(.42)-1.6),rc*Math.cos(.5),s*rc*Math.sin(.5));g.lineTo(r-4,s*7);g.closePath()
 mesh(extrude(g,4.6,.32),[brushed,flank],0,0,base-5.1)}
 const crown=(g,m,x)=>mesh(g.rotateY(pi/2),m,x,0,base-2.9)
 crown(tube(2.5,0,1.6,.1,64),metal,r);crown(knurl(3.42,.4,32,3.35,.42,1.6),mirror,r+2.05)
 crown(revolve([[0,-.3],[2.86,-.3],[2.86,.06],[2.5,.2],[0,.3]],.1,96),flank,r+3.75)
 for(let k of [-1,1])box(r+4.06,k*.62,base-2.9,.16,.34,1.9,mirror,.06).rotation.x=k*.43
 p=parts[1]
 for(let j of [-1,1]){
 let y=r-.85,z=base-2.94
 if(d.band==='Rubber'){
 function strip(k){
 let pts=[],idx=[]
 for(let n=0;n<=56;n++){
 let l=n*36/56,t=.16+l/53,Y=y-3+53*(Math.sin(t)-Math.sin(.16)),Z=z+.5+53*(Math.cos(t)-Math.cos(.16)),b=w-.18-1.5*Math.min(l/30,1)
 let corners=k===0?[[-b,-1.55],[-b,1.5],[-b+.48,1.99],[b-.48,1.99],[b,1.5],[b,-1.55],[b-.5,-2],[-b+.5,-2]]:[[-.5,1.86],[-.5,2.08],[-.3,2.3],[.3,2.3],[.5,2.08],[.5,1.86],[.3,1.72],[-.3,1.72]]
 for(let [x,q] of corners)pts.push(k*b*.62+x,j*(Y+q*Math.sin(t)),Z+q*Math.cos(t))
 if(n)for(let a=0;a<8;a++){let h=n*8+a,f=n*8+(a+1)%8;idx.push(h-8,h,f,f,f-8,h-8)}
 }
 for(let a=1;a<7;a++)idx.push(0,a,a+1,448,449+a,448+a)
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(idx);geo.computeVertexNormals();rubber.side=T.DoubleSide;mesh(geo,rubber,0,0,0)
 }
 strip(0);strip(-1);strip(1);continue
 }
 for(let i=0;i<9;i++){
 let t=.155+i*.098,step=5.24,xw=W-.32-Math.min(3,i*.58)
 function link(x,offset,width,depth,m,b=.38){let q=box(x,j*(y+Math.cos(t)*offset),z-Math.sin(t)*offset,width,step-.08,depth,m,b);q.rotation.x=-j*t}
 {
 for(let k of [-1,1])link(k*xw*.365,0,xw*.26,3.75,brushed)
 link(0,i?1.58:1.58,xw*.46,4.03,metal)
 if(!i)box(0,j*(y-1),z-.35,xw,4,3,metal,.45)
 }
 y+=Math.cos(t)*step;z-=Math.sin(t)*step
 }}
 p=parts[2]
 // The dial is a finished metal base with a separate printed layer on top, as on a real watch.
 let frost=d.dial==='Frost',base3={Ink:mat(0x0c0d10,0,.6),Atlantic:mat(0x1c5fae,.95,.33,{map:grain,anisotropy:.85}),Forest:mat(0x147056,.95,.33,{map:grain,anisotropy:.85}),Frost:mat(0xe3e6e8,.8,.42,{map:grain,anisotropy:.6})}[d.dial]
 let plate=brush(new T.RingGeometry(.2,a,240,3),'radial'),turn=plate.attributes.uv;for(let i=0;i<turn.count;i++)turn.setX(i,i%241/240*6)
 mesh(plate,base3,0,0,face)
 let print=printed('dial',[d.dial],g=>{
 if(d.dial!=='Ink'){let grad=g.createRadialGradient(0,0,.5,0,0,1);grad.addColorStop(0,'#0000');grad.addColorStop(1,frost?'#0003':'#000b');g.fillStyle=grad;g.fillRect(-1,-1,2,2)}
 g.fillStyle=frost?'#161f2d':'#f3f4ed';g.textAlign='center'
 for(let i=0;i<60;i++){g.fillRect(-.004,-.957,.008,i%5?.037:.059);g.rotate(tau/60)}
 g.font='bold .155px Georgia';g.fillText('BP',0,-.39)
 g.font='.055px Arial';g.fillText('B A L T I M O R E',0,.532)
 g.fillStyle='#ed5037';g.font='bold .066px Arial';g.fillText('A U T O M A T I C',0,.438)
 },2560)
 mesh(new T.CircleGeometry(a,192),mat(0xffffff,0,.4,{map:print,transparent:true,depthWrite:false}),0,0,face+.012).receiveShadow=true
 lathe([[a-.5,face],[a+.12,face],[a+.12,face+1.56],[a-.12,face+1.56]],turned,.04)
 function pip(R,z,x,y,m=lume){return mesh(revolve([[0,0],[R,0],[R,.05],[R*.6,.13],[0,.15]],.03,48),m,x,y,z)}
 for(let i=0;i<12;i++){
 let u=tau*i/12,x=Math.sin(u)*(a-3),y=Math.cos(u)*(a-3)
 if(!i){for(let k of [-1,1]){poly([[k*.12,a-1.97],[k*1.84,a-1.97],[k*.12,a-5.2]],face,.42,mirror,.07);poly([[k*.29,a-2.16],[k*1.54,a-2.16],[k*.29,a-4.52]],face+.38,.09,lume,.03)}}
 else if(i%3&&d.marker==='Round'){ring(.99,.78,face+.21,.42,mirror,.07,x,y);pip(.8,face+.27,x,y)}
 else{box(x,y,face+.21,1.46,3.02,.42,mirror,.1).rotation.z=-u;box(x,y,face+.42,1.1,2.66,.12,lume,.05).rotation.z=-u}
 }
 for(let [ang,h,wide,hub] of [[55,a*.655,1.7,1.25],[-54,a*.87,1.36,1.05]]){
 let z=face+(ang>0?.62:.94),j=wide/2
 poly([[-j*.5,.4],[j*.5,.4],[j*.62,2],[j,2.9],[j,h-1.9],[.07,h-.08],[-.07,h-.08],[-j,h-1.9],[-j,2.9],[-j*.62,2]],z,.17,mirror,.06).rotation.z=ang*rad
 let q=j-.2;poly([[-q,3.15],[q,3.15],[q,h-2],[0,h-.72],[-q,h-2]],z+.13,.07,lume,.025).rotation.z=ang*rad
 ring(hub,.3,z+.085,.19,mirror,.05)}
 let u=137*rad,hand=(pts,z,h,m,b)=>poly(pts,z,h,m,b).rotation.z=u
 hand([[-.17,-4.4],[.17,-4.4],[.09,10.1],[-.09,10.1]],face+1.28,.1,red,.025);hand([[-.085,11.9],[.085,11.9],[.045,13.6],[-.045,13.6]],face+1.28,.1,red,.02)
 hand([[-.42,-4.7],[.42,-4.7],[.3,-2.2],[-.3,-2.2]],face+1.27,.13,red,.04)
 ring(.98,.68,face+1.34,.15,red,.04,-11*Math.sin(u),11*Math.cos(u));pip(.7,face+1.3,-11*Math.sin(u),11*Math.cos(u))
 disk(.78,face+1.36,.22,red);mesh(revolve([[0,0],[.42,0],[.42,.1],[0,.17]],.05,48),mirror,0,0,face+1.46)
 p=parts[3]
 lathe([[a+.03,base+.17],[r-.36,base+.17],[r-.36,base+2.72],[a+.03,base+2.72]],metal,.1)
 mesh(knurl(r,.42,96,2.5,.42,1.3),mirror,0,0,base+1.5);ring(r-.3,r-.64,base+2.62,.66,mirror,.12);ring(a+.36,a+.02,base+2.9,.8,mirror,.1)
 let insert=printed('insert',[a,r,d.bezel],g=>{let inner=(a+.3)/(r-.62),m=(1+inner)/2
 g.fillStyle={Black:'#11151a',Blue:'#183c67',Burgundy:'#72283b',Steel:'#8a9199'}[d.bezel];g.fillRect(-1,-1,2,2);g.fillStyle=d.bezel==='Steel'?'#0c0e10':'#efeadb';g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.min(.112,(1-inner)*.63)+'px Arial'
 for(let i=0;i<60;i++){
 if(i%10===0&&i)g.fillText(i,0,-m)
 else if(i)g.fillRect(i%5?-.006:-.016,-.98,i%5?.012:.032,(1-inner)*(i%5?.29:.73))
 else{g.beginPath();g.moveTo(-.083,-.98);g.lineTo(.083,-.98);g.lineTo(0,-inner-.01);g.fill()}
 g.rotate(tau/60)}},2560)
 let slope=new T.RingGeometry(a+.3,r-.62,240,1),inner=slope.attributes.position,flat=slope.attributes.uv.clone();for(let i=0;i<=240;i++)inner.setZ(i,.32)
 slope.computeVertexNormals();brush(slope,'round').setAttribute('uv',flat)
 mesh(slope,d.bezel==='Steel'?mat(0xffffff,1,.3,{map:insert,anisotropy:.7}):mat(0xffffff,0,.32,{map:insert,clearcoat:1,clearcoatRoughness:.03}),0,0,base+2.88)
 ring(.8,.6,base+3.05,.24,mirror,.05,0,(a+r)/2);pip(.62,base+3.04,0,(a+r)/2)
 p=parts[4]
 // Sapphire adds its reflection over the dial instead of tinting it. The faint blue is anti-reflective coating.
 let glass=mat(0x000000,0,.02,{transparent:true,opacity:.015,depthWrite:false,ior:1.77,specularIntensity:.32,specularColor:0xb9c8ff,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
 let edge=mat(0xe4edf2,.1,.06,{transparent:true,opacity:.4,depthWrite:false,specularIntensity:1})
 ring(a+.01,a-.42,top-.6,1.2,edge,.22);mesh(dome(a-.22,.3),glass,0,0,top-.16).renderOrder=5
 p=parts[5]
 const plateBack=mat(0xb9b8b5,1,.32,{map:perlage}),geneva=mat(0xd2d1ce,1,.27,{map:stripes})
 const back=m=>{let g=m.geometry,q=g.attributes.position,t=g.attributes.uv,s=m.material===plateBack?20:14;for(let i=0;i<q.count;i++)t.setXY(i,(q.getX(i)+q.getY(i)*.35)/s,q.getY(i)/s);return m}
 back(disk(13.6,-top+1.53,.7,plateBack))
 const screw=(x,y,z,R,m=blued,t=x+y)=>{mesh(revolve([[0,-.12],[R*.8,-.12],[R,-.04],[R,.12],[0,.12]],.03,40),m,x,y,z);box(x,y,z-.115,R*1.8,R*.26,.04,dark).rotation.z=t}
 const jewel=(x,y,z)=>{ring(.86,.5,z,.16,gold,.05,x,y);mesh(revolve([[.15,-.07],[.5,-.05],[.5,.06],[.15,.06]],.03,40),ruby,x,y,z);disk(.15,z+.01,.12,mirror,x,y)}
 for(let [x,y,R,n] of [[4,3,5,d.barrel],[-4,5,3.1,d.center],[-7,-.35,2.65,d.third],[-2,-3.7,3,d.fourth]]){
 let z=-top+.68;mesh(gear(R,n,.26,R>4?6:5),gold,x,y,z);disk(.62,z+.05,.7,mirror,x,y)}
 // Balance with its hairspring and timing screws.
 {let [x,y,z]=[5,-5,-top+.86];ring(3.2,2.72,z,.34,gold,.06,x,y);for(let i=0;i<2;i++)box(x,y,z,5.6,.36,.2,gold,.05).rotation.z=.5+i*pi/2
 for(let i=0;i<12;i++){let u=(i+.5)*pi/6;disk(.2,z,.42,gold,x+3.3*Math.cos(u),y+3.3*Math.sin(u))}
 let coil=[];for(let i=0;i<=360;i++){let u=i*.105,R=.5+i*.0042;coil.push(new T.Vector3(R*Math.cos(u),R*Math.sin(u),0))}
 mesh(new T.TubeGeometry(new T.CatmullRomCurve3(coil),900,.028,5),blued,x,y,z-.22);disk(.5,z,.7,mirror,x,y)}
 // Bridges reach from each pivot to the rim under the retaining ring.
 for(let [x,y,ex,ey] of [[4,3,1.6,11],[-4,5,-3.2,11.2],[-7,-.35,-11.6,-.9],[-2,-3.7,-3.6,-11.2],[5,-5,9.4,-7.4]]){
 let h=Math.hypot(ex-x,ey-y),s=new T.Shape(),A=1.2,B=2.1;s.absarc(0,0,A,pi*.94,tau+pi*.06,false);s.bezierCurveTo(A*.9,h*.45,B,h*.5,B,h);s.lineTo(-B,h);s.bezierCurveTo(-B,h*.5,-A*.9,h*.45,A*Math.cos(pi*.94),A*Math.sin(pi*.94))
 let m=mesh(extrude(s,.36,.09),[geneva,mirror],x,y,-top+.27);m.rotation.z=Math.atan2(-(ex-x),ey-y);back(m);jewel(x,y,-top+.25)
 let q=Math.min(1-1.6/h,8.6/Math.hypot(ex,ey));screw(x+(ex-x)*q*.86,y+(ey-y)*q*.86,-top+.26,.52)}
 const rim=ring(12.95,10.45,-top+.35,.44,turned,.1);rim.geometry=brush(rim.geometry,'round')
 ring(10.6,10.15,-top+.27,.36,mirror,.1)
 for(let i=0;i<8;i++){let u=i*pi/4+.2;screw(11.7*Math.cos(u),11.7*Math.sin(u),-top+.12,.5,metal,i*1.3)}
 let words='BP–01  ·  AUTOMATIC  ·  STAINLESS STEEL  ·  SAPPHIRE CRYSTAL  ·  ',rO=r-2.8,mid=(13.1+rO)/2/rO,engraving=printed('back',[rO],g=>{
 g.fillStyle='#1b1c1ee0';g.textAlign='center';g.textBaseline='middle';g.font='600 '+1.15/rO+'px Arial';for(let c of words){g.fillText(c,0,-mid);g.rotate(tau/words.length)}},2048)
 mesh(new T.RingGeometry(13.1,rO,192),mat(0xffffff,.3,.6,{map:engraving,transparent:true,depthWrite:false}),0,0,-top+.085).rotation.y=pi
 let window2=circle(10.6,-top+.06,glass);window2.rotation.y=pi;window2.renderOrder=5

 for(const [k,t] of art)if(!used.has(k)){t.dispose();keep.delete(t);art.delete(k)}
 used=new Set();explode(split)
}
function explode(t){split=t;parts.forEach((p,i)=>p.position.z=[0,0,8,14,20,-12][i]*t);render()}
function view(name){
 const pos={Studio:[.36,-.34,1],Front:[0,0,1],Crown:[1,-.2,.21],Back:[.06,-.25,-1],Layers:[1,-.55,.44]}[name]
 controls.target.set(0,0,0);camera.position.set(...pos).normalize().multiplyScalar(Math.max(134,116/camera.aspect));controls.update();render()}
async function export3d(){
 let obj=root.clone();obj.scale.setScalar(.001)
 let data=await new GLTFExporter().parseAsync(obj,{binary:true});return new Blob([data],{type:'model/gltf-binary'})}
return {build,view,explode,resize,export3d,shot:rig.shot,light:t=>rig.turn(t*rad),progress:rig.progress}}
window.makeStudio=studio
