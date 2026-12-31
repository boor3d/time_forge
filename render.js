// Studio lighting and progressive rendering. No watch geometry in here.
import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// Ambient occlusion for image based lighting. Three.js never shadows the environment map, so every recess
// glows as if nothing were around it. While the view is still, each accumulated frame moves one unlit
// "dome" light to a new direction and uses its shadow map as the visibility of that part of the studio.
// The average over all frames is true ambient occlusion. The dome is always directional light 1 and its
// shadowRadius (which PCFSoftShadowMap does not use) carries the sample weight. Zero switches it off.
// The key light stands in for a softbox that the environment already shows, so near-mirror surfaces drop its
// direct glint. Otherwise the crystal would show the individual light positions as a string of dots.
T.ShaderChunk.lights_fragment_maps+=`
#if defined(STANDARD) && defined(RE_IndirectSpecular)
reflectedLight.directSpecular*=smoothstep(.08,.3,material.roughness);
#ifdef USE_CLEARCOAT
clearcoatSpecularDirect*=smoothstep(.08,.3,material.clearcoatRoughness);
#endif
#endif
#if defined(STANDARD) && defined(RE_IndirectSpecular) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
if(receiveShadow && directionalLightShadows[1].shadowRadius > 0.){
 float facing=saturate(dot(geometryNormal,directionalLights[1].direction));
 if(facing>0.)facing*=getShadow(directionalShadowMap[1],directionalLightShadows[1].shadowMapSize,1.,directionalLightShadows[1].shadowBias,1.,vDirectionalShadowCoord[1]);
 float open=4.*facing*directionalLightShadows[1].shadowRadius;
 radiance*=mix(1.,open,.85);iblIrradiance*=open;irradiance*=open;
 #ifdef USE_CLEARCOAT
 clearcoatRadiance*=mix(1.,open,.85);
 #endif
}
#endif`

// Photographic light tent: softboxes with falloff, plus dark gaps that give polished steel its contrast.
function lightTent(renderer){
 const tent=new T.Scene(),made=[]
 const add=(geo,shade)=>{const m=new T.ShaderMaterial({side:T.DoubleSide,vertexShader:'varying vec2 q;varying vec3 w;void main(){q=uv*2.-1.;w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 q;varying vec3 w;void main(){'+shade+'}'}),o=new T.Mesh(geo,m);made.push(geo,m);tent.add(o);return o}
 add(new T.SphereGeometry(30,32,24),'float h=normalize(w).y*.5+.5;gl_FragColor=vec4(mix(vec3(.06,.063,.07),vec3(.14,.147,.16),h*h),1.);')
 for(const [x,y,z,w,h,power,warm] of [
  [0,9,2.5,12,4.5,6,1],[-9,1.5,3,2.6,11,5.5,.99],[9,-.5,2.5,1.3,10,8,1.02],[-4.6,5,8,6,5,2.6,1],
  [2.6,-3.6,9.5,6,5,.7,1.01],[0,-9,3,9,1.8,1.5,1.05],
  [-1.5,3.6,-9,11,6,1.7,1],[9.5,0,-2.8,4.5,15,1.3,1],[6.5,-2.5,-7,1.6,8,5,1.01],[-8,-3,-6,2,7,2,.97]]){
  const c=[power*warm,power,power*(2-warm)].map(v=>v.toFixed(3)).join()
  const panel=add(new T.PlaneGeometry(w,h),'vec2 e=smoothstep(vec2(1.),vec2(.72),abs(q));gl_FragColor=vec4(vec3('+c+')*(1.-.45*dot(q,q)*.5)*e.x*e.y+.05,1.);')
  panel.position.set(x,y,z);panel.lookAt(0,0,0)
 }
 const pmrem=new T.PMREMGenerator(renderer),map=pmrem.fromScene(tent,0,.1,100).texture
 pmrem.dispose();made.forEach(x=>x.dispose())
 return map
}

export function studioRenderer(panel){
 const renderer=new T.WebGLRenderer({antialias:false,alpha:true,preserveDrawingBuffer:true})
 renderer.setPixelRatio(Math.min(Math.max(1.3,devicePixelRatio),2));panel.append(renderer.domElement)
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(25,1,5,800)
 scene.environment=lightTent(renderer)
 const lamp=(color,power)=>{
  const l=new T.DirectionalLight(color,power),c=l.shadow.camera;l.castShadow=true;l.shadow.mapSize.set(3072,3072)
  c.left=c.bottom=-50;c.right=c.top=50;c.near=1;c.far=240;l.shadow.bias=-.0004;l.shadow.normalBias=.035;l.shadow.autoUpdate=false
  scene.add(l);return l}
 const key=lamp(0xfffaf2,2.1),dome=lamp(0,1),keyDir=new T.Vector3(-.42,.62,.75).normalize()
 dome.shadow.radius=0;dome.position.set(0,0,120)
 // Shadow maps cover this radius in mm. Smaller is sharper.
 function reach(R){for(const l of [key,dome]){const c=l.shadow.camera;if(c.right===R)continue;c.left=c.bottom=-R;c.right=c.top=R;c.updateProjectionMatrix()}}
 const dim=on=>{scene.environmentIntensity=on?.035:1;key.intensity=on?.02:2.1}
 let angle=0
 const Y=new T.Vector3(0,1,0),aim=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3()
 // Place the key light, optionally at a random point of its softbox so shadows get a real penumbra.
 function aimKey(u=0,v=0){
  aim.copy(keyDir).applyAxisAngle(Y,angle);side.crossVectors(aim,Y).normalize();up.crossVectors(side,aim)
  const s=.17*Math.sqrt(u);key.position.copy(aim).addScaledVector(side,s*Math.cos(v*6.2832)).addScaledVector(up,s*Math.sin(v*6.2832)).multiplyScalar(120);key.shadow.needsUpdate=true}

 const type=renderer.extensions.has('EXT_color_buffer_float')?T.FloatType:T.HalfFloatType
 const target=(t,x={})=>new T.WebGLRenderTarget(4,4,{type:t,minFilter:T.NearestFilter,magFilter:T.NearestFilter,...x})
 const live=target(T.HalfFloatType,{samples:4}),frame=target(T.HalfFloatType,{samples:4});let sum=target(type,{depthBuffer:false}),next=target(type,{depthBuffer:false})
 const pass=(uniforms,fragmentShader,x={})=>new FullScreenQuad(new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,blending:T.NoBlending,vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 q;uniform sampler2D a,b;uniform float k;void main(){'+fragmentShader+'}',...x}))
 const blend=pass({a:{},b:{},k:{value:1}},'gl_FragColor=mix(texture2D(a,q),min(texture2D(b,q),vec4(40.)),k);',{toneMapped:false})
 const show=pass({a:{},b:{},k:{value:0}},'vec4 c=mix(texture2D(a,q),texture2D(b,q),k);float cover=clamp(c.a,0.,1.);gl_FragColor=vec4(c.rgb/max(cover,1e-4),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*cover,cover);')
 const use=(p,values)=>{for(const k in values)p.material.uniforms[k].value=values[k]}

 let goal=96,n=0,frameWork=null,hook=null,dirty=true,queued=false,still=0,began=0
 function present(){
  const t=Math.min(1,n/24);use(show,{a:live.texture,b:sum.texture,k:t*t*(3-2*t)});renderer.setRenderTarget(null);show.render(renderer)}
 function quick(){
  dome.shadow.radius=0;aimKey();renderer.setRenderTarget(live);renderer.render(scene,camera);n=0;dirty=false;still=performance.now();present();hook?.()}
 function refine(){
  // R sequences spread any number of samples evenly: 2D for the dome, 2D for the key light, 2D inside the pixel.
  const i=n+1,f=x=>x-Math.floor(x),lean=.6,w=live.width,h=live.height
  const u=f(.5+i*.7548776662),phi=6.2831853*f(.5+i*.5698402910)
  const c=(-1+Math.sqrt(1-lean*(2-lean-4*u)))/lean,s=Math.sqrt(Math.max(0,1-c*c))
  // Prefer directions on the viewer's side, since rear light rarely reaches visible surfaces.
  aim.copy(camera.position).normalize();side.set(Math.abs(aim.y)>.9?1:0,Math.abs(aim.y)>.9?0:1,0).cross(aim).normalize();up.crossVectors(aim,side)
  dome.position.copy(aim).multiplyScalar(c).addScaledVector(side,s*Math.cos(phi)).addScaledVector(up,s*Math.sin(phi)).multiplyScalar(120)
  dome.shadow.radius=1/(1+lean*c);dome.shadow.needsUpdate=true
  aimKey(f(i*.8191725134),f(i*.6710436067))
  camera.setViewOffset(w,h,f(i*.6180339887)-.5,f(i*.3819660113+i*.4142135624)-.5,w,h)
  renderer.setRenderTarget(frame);renderer.render(scene,camera);camera.clearViewOffset()
  use(blend,{a:sum.texture,b:frame.texture,k:1/(n+1)});renderer.setRenderTarget(next);blend.render(renderer);[sum,next]=[next,sum];n++}
 function tick(){
  queued=false
  if(frameWork){if(panel.clientWidth){frameWork(performance.now());quick()}return queue()}
  if(dirty)quick()
  else if(n<goal&&performance.now()-still>140){
   if(!n)began=performance.now()
   refine();present()
   // Slow graphics hardware settles for fewer samples.
   if(n===6&&performance.now()-began>900)goal=32}
  if(n<goal)queue()}
 function queue(){if(!queued){queued=true;requestAnimationFrame(tick)}}
 function render(){dirty=true;queue()}
 // While the watch runs, every frame is a quick one. Refinement resumes when it stops.
 function play(work){frameWork=work||null;render()}
 function resize(){
  const w=panel.clientWidth,h=panel.clientHeight;if(!w||!h)return
  camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h)
  const {width,height}=renderer.domElement;for(const t of [live,frame,sum,next])t.setSize(width,height)
  quick();queue()}
 function turn(a){angle=a;scene.environmentRotation.y=a;render()}
 // A still image waits for the full quality result.
 function shot(){if(dirty)quick();while(n<goal)refine();present();if(frameWork)queue();return renderer.domElement.toDataURL('image/png')}
 return {scene,camera,renderer,render,resize,turn,shot,reach,dim,play,onrender:f=>hook=f,progress:()=>dirty?0:n/goal}
}
