import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import * as W from './watchparts.js'
import {inspector} from './inspect.js'
import * as Plan from './plan.js'
const node=id=>document.getElementById(id),pi=Math.PI,tau=pi*2,rad=pi/180
function studio(){
const panel=node('viewport'),renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(Math.max(1.3,devicePixelRatio),2));panel.append(renderer.domElement)
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.87
const scene=new T.Scene(),camera=new T.PerspectiveCamera(25,1,.1,800),controls=new OrbitControls(camera,renderer.domElement)
controls.minDistance=35;controls.maxDistance=310;controls.enablePan=true;controls.zoomSpeed=.7
let onrender
const render=()=>{renderer.render(scene,camera);onrender?.()}
controls.addEventListener('change',render)
const env=new Float32Array(512*256*4)
for(let j=0;j<256;j++)for(let i=0;i<512;i++){
 let u=i/512,v=j/256,b=.025+.075*v
 for(let [x,y,w,h,p] of [[.63,.64,.049,.25,2.7],[.88,.78,.021,.26,5],[.25,.61,.13,.12,2],[.43,.38,.028,.31,3],[.07,.32,.04,.15,2],[.79,.16,.12,.045,4],[.26,.95,.48,.07,3]])b+=p*Math.exp(-(((u-x)/w)**8+((v-y)/h)**8))
 env.set([b*.96,b,b*1.06,1],4*(512*j+i))
}
const map=new T.DataTexture(env,512,256,T.RGBAFormat,T.FloatType);map.mapping=T.EquirectangularReflectionMapping;map.needsUpdate=true;scene.environment=map
const light=new T.DirectionalLight(0xfff5e6,1.1);light.position.set(-25,40,40);scene.add(light)
function resize(){let w=panel.clientWidth,h=panel.clientHeight;if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);render()}
new ResizeObserver(resize).observe(panel)
let root,prev,parts,split=0
const tools=inspector({renderer,scene,camera,controls,render,parts:()=>parts})
function texture(fn,N=1536){
 let c=document.createElement('canvas');c.width=c.height=N;let g=c.getContext('2d');g.translate(N/2,N/2);g.scale(N/2,N/2);fn(g)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
function build(d){
 let key=JSON.stringify(d);if(key===prev)return;prev=key
 if(root){scene.remove(root);root.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()})}
 root=new T.Group();scene.add(root)
 parts=['Case','Bracelet','Dial','Bezel','Sapphire','Exhibition'].map(name=>{let p=new T.Group();p.name=name;root.add(p);return p})
 let p=parts[0],group='Case'
 const mat=(color,metalness=.95,roughness=.22,x={})=>new T.MeshStandardMaterial({color,metalness,roughness,...x})
 const tone=W.METALS[d.caseMetal],trimTone=W.METALS[d.handMetal][1],finish={Brushed:[.22,.115,.34],Polished:[.1,.08,.12],Blasted:[.55,.5,.6]}[d.caseFinish]
 const metal=mat(tone[0],.95,finish[0]),mirror=mat(tone[1],1,finish[1]),steel=mat(0xbac1c6),chrome=mat(0xdbe2ea,1,.115),trim=mat(trimTone,1,.115),dark=mat(0x12151b,.6),rubber=mat(0x171b20,.03,.63),lume=mat(d.lumeColor,.05,.38),red=mat(W.accentHex(d),.32),gold=mat(0xd59a45,.85),ruby=mat(0xb31043,.3)
 let grain=texture(g=>{g.fillStyle='#aaa';g.fillRect(-1,-1,2,2);for(let i=0;i<1900;i++){let k=142+Math.random()*55;g.fillStyle='rgb('+k+','+k+','+(k+4)+')';g.fillRect(Math.random()*2-1,-1,.002,2)}},1024)
 const brushed=mat(tone[2],.85,finish[2],{map:d.caseFinish==='Brushed'?grain:null}),bridge=mat(0xffffff,.85,.34,{map:grain})
 function mesh(geo,m,x,y,z){let o=new T.Mesh(geo,m);o.name=o.userData.group=group;p.add(o);o.position.set(x,y,z);return o}
 const boxes=new Map()
 function box(x,y,z,w,h,t,m,b=.09){
 let key=[w,h,t,b].join(',')
 if(!boxes.has(key))boxes.set(key,Math.max(w,h,t)<.5?new T.BoxGeometry(w,h,t):new RoundedBoxGeometry(w,h,t,2,b))
 return mesh(boxes.get(key),m,x,y,z)}
 function disk(r,z,h,m,x=0,y=0){return mesh(new T.CylinderGeometry(r,r,h,r>5?144:40).rotateX(pi/2),m,x,y,z)}
 function ring(r,a,z,h,m,b=.04,x=0,y=0){
 b=Math.min(b,h*.45,(r-a)*.45)
 let f=[[a,-h/2+b],[a+b,-h/2],[r-b,-h/2],[r,-h/2+b],[r,h/2-b],[r-b,h/2],[a+b,h/2],[a,h/2-b],[a,-h/2+b]]
 let geo=new T.LatheGeometry(f.map(([x,y])=>new T.Vector2(x,y)),160).rotateX(pi/2).toNonIndexed();geo.computeVertexNormals();return mesh(geo,m,x,y,z)}
 function circle(r,z,m){return mesh(new T.CircleGeometry(r,192),m,0,0,z)}
 function poly(points,z,h,m,b=.03){let s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return mesh(new T.ExtrudeGeometry(s,{depth:h,bevelSize:b,bevelThickness:b,bevelSegments:2}),m,0,0,z)}
 const {D,H,L}=d,r=D/2,a=d.aperture/2,w=d.W/2,top=H/2,base=top-4,face=top-3.15
 const glass=mat(0xaaccff,.75,.13,{transparent:true,opacity:.029,depthWrite:false})
 const kit={d,r,a,w,top,base,face,mesh,box,disk,ring,circle,poly,mat,texture,metal,mirror,brushed,trim,dark,rubber,lume,red,glass}
 disk(r-.48,base-2.55,5,metal);ring(r-.4,r-1,base-.32,.4,mirror,.13);disk(r-1,base-.05,.23,dark);disk(r-1.55,(-top+1.6+base-4.8)/2,H-10.4,metal)
 ring(r-1.2,13,-top+1.25,2.5,mirror,.32);group='Back';ring(r-2,13,-top+.35,.7,metal,.2);group='Case'
 for(let i of [-1,1])for(let j of [-1,1]){
 let points=[[w+.12,L/2],[w+3.48,L/2],[r-2.25,8],[w+.12,10]].map(([x,y])=>[x*i,y*j])
 let lug=poly(points,base-5.5,4.8,brushed,.23)
 let pos=lug.geometry.attributes.position,uv=lug.geometry.attributes.uv
 for(let n=0;n<pos.count;n++){let t=Math.max(0,(Math.abs(pos.getY(n))-13)/10);pos.setZ(n,pos.getZ(n)-d.lugDrop*t*t);uv.setXY(n,Math.abs(pos.getX(n))/10-.92,pos.getY(n)/25)}
 lug.geometry.computeVertexNormals()
 }
 group='Crown';p=new T.Group();p.rotation.z=W.CROWN[d.crownAt]*rad;parts[0].add(p);W.crown(kit)
 p=parts[1];group='Strap';W.strap(kit)
 p=parts[2];group='Dial'
 let color=W.dialHex(d)
 let dial=texture(g=>{
 g.fillStyle=color;g.fillRect(-1,-1,2,2)
 if(d.dialFinish!=='Matte')for(let i=0;i<4900;i++){g.rotate(tau/4900);g.fillStyle='rgba(255,255,255,'+Math.random()*(d.dial==='Ink'?.004:.076)+')';g.fillRect(0,.04,.001,1)}
 let smoked=d.dialFinish==='Smoked',grad=g.createRadialGradient(0,0,smoked?.2:.42,0,0,1);grad.addColorStop(0,'#0000');grad.addColorStop(.87,smoked?'#000b':'#0002');grad.addColorStop(1,'#000e');g.fillStyle=grad;g.fillRect(-1,-1,2,2)
 W.dialArt(g,d)
 })
 circle(a,face,mat(0xffffff,.36,d.dialFinish==='Matte'?.8:.46,{map:dial}));ring(a+.12,a-.42,face+.78,1.56,metal,.09)
 W.dateWindow(kit)
 group='Markers';W.markers(kit)
 group='Hands';W.hands(kit)
 p=parts[3];group='Bezel';W.bezel(kit)
 p=parts[4];group='Crystal';W.crystal(kit)
 p=parts[5];group='Back'
 if(d.back==='Solid')W.solidBack(kit)
 else{
 group='Movement'
 disk(13.6,-top+1.53,.7,dark)
 for(let [x,y,R,n] of [[4,3,5,d.barrel],[-4,5,3.1,d.center],[-7,-.35,2.65,d.third],[-2,-3.7,3,d.fourth],[5,-5,3.2,48]]){
 let z=-top+.77;ring(R,R-.51,z,.31,gold,.04,x,y)
 for(let i=0;i<n;i++){let u=tau*i/n;box(x+R*Math.cos(u),y+R*Math.sin(u),z,.34,.12,.24,gold,.025).rotation.z=u}
 for(let i=0;i<3;i++)box(x,y,z,R*2,.33,.22,gold).rotation.z=i*pi/3
 disk(.81,z-.16,.3,steel,x,y);disk(.47,z-.36,.1,ruby,x,y)}
 ring(12.95,10.45,-top+.35,.44,steel,.1)
 ring(10.6,10.15,-top+.27,.36,chrome,.06)
 for(let [x,y,u,h] of [[4,3,.55,9],[-4,5,-.55,8],[-2,-3.7,.7,10],[-7,-.35,1.42,6]]){
 box(x-h*.41*Math.sin(u),y+h*.41*Math.cos(u),-top+.49,2.2,h,.4,bridge,.18).rotation.z=u
 ring(.83,.47,-top+.23,.14,gold,.02,x,y);disk(.42,-top+.21,.14,ruby,x,y);disk(.14,-top+.12,.12,chrome,x,y)
 }
 
 group='Back'
 for(let i=0;i<8;i++){let u=i*pi/4;disk(.45,-top+.1,.15,dark,11.7*Math.cos(u),11.7*Math.sin(u));box(11.7*Math.cos(u),11.7*Math.sin(u),-top+.01,.72,.12,.07,steel).rotation.z=u}
 circle(13,-top,glass).rotation.y=pi
 }
 tools.refresh(root)
 explode(split)
}
function explode(t){split=t;parts.forEach((p,i)=>p.position.z=[0,0,8,14,20,-12][i]*t);tools.moved();render()}
function view(name){
 const pos={Studio:[.36,-.34,1],Front:[0,0,1],Crown:[1,-.2,.21],Back:[.06,-.25,-1],Layers:[1,-.55,.44]}[name]
 controls.target.set(0,0,0);camera.position.set(...pos).normalize().multiplyScalar(Math.max(134,116/camera.aspect));controls.update();render()}
// Area selection. Boxes use viewport fractions, x right and y down.
const caster=new T.Raycaster(),aim=(x,y)=>{caster.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);return caster}
function layerOf(o){while(o&&!parts.includes(o))o=o.parent;return parts.indexOf(o)}
function pick([x0,y0,x1,y1],n=24){
 camera.updateMatrixWorld();root.updateMatrixWorld(true)
 let solid=[],counts={},layers={},centre=new T.Vector3(),hits=0
 root.traverse(o=>{if(o.isMesh&&o.visible&&!o.material.transparent)solid.push(o)})
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
 let hit=aim(x0+(x1-x0)*(i+.5)/n,y0+(y1-y0)*(j+.5)/n).intersectObjects(solid,false).find(h=>!tools.removed(h.point));if(!hit)continue
 let g=hit.object.userData.group,l=layerOf(hit.object);counts[g]=(counts[g]||0)+1;layers[l]=(layers[l]||0)+1;centre.add(hit.point);hits++}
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
 let obj=root.clone();obj.scale.setScalar(.001)
 let data=await new GLTFExporter().parseAsync(obj,{binary:true});return new Blob([data],{type:'model/gltf-binary'})}
return {...tools,pick,locate,revisit,onrender:f=>onrender=f,build,view,explode,resize,export3d,shot:()=>{tools.clear();render();return renderer.domElement.toDataURL('image/png')},light:t=>{scene.environmentRotation.y=t*rad;render()}}}
window.makeStudio=studio;window.Watch=W;window.WatchPlan=Plan
