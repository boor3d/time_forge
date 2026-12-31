import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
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
 const metal=mat(0xbac1c6),mirror=mat(0xdbe2ea,1,.115),dark=mat(0x12151b,.6),rubber=mat(0x171b20,.03,.63),lume=mat(0xfff5cb,.05,.38),red=mat({Ice:0x46bafa,Amber:0xf1a51d,Red:0xe7291e}[d.accent],.32),gold=mat(0xd59a45,.85),ruby=mat(0xb31043,.3)
 let grain=texture(g=>{g.fillStyle='#aaa';g.fillRect(-1,-1,2,2);for(let i=0;i<1900;i++){let k=142+Math.random()*55;g.fillStyle='rgb('+k+','+k+','+(k+4)+')';g.fillRect(Math.random()*2-1,-1,.002,2)}},1024)
 const brushed=mat(0xffffff,.85,.34,{map:grain})
 function mesh(geo,m,x,y,z){let o=new T.Mesh(geo,m);p.add(o);o.position.set(x,y,z);o.userData.group=group;return o}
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
 const {D,H,W,L}=d,r=D/2,a=d.aperture/2,w=W/2,top=H/2,base=top-4,face=top-3.15
 disk(r-.48,base-2.55,5,metal);ring(r-.4,r-1,base-.32,.4,mirror,.13);disk(r-1,base-.05,.23,dark);disk(r-1.55,(-top+1.6+base-4.8)/2,H-10.4,metal)
 ring(r-1.2,13,-top+1.25,2.5,mirror,.32);ring(r-2,13,-top+.35,.7,metal,.2)
 for(let i of [-1,1])for(let j of [-1,1]){
 let points=[[w+.12,L/2],[w+3.48,L/2],[r-2.25,8],[w+.12,10]].map(([x,y])=>[x*i,y*j])
 let lug=poly(points,base-5.5,4.8,brushed,.23)
 let pos=lug.geometry.attributes.position,uv=lug.geometry.attributes.uv
 for(let n=0;n<pos.count;n++){let t=Math.max(0,(Math.abs(pos.getY(n))-13)/10);pos.setZ(n,pos.getZ(n)-1.55*t*t);uv.setXY(n,Math.abs(pos.getX(n))/10-.92,pos.getY(n)/25)}
 lug.geometry.computeVertexNormals()
 }
 for(let s of [-1,1])box(r-1.4,s*5.7,base-2.9,6.4,3.9,4.8,metal,.94)
 group='Crown'
 disk(3.28,base-2.9,4.6,metal,r+1.5,0).rotation.y=pi/2
 disk(2.88,base-2.9,.26,mirror,r+3.83,0).rotation.y=pi/2
 for(let i=0;i<40;i++){let u=i*tau/40;box(r+1.58,3.29*Math.cos(u),base-2.9+3.29*Math.sin(u),3.87,.35,.33,mirror).rotation.x=u}
 for(let k of [-1,1])box(r+4,k*1.02,base-2.9,.16,.48,2.12,dark,.06).rotation.x=k*.43
 p=parts[1];group='Strap'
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
 for(let i=0;i<7;i++){
 let t=.155+i*.098,step=5.24,xw=W-.32-Math.min(3,i*.58)
 function link(x,offset,width,depth,m,b=.38){let q=box(x,j*(y+Math.cos(t)*offset),z-Math.sin(t)*offset,width,step-.08,depth,m,b);q.rotation.x=-j*t}
 {
 for(let k of [-1,1])link(k*xw*.365,0,xw*.26,3.75,brushed)
 link(0,i?1.58:1.58,xw*.46,4.03,metal)
 if(!i)box(0,j*(y-1),z-.35,xw,4,3,metal,.45)
 }
 y+=Math.cos(t)*step;z-=Math.sin(t)*step
 }}
 p=parts[2];group='Dial'
 let frost=d.dial==='Frost',color={Ink:'#10151c',Atlantic:'#16467b',Forest:'#12513f',Frost:'#c4cbd3'}[d.dial]
 let dial=texture(g=>{
 g.fillStyle=color;g.fillRect(-1,-1,2,2)
 for(let i=0;i<4900;i++){g.rotate(tau/4900);g.fillStyle='rgba(255,255,255,'+Math.random()*(d.dial==='Ink'?.004:.076)+')';g.fillRect(0,.04,.001,1)}
 let grad=g.createRadialGradient(0,0,.42,0,0,1);grad.addColorStop(0,'#0000');grad.addColorStop(.87,'#0002');grad.addColorStop(1,'#000e');g.fillStyle=grad;g.fillRect(-1,-1,2,2)
 g.fillStyle=frost?'#161f2d':'#f3f4ed';g.textAlign='center'
 for(let i=0;i<60;i++){g.fillRect(-.004,-.957,.008,i%5?.037:.059);g.rotate(tau/60)}
 g.font='bold .155px Georgia';g.fillText('BP',0,-.39)
 g.font='.055px Arial';g.fillText('B A L T I M O R E',0,.532)
 g.fillStyle='#ed5037';g.font='bold .066px Arial';g.fillText('A U T O M A T I C',0,.438)
 })
 circle(a,face,mat(0xffffff,.36,.46,{map:dial}));ring(a+.12,a-.42,face+.78,1.56,metal,.09)
 group='Markers'
 for(let i=0;i<12;i++){
 let u=tau*i/12,x=Math.sin(u)*(a-3),y=Math.cos(u)*(a-3)
 if(!i){for(let k of [-1,1]){poly([[k*.12,a-1.97],[k*1.84,a-1.97],[k*.12,a-5.2]],face+.01,.4,mirror);poly([[k*.27,a-2.14],[k*1.57,a-2.14],[k*.27,a-4.6]],face+.43,.03,lume,.01)}}
 else if(i%3&&d.marker==='Round'){disk(.99,face+.19,.38,mirror,x,y);disk(.8,face+.39,.06,lume,x,y)}
 else{box(x,y,face+.22,1.46,3.02,.44,mirror).rotation.z=-u;box(x,y,face+.44,1.12,2.65,.05,lume).rotation.z=-u}
 }
 group='Hands'
 for(let [ang,h,wide] of [[55,a*.655,1.66],[-54,a*.87,1.32]]){
 let z=face+(ang>0?.64:.96)
 let shape=(f,b,m)=>{let j=wide*f/2;poly([[-j,b],[j,b],[j,h-1.98],[0,h-b*.4],[-j,h-1.98]],z,.11,m).rotation.z=ang*rad}
 shape(1,-1,mirror);z+=.14;shape(.67,1.65,lume)}
 let u=137*rad;box(-Math.sin(u)*4.6,Math.cos(u)*4.6,face+1.32,.17,18,.1,red).rotation.z=u
 for(let [m,h,k] of [[red,1.34,.81],[lume,1.42,.58]])disk(k,face+h,.08,m,-11*Math.sin(u),11*Math.cos(u))
 disk(.83,face+1.4,.28,mirror);disk(.4,face+1.56,.08,dark)
 p=parts[3];group='Bezel'
 ring(r-.34,a+.03,base+1.54,2.75,mirror,.18)
 for(let i=0;i<120;i++){let u=i*tau/120;box((r-.34)*Math.sin(u),(r-.34)*Math.cos(u),base+1.51,.53,.64,2.27,metal,.16).rotation.z=-u}
 let insert=texture(g=>{let inner=(a+.3)/(r-.62),m=(1+inner)/2
 g.fillStyle={Black:'#11151a',Blue:'#183c67',Burgundy:'#72283b',Steel:'#8a9199'}[d.bezel];g.fillRect(-1,-1,2,2);g.fillStyle='#fffbee';g.textAlign='center';g.textBaseline='middle';g.font='bold '+Math.min(.112,(1-inner)*.63)+'px Arial'
 for(let i=0;i<60;i++){
 if(i%10===0&&i)g.fillText(i,0,-m)
 else if(i)g.fillRect(i%5?-.006:-.016,-.98,i%5?.012:.032,(1-inner)*(i%5?.29:.73))
 else{g.beginPath();g.moveTo(-.083,-.98);g.lineTo(.083,-.98);g.lineTo(0,-inner-.01);g.fill()}
 g.rotate(tau/60)}})
 mesh(new T.RingGeometry(a+.3,r-.62,192),mat(0xffffff,.36,.21,{map:insert}),0,0,base+2.93)
 disk(.77,base+3,.14,mirror,0,(a+r)/2);disk(.58,base+3.1,.09,lume,0,(a+r)/2)
 p=parts[4];group='Crystal'
 let glass=mat(0xaaccff,.75,.13,{transparent:true,opacity:.029,depthWrite:false})
 ring(a+.01,a-.19,top-.63,1.26,mirror,.085);circle(a-.16,top,glass)
 p=parts[5];group='Movement'
 disk(13.6,-top+1.53,.7,dark)
 for(let [x,y,R,n] of [[4,3,5,d.barrel],[-4,5,3.1,d.center],[-7,-.35,2.65,d.third],[-2,-3.7,3,d.fourth],[5,-5,3.2,48]]){
 let z=-top+.77;ring(R,R-.51,z,.31,gold,.04,x,y)
 for(let i=0;i<n;i++){let u=tau*i/n;box(x+R*Math.cos(u),y+R*Math.sin(u),z,.34,.12,.24,gold,.025).rotation.z=u}
 for(let i=0;i<3;i++)box(x,y,z,R*2,.33,.22,gold).rotation.z=i*pi/3
 disk(.81,z-.16,.3,metal,x,y);disk(.47,z-.36,.1,ruby,x,y)}
 ring(12.95,10.45,-top+.35,.44,metal,.1)
 ring(10.6,10.15,-top+.27,.36,mirror,.06)
 for(let [x,y,u,h] of [[4,3,.55,9],[-4,5,-.55,8],[-2,-3.7,.7,10],[-7,-.35,1.42,6]]){
 box(x-h*.41*Math.sin(u),y+h*.41*Math.cos(u),-top+.49,2.2,h,.4,brushed,.18).rotation.z=u
 ring(.83,.47,-top+.23,.14,gold,.02,x,y);disk(.42,-top+.21,.14,ruby,x,y);disk(.14,-top+.12,.12,mirror,x,y)
 }
 
 for(let i=0;i<8;i++){let u=i*pi/4;disk(.45,-top+.1,.15,dark,11.7*Math.cos(u),11.7*Math.sin(u));box(11.7*Math.cos(u),11.7*Math.sin(u),-top+.01,.72,.12,.07,metal).rotation.z=u}
 circle(13,-top,glass).rotation.y=pi
 explode(split)
}
function explode(t){split=t;parts.forEach((p,i)=>p.position.z=[0,0,8,14,20,-12][i]*t);render()}
function view(name){
 const pos={Studio:[.36,-.34,1],Front:[0,0,1],Crown:[1,-.2,.21],Back:[.06,-.25,-1],Layers:[1,-.55,.44]}[name]
 controls.target.set(0,0,0);camera.position.set(...pos).normalize().multiplyScalar(Math.max(134,116/camera.aspect));controls.update();render()}
// Area selection. Boxes use viewport fractions, x right and y down.
const caster=new T.Raycaster(),aim=(x,y)=>{caster.setFromCamera(new T.Vector2(x*2-1,1-y*2),camera);return caster}
function pick([x0,y0,x1,y1],n=24){
 camera.updateMatrixWorld();root.updateMatrixWorld(true)
 let solid=[],counts={},layers={},centre=new T.Vector3(),hits=0
 root.traverse(o=>{if(o.isMesh&&!o.material.transparent)solid.push(o)})
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
 let hit=aim(x0+(x1-x0)*(i+.5)/n,y0+(y1-y0)*(j+.5)/n).intersectObjects(solid,false)[0];if(!hit)continue
 let g=hit.object.userData.group,l=parts.indexOf(hit.object.parent);counts[g]=(counts[g]||0)+1;layers[l]=(layers[l]||0)+1;centre.add(hit.point);hits++}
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
return {pick,locate,revisit,onrender:f=>onrender=f,build,view,explode,resize,export3d,shot:()=>{render();return renderer.domElement.toDataURL('image/png')},light:t=>{scene.environmentRotation.y=t*rad;render()}}}
window.makeStudio=studio
