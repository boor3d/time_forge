import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {studioRenderer} from './render.js'
import {revolve,tube,knurl,extrude,outline,loft,brush,punch} from './shapes.js'
import * as W from './watchparts.js'
import {movement} from './movement.js'
import {bought,boughtAngles} from './bought.js'
import {movement as chosen} from './movements.js'
import {angles} from './caliber.js'
import {strap,wristPath} from './bracelet.js'
import {engrave} from './engraving.js'
import {inspector} from './inspect.js'
import * as Plan from './plan.js'
import * as Construct from './construct.js'
import {performance} from './caliber.js'
import {sheets} from './drawings.js'
import {packageFiles} from './package.js'
import {zip} from './zip.js'
import {dialArtwork,bezelArtwork,engraver} from './artwork.js'
const node=id=>document.getElementById(id),pi=Math.PI,tau=pi*2,rad=pi/180
function studio(){
const panel=node('viewport'),rig=studioRenderer(panel),{scene,camera,renderer,render,resize}=rig,controls=new OrbitControls(camera,renderer.domElement)
controls.minDistance=35;controls.maxDistance=310;controls.enablePan=true;controls.zoomSpeed=.7
controls.addEventListener('change',render)
new ResizeObserver(resize).observe(panel)
let night=false
let root,prev,parts,split=0,short=false,forced=false,design,calibre=null,clock=0
const tools=inspector({renderer,scene,camera,controls,render,parts:()=>parts})
function texture(fn,N=1536){
 let c=document.createElement('canvas');c.width=c.height=N;let g=c.getContext('2d');g.translate(N/2,N/2);g.scale(N/2,N/2);fn(g)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
// Printed artwork is redrawn only when something on it changes, which keeps the sliders responsive.
const art=new Map();let used=new Set()
const printed=(id,on,fn,N)=>{const key=id+JSON.stringify(on);used.add(key);if(!art.has(key)){const t=texture(fn,N);keep.add(t);art.set(key,t)}return art.get(key)}
// Shapes that take a while to cut, kept the same way until something they depend on changes.
const forge=new Map(),forgedNow=new Set(),forged=(id,on,fn)=>{const key=id+JSON.stringify(on);used.add(key);if(!forge.has(key)){const g=fn();forgedNow.add(g);forge.set(key,g)}return forge.get(key)}
// Surface textures that never change with the design. They are drawn once and survive rebuilds.
const keep=new Set(),shelf=new Map(),data=t=>{t.colorSpace=T.NoColorSpace;return t}
const surface=(fn,N)=>{const t=texture(fn,N);t.wrapS=t.wrapT=T.RepeatWrapping;keep.add(t);return t}
// The same for watchparts.js, drawn on first use. These hold surface relief, not colour.
const fixed=(id,fn,N)=>{if(!shelf.has(id))shelf.set(id,data(surface(fn,N)));return shelf.get(id)}
const grain=surface(g=>{g.fillStyle='#e9e9e9';g.fillRect(-1,-1,2,2);for(let i=0;i<2600;i++){let k=205+Math.random()*50;g.fillStyle='rgba('+k+','+k+','+k+',.55)';g.fillRect(Math.random()*2-1,-1,.0015+Math.random()*.004,2)}},1024)
const speckle=surface(g=>{g.fillStyle='#f4f4f4';g.fillRect(-1,-1,2,2);for(let i=0;i<9000;i++){const k=215+Math.random()*40;g.fillStyle='rgb('+k+','+k+','+k+')';g.fillRect(Math.random()*2-1,Math.random()*2-1,.011,.011)}},512)
function build(d){
 design=d;let key=JSON.stringify([d,short||forced]);if(key===prev)return;prev=key
 if(root){scene.remove(root);root.traverse(o=>{if(!forgedNow.has(o.geometry))o.geometry?.dispose();for(const m of [o.material].flat())if(m){if(m.map&&!keep.has(m.map))m.map.dispose();m.dispose()}})}
 root=new T.Group();scene.add(root)
 parts=['Case','Bracelet','Dial','Bezel','Sapphire','Exhibition'].map(name=>{let p=new T.Group();p.name=name;root.add(p);return p})
 let p=parts[0],group='Case'
 const mat=(color,metalness=.95,roughness=.22,x={})=>new (x.anisotropy||x.clearcoat||x.specularIntensity!==undefined?T.MeshPhysicalMaterial:T.MeshStandardMaterial)({color,metalness,roughness,...x})
 // Case metal and finish choose the colour and how sharply each surface reflects.
 const [satin,shine]=W.METALS[d.caseMetal],plain=d.caseFinish==='Brushed',[rm,rp,rf,rb,rt]={Brushed:[.2,.07,.13,.3,.27],Polished:[.1,.06,.07,.09,.1],Blasted:[.5,.42,.5,.55,.5]}[d.caseFinish]
 const metal=mat(satin,1,rm),mirror=mat(shine,1,rp),flank=mat(satin,1,rf),brushed=mat(satin,1,rb,plain?{map:grain,anisotropy:.8}:{}),turned=mat(satin,1,rt,plain?{anisotropy:.7}:{})
 const steel=mat(0xcacac9,1,.2),chrome=mat(0xdcdcdc,1,.07),steelTurned=mat(0xcfcfce,1,.27,{anisotropy:.7}),trim=mat(W.METALS[d.handMetal][1],1,.07),dark=mat(0x0b0c0e,.4,.5),rubber=mat(d.strapColor,0,.72)
 const lume=mat(d.lumeColor,0,.78,{map:speckle,emissive:W.isLight(d.lumeColor)?0x35ff9c:0,emissiveIntensity:night?.95:0}),red=mat(W.accentHex(d),0,.3,{clearcoat:1,clearcoatRoughness:.06})
 // Sapphire adds its reflection over the dial instead of tinting it. The faint blue is anti-reflective coating.
 const glass=mat(0x000000,0,.02,{transparent:true,opacity:.015,depthWrite:false,ior:1.77,specularIntensity:.32,specularColor:0xb9c8ff,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor})
 const edge=mat(0xe4edf2,.1,.06,{transparent:true,opacity:.4,depthWrite:false,specularIntensity:1})
 let serial=0;const grained=new Map()
 // Parts that move together share a named group turning about the watch axis, so the watch can run.
 function turning(name,draw,x=0,y=0){let q=p;p=new T.Group();p.name=name;p.userData.turns=name;p.position.set(x,y,0);q.add(p);draw();p=q}
 function mesh(geo,m,x=0,y=0,z=0){
 if([m].flat().includes(brushed)&&!geo.attributes.tangent){
  // Repeated parts take turns between a few grain offsets, so neighbours differ and geometry is still shared.
  let set=grained.get(geo)||[],i=serial++%4;grained.set(geo,set);geo=set[i]??=brush(geo.clone(),[0,1,0],(serial*.377)%1)}
 let o=new T.Mesh(geo,m);o.name=o.userData.group=group;p.add(o);o.position.set(x,y,z);o.castShadow=o.receiveShadow=!m.transparent;return o}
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
 const {D,H,L}=d,levels=Construct.stack(d),{r,rc,a,top,face,mid,crownZ,bore}=levels,w=d.W/2,base=top-4,rise=top-1.59-face
 function pip(R,z,x,y,m=lume){return mesh(revolve([[0,0],[R,0],[R,.05],[R*.6,.13],[0,.15]],.03,48),m,x,y,z)}
 const kit={guards:Construct.guards(d,levels),d,r,rc,a,w,top,base,face,mesh,box,disk,ring,circle,poly,lathe,pip,mat,printed,grain,metal,mirror,flank,brushed,turned,trim,dark,rubber,lume,red,glass,edge,turning,fixed,mid,crownZ,bore,rise,short:short||forced}
 rig.reach(kit.short?50:Math.hypot(34,wristPath(d).depth+6))
 // Case middle, with lugs that leave it on a tangent, drop toward the wrist and carry a polished chamfer.
 const low=mid[0],edge2=Math.max(rc-.8,a+2.3);lathe([[bore,low],[rc,low],[rc,mid[1]],[bore,mid[1]]],flank,.3);ring(r-1,bore,base-.05,.6,dark)
 group='Back';mesh(knurl(edge2+.06,.3,72,1.1,.25,1.2),mirror,0,0,-top+1.62);lathe([[13,-top+.1],[edge2-1.6,-top+.1],[edge2-.35,-top+1.05],[edge2-.2,low+.2],[13,low+.2]],turned,.2).geometry=brush(p.children.at(-1).geometry,'round');group='Case'
 const tipX=w+3.05,tipY=L/2,reach=Math.hypot(tipX,tipY),lean=Math.atan2(tipY,tipX)-Math.acos(rc/reach),bendX=rc*Math.cos(lean),bendY=rc*Math.sin(lean)
 // Distance from the centre line to the side of the case at height y, lugs included. Side engraving follows it.
 const sideX=kit.sideX=y=>y<bendY?Math.sqrt(rc*rc-y*y):bendX+(tipX-bendX)*(y-bendY)/(tipY-bendY)+.35*Math.sin(pi*(y-bendY)/(tipY-bendY))
 function section(y,inset){
 let t=Math.max(0,(y-9)/(tipY-9)),xo=sideX(y)
 let xi=Math.max(w+.12,y<bore+.1?Math.sqrt((bore+.1)**2-y*y):0)+inset,zt=base-.5-d.lugDrop*t*t-inset,zb=low-d.lugDrop*.45*t*t+inset,c=.42+.5*t;xo-=inset
 return {y,ring:[[xi,zb+.25],[xi+.25,zb],[xo-.35,zb],[xo,zb+.35],[xo,zt-c],[xo-c,zt],[xi+.16,zt],[xi,zt-.16]]}}
 const stations=[];for(let i=0;i<=26;i++)stations.push(section(4+(tipY-4.45)*i/26,0));for(let i=1;i<=5;i++){let u=i*pi/10;stations.push(section(tipY-.45+.45*Math.sin(u),.45*(1-Math.cos(u))))}
 for(let i of [-1,1])for(let j of [-1,1])loft(stations,[i,j]).forEach((g,k)=>mesh(g,k===5?brushed:k===4?mirror:flank))
 group='Crown';p=new T.Group();p.rotation.z=W.CROWN[d.crownAt]*rad;parts[0].add(p);W.crown(kit)
 p=parts[1];group='Strap';strap(kit)
 p=parts[2];group='Dial'
 // The dial is a finished metal base with a separate printed layer on top, as on a real watch.
 const base3=W.dialBase(kit)
 // Sub-dials and the date sit in real recesses, so the plate is cut open for them.
 const holes=W.dialHoles(d),[around,rows]=holes.length?[360,130]:[240,3]
 let plate=new T.RingGeometry(.2,a,around,rows);if(holes.length)punch(plate,holes)
 brush(plate,'radial');let turn=plate.attributes.uv;for(let i=0;i<turn.count;i++)turn.setX(i,i%(around+1)/around*6)
 mesh(plate,base3,0,0,face);W.subdialWells(kit,base3);disk(.62,face+.3,.6,trim)
 let print=printed('dial',W.DIAL_ART.map(k=>d[k]),g=>W.dialArt(g,d),2560)
 mesh(new T.CircleGeometry(a,192),mat(0xffffff,0,.4,{map:print,transparent:true,depthWrite:false}),0,0,face+.012).receiveShadow=true
 lathe([[a-.5,face],[a+.12,face],[a+.12,face+rise],[a-.12,face+rise]],turned,.04)
 W.dateWindow(kit)
 group='Markers';W.markers(kit)
 group='Hands';W.hands(kit)
 p=parts[3];group='Bezel';W.bezel(kit)
 p=parts[4];group='Crystal';W.crystal(kit)
 p=parts[2];group='Dial'
 // From the front the closed dial covers the movement and the back. Skipping them there is faster, and keeps
 // walls seen exactly edge-on from leaving stray specks on the dial when edges are smoothed. The cap only
 // casts a shadow, so that no light falls through the empty case onto the strap.
 const works=parts[5],cap=mesh(new T.CircleGeometry(bore-.1,64),dark,0,0,face-.9);cap.rotation.y=pi;cap.userData.viewOnly=true;cap.visible=false
 scene.onBeforeRender=()=>{cap.visible=!(works.visible=!!split||!tools.whole()||camera.position.z<face)}
 scene.onAfterRender=()=>{works.visible=true;cap.visible=false}
 p=parts[5]
 if(d.back==='Solid'){group='Back';W.solidBack(kit)}
 else{
 group='Movement';p=new T.Group();p.rotation.y=pi;parts[5].add(p)
 // `inside` opens a group of its own in the one given and draws there from then on.
 const tray={...kit,forged,chrome,steel,inside:g=>{g.add(p=new T.Group());return p}}
 if(levels.movement.own){p.position.z=levels.seat-1.5;calibre=movement(tray)}else{calibre=null;bought(tray,levels.movement,p,levels.seat)}
 p=parts[5];group='Back'
 // Display back: sapphire in a polished frame, and a sloping flange that leads down to the movement.
 const low2=levels.seat-2.8
 mesh(revolve([[12.35,-top+.5],[13.1,-top+.3],[13.1,low2],[12.95,low2]],.03,192),steelTurned).geometry.computeVertexNormals()
 ring(13.15,12.3,-top+.3,.46,chrome,.12)
 }
 group='Back'
 const rO=r-2.8,engraving=printed('back',[rO,d.backText,d.caseMetal,d.back,d.engraveFont,d.engraveFill,d.engraveSize],g=>W.backArt(g,d,rO),2048)
 group='Engraving';mesh(new T.RingGeometry(13.1,rO,192),mat(0xffffff,.3,.6,{map:engraving,transparent:true,depthWrite:false}),0,0,-top+.085).rotation.y=pi;group='Back'
 if(d.back!=='Solid'){let window2=circle(12.3,-top+.16,glass);window2.rotation.y=pi;window2.renderOrder=5}
 p=parts[0];group='Engraving';engrave(kit)
 tools.refresh(root)

 for(const [k,t] of art)if(!used.has(k)){t.dispose();keep.delete(t);art.delete(k)}
 for(const [k,g] of forge)if(!used.has(k)){g.dispose();forgedNow.delete(g);forge.delete(k)}
 pose()
 used=new Set();explode(split)
}
function explode(t){split=t;parts.forEach((p,i)=>p.position.z=[0,0,8,14,20,-12][i]*t);tools.moved();render()}
function view(name){
 const pos={Studio:[.36,-.34,1],Front:[0,0,1],Crown:[1,-.2,.21],Side:[-1,-.2,.21],Back:[.06,-.25,-1],Layers:[1,-.55,.44],Bracelet:[1,-.3,.42]}[name]
 // The clasp would sit between the camera and the caseback, and in the way of the exploded layers.
 forced=name==='Back'||name==='Layers';if(name==='Bracelet')short=false
 if(design)build(design)
 const all=name==='Bracelet',far=all?wristPath(design).depth*1.42+134:134
 controls.target.set(0,0,all?-wristPath(design).depth/2+2:0);camera.position.set(...pos).normalize().multiplyScalar(Math.max(far,far*.866/camera.aspect)).add(controls.target);controls.update();render()}
// Puts every moving part where it is after the watch has run for clock seconds. The hands turn the other way
// round, because the calibre is described from the back.
function pose(){
 if(!root)return
 const make=chosen(design),at=clock?make.own?angles(design,clock,calibre||undefined):boughtAngles(make,clock):null,hands={hour:1,minute:1,second:1}
 root.traverse(o=>{
  const k=o.userData.turns;if(k)o.rotation.z=!at?0:k==='gmt'?-at.hour/2:hands[k]?-at[k]:at[k]??0
  // The hairspring is fixed at its outer end and wound from the inside.
  if(o.userData.spring){const g=o.geometry,{rest,along}=g.userData,q=g.attributes.position,b=at?at.balance:0;for(let i=0;i<along.length;i++){const w=-b*along[i],c=Math.cos(w),s=Math.sin(w),x=rest[3*i],y=rest[3*i+1];q.setXY(i,x*c-y*s,x*s+y*c)}q.needsUpdate=true}})}
function run(on){let last=0;rig.play(on&&(now=>{clock+=last?Math.min(.1,(now-last)/1000):0;last=now;pose()}))}
// Lights out: only the luminous paint and a trace of ambient light remain.
function dark(on){night=on;rig.dim(on);root?.traverse(o=>{for(const m of [o.material].flat())if(m?.emissive?.getHex())m.emissiveIntensity=on?.95:0});render()}
// Full bracelet, or only the first links so the watch head stands alone.
function band(full){short=!full;forced=false;if(design)build(design);return full}
const caster=new T.Raycaster(),aim=(x,y)=>{caster.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);return caster}
function layerOf(o){while(o&&!parts.includes(o))o=o.parent;return parts.indexOf(o)}
// Front-most mesh at each point of an n by n grid over the box. Every triangle is visited once, which
// stays quick on detailed meshes where casting a ray per point takes seconds.
function nearest(meshes,[x0,y0,x1,y1],n){
 let best=new Array(n*n).fill(null),depth=new Float64Array(n*n),m=new T.Matrix4(),p=new T.Vector4(),view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 for(let object of meshes){
 let {geometry:geo,material}=object,pos=geo.attributes.position,index=geo.index,count=pos.count,sx=new Float64Array(count),sy=new Float64Array(count),iw=new Float64Array(count)
 m.multiplyMatrices(view,object.matrixWorld)
 for(let i=0;i<count;i++){p.set(pos.getX(i),pos.getY(i),pos.getZ(i),1).applyMatrix4(m);iw[i]=p.w>camera.near?1/p.w:0
 sx[i]=((p.x/p.w+1)/2-x0)/(x1-x0)*n-.5;sy[i]=((1-p.y/p.w)/2-y0)/(y1-y0)*n-.5}
 let flip=object.matrixWorld.determinant()<0?-1:1,side=[material].flat()[0].side===T.DoubleSide?0:[material].flat()[0].side===T.BackSide?-flip:flip
 for(let t=0,total=index?index.count:count;t+2<total;t+=3){
 let a=index?index.getX(t):t,b=index?index.getX(t+1):t+1,c=index?index.getX(t+2):t+2
 if(!iw[a]||!iw[b]||!iw[c])continue
 let i0=Math.max(0,Math.ceil(Math.min(sx[a],sx[b],sx[c]))),i1=Math.min(n-1,Math.floor(Math.max(sx[a],sx[b],sx[c])));if(i0>i1)continue
 let j0=Math.max(0,Math.ceil(Math.min(sy[a],sy[b],sy[c]))),j1=Math.min(n-1,Math.floor(Math.max(sy[a],sy[b],sy[c])));if(j0>j1)continue
 // y points down here, so triangles facing the camera have a negative area.
 let area=(sx[b]-sx[a])*(sy[c]-sy[a])-(sx[c]-sx[a])*(sy[b]-sy[a]);if(!area||area*side>0)continue
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
 let u=((sx[b]-i)*(sy[c]-j)-(sx[c]-i)*(sy[b]-j))/area,v=((sx[c]-i)*(sy[a]-j)-(sx[a]-i)*(sy[c]-j))/area,w=1-u-v
 if(u<0||v<0||w<0)continue
 let d=u*iw[a]+v*iw[b]+w*iw[c],cell=j*n+i;if(d<=depth[cell])continue
 let point=new T.Vector3()
 for(let [q,k] of [[a,u],[b,v],[c,w]])point.addScaledVector(new T.Vector3().fromBufferAttribute(pos,q),k*iw[q]/d)
 point.applyMatrix4(object.matrixWorld)
 if(tools.removed(point))continue
 depth[cell]=d;best[cell]={object,point}}}}
 return best.filter(Boolean)}
function pick([x0,y0,x1,y1],n=24){
 camera.updateMatrixWorld();root.updateMatrixWorld(true)
 let solid=[],counts={},layers={},centre=new T.Vector3(),hits=0
 root.traverse(o=>{if(o.isMesh&&o.visible&&(o.userData.solid||!o.material.transparent))solid.push(o)})
 for(let {object,point} of nearest(solid,[x0,y0,x1,y1],n)){
 let g=object.userData.group,l=layerOf(object);counts[g]=(counts[g]||0)+1;layers[l]=(layers[l]||0)+1;centre.add(point);hits++}
 if(!hits)return null
 // Pin the box to the surface it was drawn on, and to that layer when the view is exploded.
 let normal=camera.getWorldDirection(new T.Vector3()),plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,centre.divideScalar(hits)),layer=+Object.keys(layers).sort((a,b)=>layers[b]-layers[a])[0]
 let corners=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(([x,y])=>aim(x,y).ray.intersectPlane(plane,new T.Vector3()).sub(parts[layer].position))
 return {counts,hits,pin:{corners,layer,normal,eye:camera.position.clone(),target:controls.target.clone()}}}
function locate({corners,layer,normal}){
 camera.updateMatrixWorld()
 return {points:corners.map(c=>{let v=c.clone().add(parts[layer].position).project(camera);return [(v.x+1)/2,(1-v.y)/2]}),facing:camera.getWorldDirection(new T.Vector3()).dot(normal)>.15}}
function revisit({eye,target}){controls.target.copy(target);camera.position.copy(eye);controls.update();render()}
async function export3d(){
 let obj=root.clone(),skip=[];obj.traverse(o=>{if(o.userData.viewOnly)skip.push(o)});for(const o of skip)o.removeFromParent()
 // Share corners and drop data the material does not use. This cuts the file to a fraction.
 const lean=new Map();obj.traverse(o=>{
  if(!o.isMesh)return
  const m=[o.material].flat(),maps=m.some(x=>x.map||x.normalMap||x.bumpMap||x.anisotropyMap),grain=m.some(x=>x.anisotropy),key=o.geometry.uuid+maps+grain
  if(!lean.has(key)){const g=o.geometry.clone();if(!maps)g.deleteAttribute('uv');if(!grain)g.deleteAttribute('tangent');g.normalizeNormals();g.userData={};const q=mergeVertices(g,1e-4);lean.set(key,q)}
  o.geometry=lean.get(key)});obj.scale.setScalar(.001)
 let data=await new GLTFExporter().parseAsync(obj,{binary:true});return new Blob([data],{type:'model/gltf-binary'})}
return {...tools,pick,locate,revisit,onrender:rig.onrender,build,view,band,run,night:dark,explode,resize,export3d,shot:()=>{tools.clear();return rig.shot()},thumb:()=>renderer.domElement.toDataURL('image/png'),light:t=>rig.turn(t*rad),progress:rig.progress}}
window.makeStudio=studio;window.Watch=W;window.WatchPlan=Plan;window.WatchBuild={...Construct,performance,sheets,packageFiles,zip,dialArtwork,bezelArtwork,engraver}
