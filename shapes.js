// Geometry helpers. Units are mm and the watch faces +Z.
import * as T from 'three'
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
const pi=Math.PI,tau=pi*2
function geometry(pos,idx,nor,uv){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx)
 if(nor)g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));else g.computeVertexNormals()
 g.setAttribute('uv',new T.Float32BufferAttribute(uv||new Float32Array(pos.length/3*2),2));return g}

// Soften the corners of a closed counter-clockwise [radius,z] outline. Corners on the axis stay sharp.
function soften(points,b,steps=4){
 const out=[],N=points.length,unit=(p,q)=>{let x=q[0]-p[0],y=q[1]-p[1],l=Math.hypot(x,y);return [x/l,y/l,l]}
 for(let i=0;i<N;i++){
  const c=points[i],p=points[(i+N-1)%N],q=points[(i+1)%N],u=unit(p,c),v=unit(c,q),e=c[0]===0?0:Math.min(b,u[2]*.45,v[2]*.45)
  for(let k=0;k<=steps;k++){
   const t=k/steps,m=(1-t)*(1-t),n=t*t,o=2*t*(1-t),d=[u[0]*(1-t)+v[0]*t,u[1]*(1-t)+v[1]*t],l=Math.hypot(...d)||1
   out.push([m*(c[0]-u[0]*e)+o*c[0]+n*(c[0]+v[0]*e),m*(c[1]-u[1]*e)+o*c[1]+n*(c[1]+v[1]*e),d[1]/l,-d[0]/l])}}
 out.push(out[0]);return out}
// Turn an outline on the lathe with exact normals, so reflections glide instead of showing facets.
export function revolve(points,b=.04,seg=160){
 const f=soften(points,b),pos=[],nor=[],uv=[],idx=[],w=seg+1
 f.forEach(([r,z,nr,nz],j)=>{for(let i=0;i<=seg;i++){
  const a=i/seg*tau,x=Math.cos(a),y=Math.sin(a);pos.push(r*x,r*y,z);nor.push(nr*x,nr*y,nz);uv.push(i/seg*8,j/f.length)
  if(j&&i){const n=j*w+i;idx.push(n-w-1,n-w,n-1,n-1,n-w,n)}}})
 return geometry(pos,idx,nor,uv)}
export const tube=(r,a,h,b,seg)=>revolve([[a,-h/2],[r,-h/2],[r,h/2],[a,h/2]],b,seg)

// Coin edge: rounded teeth that fade into a bevel at both ends.
export function knurl(R,depth,teeth,h,bevel=.3,sharp=1){
 const per=10,N=teeth*per,pos=[],idx=[],rows=[[-h/2,bevel],[-h/2+bevel*.3,bevel*.45],[-h/2+bevel,0],[h/2-bevel,0],[h/2-bevel*.3,bevel*.45],[h/2,bevel]]
 rows.forEach(([z,cut],j)=>{for(let i=0;i<N;i++){
  const a=i/N*tau,groove=Math.pow(.5+.5*Math.cos(a*teeth),sharp),r=Math.min(R-cut,R-depth*groove);pos.push(r*Math.cos(a),r*Math.sin(a),z)
  if(j){const p=j*N+i,q=j*N+(i+1)%N;idx.push(p-N,q-N,p,p,q-N,q)}}})
 return geometry(pos,idx)}

export function extrude(shape,h,b=.03,crease=.55){
 const g=new T.ExtrudeGeometry(shape,{depth:h-2*b,bevelSize:b,bevelThickness:b,bevelOffset:-b,bevelSegments:3,curveSegments:32});g.translate(0,0,b)
 const c=toCreasedNormals(g,crease);if(c!==g)g.dispose();return c}
export function outline(points){const s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s}

// Spoked train wheel with individual teeth, all one solid.
export function gear(R,teeth,h,spokes=5){
 const tip=R+.17,root=R-.2,s=new T.Shape(),p=pi/teeth
 for(let i=0;i<teeth;i++)for(const [r,o] of [[root,-.62],[R,-.42],[tip,-.16],[tip,.16],[R,.42],[root,.62]]){
  const a=(2*i+o)*p;s[i||o>-.62||r!==root?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a))}
 s.closePath()
 const out=R-.72,hub=Math.max(.75,R*.24),t=.17
 for(let i=0;i<spokes;i++){
  const a=i/spokes*tau,b=(i+1)/spokes*tau,o=Math.asin(t/out),q=Math.asin(t/hub),hole=new T.Path()
  hole.absarc(0,0,out,a+o,b-o,false);hole.absarc(0,0,hub,b-q,a+q,true);hole.closePath();s.holes.push(hole)}
 return extrude(s,h,.035,.4)}

// Skin a list of cross sections. Bands between neighbouring corners stay crisp across and smooth along.
// Each section is {y, ring:[[x,z],...]} with the ring counter-clockwise seen with x right and z up.
export function loft(sections,flip=[1,1]){
 const [fx,fy]=flip,turn=fx*fy<0,K=sections[0].ring.length,bands=[]
 const tri=(idx,a,b,c)=>turn?idx.push(a,c,b):idx.push(a,b,c)
 for(let k=0;k<K;k++){
  const pos=[],idx=[]
  sections.forEach(({y,ring},j)=>{
   for(const [x,z] of [ring[k],ring[(k+1)%K]])pos.push(x*fx,y*fy,z)
   if(j){const n=2*j;tri(idx,n-2,n,n-1);tri(idx,n-1,n,n+1)}})
  bands.push(geometry(pos,idx))}
 for(const end of [0,sections.length-1]){
  const {y,ring}=sections[end],pos=[],idx=[]
  ring.forEach(([x,z])=>pos.push(x*fx,y*fy,z))
  for(let k=1;k<K-1;k++)end?tri(idx,0,k+1,k):tri(idx,0,k,k+1)
  bands.push(geometry(pos,idx))}
 return bands}

// Describe the direction of the polishing marks so highlights stretch across them as on real metal.
// grain: an [x,y,z] direction, 'radial' (sunburst) or 'round' (turned on a lathe).
export function brush(geo,grain,shift=0){
 const p=geo.attributes.position,n=geo.attributes.normal,tan=new Float32Array(p.count*4),uv=new Float32Array(p.count*2)
 const N=new T.Vector3(),G=new T.Vector3(),S=new T.Vector3(),P=new T.Vector3()
 for(let i=0;i<p.count;i++){
  N.fromBufferAttribute(n,i);P.fromBufferAttribute(p,i)
  if(grain==='radial')G.set(P.x,P.y,0);else if(grain==='round')G.set(-P.y,P.x,0);else G.set(...grain)
  if(G.lengthSq()<1e-8)G.set(1,0,0);G.normalize();S.crossVectors(G,N);if(S.lengthSq()<1e-4)S.set(N.y,-N.x,.001).addScalar(1e-4);S.normalize()
  tan.set([S.x,S.y,S.z,1],i*4)
  if(typeof grain==='string'){const r=Math.hypot(P.x,P.y),a=Math.atan2(P.y,P.x)/tau;uv.set(grain==='round'?[(r+P.z)/9,a]:[a*8,r/9],i*2)}
  else{const ax=Math.abs(N.x),ay=Math.abs(N.y),az=Math.abs(N.z);S.crossVectors(G,az>=ax&&az>=ay?N.set(0,0,1):ax>ay?N.set(1,0,0):N.set(0,1,0));uv.set([P.dot(S)/9+shift,P.dot(G)/40+shift],i*2)}}
 geo.setAttribute('tangent',new T.BufferAttribute(tan,4));geo.setAttribute('uv',new T.BufferAttribute(uv,2));return geo}

// Slightly domed crystal.
export function dome(R,sag,seg=96){
 const pos=[],nor=[],idx=[],rows=12,S=(R*R+sag*sag)/(2*sag)
 for(let j=0;j<=rows;j++)for(let i=0;i<=seg;i++){
  const r=R*j/rows,a=i/seg*tau,x=r*Math.cos(a),y=r*Math.sin(a),z=Math.sqrt(S*S-r*r);pos.push(x,y,z-S+sag);nor.push(x/S,y/S,z/S)
  if(j&&i){const n=j*(seg+1)+i,w=seg+1;idx.push(n-w-1,n-1,n,n-w-1,n,n-w)}}
 return geometry(pos,idx,nor)}

// Cut round {x,y,r} or rectangular {x,y,w,h} windows into a flat, finely divided plate by dropping what lies
// inside and pulling the cut edge onto the outline. Finishing directions and texture coordinates survive.
export function punch(geo,holes){
 const p=geo.attributes.position,i=geo.index.array,keep=[]
 const inside=(h,x,y)=>h.r?Math.hypot(x-h.x,y-h.y)<h.r:Math.abs(x-h.x)<h.w/2&&Math.abs(y-h.y)<h.h/2
 const at=new Int8Array(p.count).fill(-1);for(let v=0;v<p.count;v++)at[v]=holes.findIndex(h=>inside(h,p.getX(v),p.getY(v)))
 for(let t=0;t<i.length;t+=3)if(at[i[t]]<0||at[i[t+1]]<0||at[i[t+2]]<0)keep.push(i[t],i[t+1],i[t+2])
 for(const v of new Set(keep)){
  if(at[v]<0)continue
  const h=holes[at[v]],x=p.getX(v)-h.x,y=p.getY(v)-h.y
  if(h.r){const l=Math.hypot(x,y)||1;p.setXY(v,h.x+x/l*h.r,h.y+y/l*h.r)}
  else if(h.w/2-Math.abs(x)<h.h/2-Math.abs(y))p.setX(v,h.x+Math.sign(x||1)*h.w/2);else p.setY(v,h.y+Math.sign(y||1)*h.h/2)}
 geo.setIndex(keep);return geo}

// Hand with a sharp centre ridge. half lists [half width, y] from tail to tip, edge and ridge are heights.
export function ridge(half,edge,crest,smooth=false){
 const faces=[]
 for(const s of [1,-1])for(const [lo,hi] of [[0,1],[1,2]]){
  // lo 0: side wall from the dial side up to the edge. lo 1: polished flank from the edge up to the ridge.
  const pos=[],idx=[],at=(k,[x,y])=>k===0?[s*x,y,0]:k===1?[s*x,y,edge]:[0,y,crest]
  for(let k=0;k+1<half.length;k++){
   const n=pos.length/3;pos.push(...at(lo,half[k]),...at(hi,half[k]),...at(lo,half[k+1]),...at(hi,half[k+1]))
   if(s>0)idx.push(n,n+2,n+1,n+1,n+2,n+3);else idx.push(n,n+1,n+2,n+1,n+3,n+2)}
  faces.push(geometry(pos,idx))}
 let pos=[];for(const g of faces){const q=g.toNonIndexed();pos.push(...q.attributes.position.array);g.dispose()}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2))
 if(!smooth){g.computeVertexNormals();return g}
 const c=toCreasedNormals(g,.3);return c}
