// Writes STEP AP214 files with exact solids, so a manufacturer's CAD opens real cylinders and arcs instead of a mesh. Units are mm.
// Solids are revolved, extruded or flanged (an extruded outline with turned features through it), in a named assembly.
// Segment list: {to:[u,v]} line, {to,c:[u,v],ccw} arc, {to,b:[[u,v],..]} Bezier (extrude only). start = path.start
const E=1e-9,H=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const segs=p=>{let a=p.start;return p.segs.map(s=>{let o={...s,from:a};a=s.to;return o}).filter(s=>s.c&&H(s.from,s.to)<E?true:H(s.from,s.to)>E)}
// Corner list [u,v,filletRadius?] to a closed line+arc path with true tangent arcs.
export function path(pts){
 const n=pts.length,q=pts.map((c,i)=>{
  const p=pts[(i+n-1)%n],x=pts[(i+1)%n],f=c[2]||0;if(!f)return {i:[c[0],c[1]],o:[c[0],c[1]]}
  const lu=H(p,c),lv=H(c,x),u=[(c[0]-p[0])/lu,(c[1]-p[1])/lu],v=[(x[0]-c[0])/lv,(x[1]-c[1])/lv],k=u[0]*v[1]-u[1]*v[0],t=f*Math.tan(Math.acos(u[0]*v[0]+u[1]*v[1])/2),s=Math.sign(k)
  if(t>lu+E||t>lv+E)throw Error('fillet too large at corner '+i)
  const a=[c[0]-u[0]*t,c[1]-u[1]*t];return {i:a,o:[c[0]+v[0]*t,c[1]+v[1]*t],c:[a[0]-u[1]*f*s,a[1]+u[0]*f*s],ccw:s>0}})
 const out=[];q.forEach((e,i)=>{if(e.c)out.push({to:e.o,c:e.c,ccw:e.ccw});out.push({to:q[(i+1)%n].i})})
 return {start:q[0].i,segs:out}}
export const circle=(c,r,ccw=true)=>({start:[c[0]+r,c[1]],segs:[{to:[c[0]+r,c[1]],c,ccw}]})
const sweep=s=>{let a=Math.atan2(s.from[1]-s.c[1],s.from[0]-s.c[0]),b=Math.atan2(s.to[1]-s.c[1],s.to[0]-s.c[0]);if(s.ccw){while(b<=a+E)b+=2*Math.PI}else while(b>=a-E)b-=2*Math.PI;return [a,b]}
// Exact volume (mm3): revolve = pi * loop integral of r^2 dz, line and arc in closed form.
export function volRevolve(p){let V=0;for(const s of segs(p)){const [r,z]=s.from,[R,Z]=s.to
  if(s.c){const [a,b]=sweep(s),q=H(s.from,s.c),c=s.c[0],F=t=>c*c*q*Math.sin(t)+2*c*q*q*(t/2+Math.sin(2*t)/4)+q**3*(Math.sin(t)-Math.sin(t)**3/3);V+=F(b)-F(a)}
  else V+=(Z-z)*(r*r+r*R+R*R)/3}return Math.PI*V}

// Exact area (mm2) enclosed by a line and arc path, positive when it runs counter-clockwise.
const GAUSS=[[.5-Math.sqrt(.15),5/18],[.5,8/18],[.5+Math.sqrt(.15),5/18]] // exact for cubic curves
export function area(p){let A=0;for(const s of segs(p)){const [x,y]=s.from,[X,Y]=s.to
  if(s.c){const [a,b]=sweep(s),q=H(s.from,s.c);A+=(q*q*(b-a)+s.c[0]*(Y-y)-s.c[1]*(X-x))/2}
  else if(s.b)for(const [t,w] of GAUSS){const P=[s.from,...s.b,s.to],u=1-t,f=k=>u*u*u*P[0][k]+3*u*u*t*P[1][k]+3*u*t*t*P[2][k]+t*t*t*P[3][k],g=k=>3*(u*u*(P[1][k]-P[0][k])+2*u*t*(P[2][k]-P[1][k])+t*t*(P[3][k]-P[2][k]));A+=w*(f(0)*g(1)-f(1)*g(0))/2}
  else A+=(x*Y-X*y)/2}return A}
export const arcSweep=sweep

export function writer(name='assembly',stamp='2026-01-01T00:00:00'){
 const L=[],add=s=>(L.push('#'+(L.length+1)+'='+s+';'),'#'+L.length)
 const n=x=>{if(!isFinite(x))throw Error('bad number');let s=(Math.abs(x)<1e-12?0:x).toFixed(12).replace(/0+$/,'');return s}
 const str=t=>"'"+[...String(t)].map(c=>{const u=c.codePointAt(0);return c==="'"?"''":c==='\\'?'\\\\':u>31&&u<127?c:u>0xffff?'\\X4\\'+u.toString(16).toUpperCase().padStart(8,'0')+'\\X0\\':'\\X2\\'+u.toString(16).toUpperCase().padStart(4,'0')+'\\X0\\'}).join('')+"'"
 const pt=p=>add(`CARTESIAN_POINT('',(${p.map(n)}))`),dir=p=>add(`DIRECTION('',(${p.map(n)}))`)
 const ax=(o,z,x)=>add(`AXIS2_PLACEMENT_3D('',${pt(o)},${dir(z)},${dir(x)})`)
 const vert=p=>add(`VERTEX_POINT('',${pt(p)})`)
 const line=(a,b)=>{const d=b.map((v,i)=>v-a[i]),l=Math.hypot(...d);return add(`LINE('',${pt(a)},${add(`VECTOR('',${dir(d.map(v=>v/l))},1.)`)})`)}
 const edge=(a,b,c)=>add(`EDGE_CURVE('',${a},${b},${c},.T.)`)
 const oe=(e,f)=>add(`ORIENTED_EDGE('',*,*,${e},${f?'.T.':'.F.'})`)
 const loop=(list,outer)=>add(`${outer?'FACE_OUTER_BOUND':'FACE_BOUND'}('',${add(`EDGE_LOOP('',(${list}))`)},.T.)`)
 const face=(b,s,same)=>add(`ADVANCED_FACE('',(${b}),${s},${same?'.T.':'.F.'})`)
 const solid=(nm,f)=>add(`MANIFOLD_SOLID_BREP(${str(nm)},${add(`CLOSED_SHELL('',(${f}))`)})`)
 // path in (r,z), counter-clockwise, r>=0. Seam lies in the XZ half plane.
 function revolve(nm,p){
  if(volRevolve(p)<=0)throw Error(nm+': profile must run counter-clockwise')
  const S=segs(p),N=S.length,P=S.map(s=>s.from),on=i=>P[i][0]<E
  if(S.some(s=>s.from[0]<-E||s.to[0]<-E))throw Error(nm+': profile crosses the axis')
  const V=P.map((q,i)=>vert([q[0],0,q[1]])),C=P.map((q,i)=>on(i)?null:edge(V[i],V[i],add(`CIRCLE('',${ax([0,0,q[1]],[0,0,1],[1,0,0])},${n(q[0])})`)))
  const F=turned(S,V,C)
  return {nm,item:solid(nm,F),volume:volRevolve(p)}}
 // Faces swept by each segment. V and C hold the vertex and circle at the start of each segment.
 function turned(S,V,C){
  const F=[],N=V.length,on=i=>!C[i]
  S.forEach((s,i)=>{const j=(i+1)%N,[r,z]=s.from,[R,Z]=s.to
   if(on(i)&&on(j)&&!s.c)return // segment on the axis makes no face
   if(!s.c&&Math.abs(Z-z)<E){ // plane: circles only, no seam
    const b=[C[i]&&[r,oe(C[i],true)],C[j]&&[R,oe(C[j],false)]].filter(Boolean).sort((a,b)=>b[0]-a[0]).map(([,e],k)=>loop([e],!k))
    return F.push(face(b,add(`PLANE('',${ax([0,0,z],[0,0,R<r?1:-1],[1,0,0])})`),true))}
   let surf,same,seam
   if(s.c){const [c,h]=s.c,q=H(s.from,s.c);same=s.ccw
    surf=Math.abs(c)<E?`SPHERICAL_SURFACE('',${ax([0,0,h],[0,0,1],[1,0,0])},${n(q)})`:c>=q-E?`TOROIDAL_SURFACE('',${ax([0,0,h],[0,0,1],[1,0,0])},${n(c)},${n(q)})`:null
    // CIRCLE in XZ: axis -Y runs x to z (counter-clockwise in r,z)
    const g=`CIRCLE('',${ax([c,0,h],[0,s.ccw?-1:1,0],[1,0,0])},${n(q)})`
    seam=edge(V[i],V[j],add(g))
    if(!surf){surf=`SURFACE_OF_REVOLUTION('',${add(`CIRCLE('',${ax([c,0,h],[0,-1,0],[1,0,0])},${n(q)})`)},${add(`AXIS1_PLACEMENT('',${pt([0,0,0])},${dir([0,0,1])})`)})`}}
   else{seam=edge(V[i],V[j],line([r,0,z],[R,0,Z]));same=Z>z
    if(Math.abs(R-r)<E)surf=`CYLINDRICAL_SURFACE('',${ax([0,0,z],[0,0,1],[1,0,0])},${n(r)})`
    else{const up=(R-r)*(Z-z)>0,[q,h]=r<R?[r,z]:[R,Z] // semi-angle must be positive: point the axis to the wide end
     surf=`CONICAL_SURFACE('',${ax([0,0,h],[0,0,up?1:-1],[1,0,0])},${n(q)},${n(Math.atan(Math.abs((R-r)/(Z-z))))})`}}
   const list=[C[i]&&oe(C[i],true),oe(seam,true),C[j]&&oe(C[j],false),oe(seam,false)].filter(Boolean)
   F.push(face([loop(list,true)],add(surf),same))})
  return F}
 // An outline extruded from z0 to z1 whose middle is turned: the open (r,z) profile runs from the top face,
 // over any neck, and down through the bore to the bottom face.
 function flanged(nm,outer,z0,z1,p,pockets=[]){
  const S=segs(p),P=[p.start,...S.map(s=>s.to)],V=P.map(q=>vert([q[0],0,q[1]])),C=P.map((q,i)=>edge(V[i],V[i],add(`CIRCLE('',${ax([0,0,q[1]],[0,0,1],[1,0,0])},${n(q[0])})`)))
  if(Math.abs(p.start[1]-z1)>E||Math.abs(P.at(-1)[1]-z0)>E)throw Error(nm+': profile must run from the top face to the bottom face')
  const F=turned(S,V,C)
  extrude(nm,outer,[],z0,z1,{F,top:oe(C[0],false),bottom:oe(C.at(-1),true),pockets})
  return {nm,item:solid(nm,F),volume:area(outer)*(z1-z0)+volRevolve(p)-pockets.reduce((v,q)=>v+Math.PI*q.r*q.r*q.depth,0)}}
 // A flat-bottomed round hole drilled square into a flat side whose outward normal is o. Adds its walls and returns the opening.
 function pocket(q,o,F){
  const deep=q.at.map((v,i)=>v-o[i]*q.depth),rim=c=>[c[0],c[1],c[2]+q.r],A=vert(rim(q.at)),B=vert(rim(deep)),ring=(v,c)=>edge(v,v,add(`CIRCLE('',${ax(c,o,[0,0,1])},${n(q.r)})`))
  const open=ring(A,q.at),end=ring(B,deep),seam=edge(B,A,line(rim(deep),rim(q.at)))
  F.push(face([loop([oe(open,true),oe(seam,false),oe(end,false),oe(seam,true)],true)],add(`CYLINDRICAL_SURFACE('',${ax(deep,o,[0,0,1])},${n(q.r)})`),false),
   face([loop([oe(end,true)],true)],add(`PLANE('',${ax(deep,o,[0,0,1])})`),true))
  return loop([oe(open,false)],false)}
 // outer counter-clockwise, holes clockwise, extruded from z0 to z1.
 function extrude(nm,outer,holes,z0,z1,bore){
  const F=bore?bore.F:[],top=[],bot=[]
  ;[outer,...holes].forEach((p,w)=>{const S=segs(p),N=S.length,A=S.map(s=>vert([...s.from,z0])),B=S.map(s=>vert([...s.from,z1]))
   const up=S.map((s,i)=>edge(A[i],B[i],line([...s.from,z0],[...s.from,z1])))
   const curve=(s,z)=>s.c?add(`CIRCLE('',${ax([...s.c,z],[0,0,s.ccw?1:-1],[1,0,0])},${n(H(s.from,s.c))})`):s.b?add(`B_SPLINE_CURVE_WITH_KNOTS('',${s.b.length+1},(${[s.from,...s.b,s.to].map(q=>pt([...q,z]))}),.UNSPECIFIED.,.F.,.F.,(${s.b.length+2},${s.b.length+2}),(0.,1.),.UNSPECIFIED.)`):line([...s.from,z],[...s.to,z])
   const lo=S.map((s,i)=>edge(A[i],A[(i+1)%N],curve(s,z0))),hi=S.map((s,i)=>edge(B[i],B[(i+1)%N],curve(s,z1)))
   S.forEach((s,i)=>{const j=(i+1)%N,d=[s.to[0]-s.from[0],s.to[1]-s.from[1],0],l=Math.hypot(...d)
    const surf=s.c?`CYLINDRICAL_SURFACE('',${ax([...s.c,z0],[0,0,1],[1,0,0])},${n(H(s.from,s.c))})`:s.b?`SURFACE_OF_LINEAR_EXTRUSION('',${curve(s,z0)},${add(`VECTOR('',${dir([0,0,1])},1.)`)})`:`PLANE('',${ax([...s.from,z0],[d[1]/l,-d[0]/l,0],[d[0]/l,d[1]/l,0])})`
    const bounds=[loop([oe(lo[i],true),oe(up[j],true),oe(hi[i],false),oe(up[i],false)],true)]
    if(!s.c&&!s.b)for(const q of bore?.pockets||[])if(Math.abs((q.at[0]-s.from[0])*d[1]-(q.at[1]-s.from[1])*d[0])<1e-6*l&&(q.at[0]-s.from[0])*d[0]+(q.at[1]-s.from[1])*d[1]>0&&(q.at[0]-s.to[0])*d[0]+(q.at[1]-s.to[1])*d[1]<0)bounds.push(pocket(q,[d[1]/l,-d[0]/l,0],F))
    F.push(face(bounds,add(surf),s.c?s.ccw:true))})
   top.push(loop(hi.map(e=>oe(e,true)),!w));bot.push(loop([...lo].reverse().map(e=>oe(e,false)),!w))})
  if(bore){top.push(loop([bore.top],false));bot.push(loop([bore.bottom],false))}
  F.push(face(top,add(`PLANE('',${ax([0,0,z1],[0,0,1],[1,0,0])})`),true),face(bot,add(`PLANE('',${ax([0,0,z0],[0,0,-1],[1,0,0])})`),true))
  return bore?null:{nm,item:solid(nm,F),volume:[outer,...holes].reduce((A,p)=>A+area(p),0)*(z1-z0)}}
 const app=add(`APPLICATION_CONTEXT('core data for automotive mechanical design processes')`)
 add(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${app})`)
 const pc=add(`PRODUCT_CONTEXT('',${app},'mechanical')`),dc=add(`PRODUCT_DEFINITION_CONTEXT('part definition',${app},'design')`)
 const mm=add(`(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))`),ra=add(`(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))`),sr=add(`(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())`)
 const un=add(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-06),${mm},'distance_accuracy_value','confusion accuracy')`)
 const ctx=add(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${un}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${mm},${ra},${sr}))REPRESENTATION_CONTEXT('Context','3D'))`)
 function product(id,label,rep){
  const p=add(`PRODUCT(${str(id)},${str(label)},'',(${pc}))`);add(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${p}))`)
  const def=add(`PRODUCT_DEFINITION('design','',${add(`PRODUCT_DEFINITION_FORMATION('','',${p})`)},${dc})`)
  add(`SHAPE_DEFINITION_REPRESENTATION(${add(`PRODUCT_DEFINITION_SHAPE('','',${def})`)},${rep})`);return def}
 const styled=[]
 function part(id,label,body,rgb){
  const o=ax([0,0,0],[0,0,1],[1,0,0]),rep=add(`ADVANCED_BREP_SHAPE_REPRESENTATION(${str(label)},(${o},${body.item}),${ctx})`)
  if(rgb){const f=add(`FILL_AREA_STYLE('',(${add(`FILL_AREA_STYLE_COLOUR('',${add(`COLOUR_RGB('',${rgb.map(n)})`)})`)}))`)
   styled.push(add(`STYLED_ITEM('',(${add(`PRESENTATION_STYLE_ASSIGNMENT((${add(`SURFACE_STYLE_USAGE(.BOTH.,${add(`SURFACE_SIDE_STYLE('',(${add(`SURFACE_STYLE_FILL_AREA(${f})`)}))`)})`)}))`)}),${body.item})`))}
  return {def:product(id,label,rep),rep,o,label}}
 // uses: [{part, at:[x,y,z], z:[..], x:[..], ref}]
 function assembly(id,label,uses){
  const o=ax([0,0,0],[0,0,1],[1,0,0]),P=uses.map(u=>ax(u.at||[0,0,0],u.z||[0,0,1],u.x||[1,0,0]))
  const rep=add(`SHAPE_REPRESENTATION(${str(label)},(${[o,...P]}),${ctx})`),def=product(id,label,rep)
  uses.forEach((u,i)=>{const ref=u.ref||u.part.label+':'+(i+1),na=add(`NEXT_ASSEMBLY_USAGE_OCCURRENCE(${str(id+'.'+(i+1))},${str(ref)},'',${def},${u.part.def},$)`),ds=add(`PRODUCT_DEFINITION_SHAPE('','',${na})`)
   const tr=add(`ITEM_DEFINED_TRANSFORMATION('','',${u.part.o},${P[i]})`),rr=add(`(REPRESENTATION_RELATIONSHIP('','',${u.part.rep},${rep})REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(${tr})SHAPE_REPRESENTATION_RELATIONSHIP())`)
   add(`CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(${rr},${ds})`)})
  return {def,rep,o,label}}
 function text(){if(styled.length)add(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',(${styled}),${ctx})`)
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION((${str(name)}),'2;1');\nFILE_NAME(${str(name+'.step')},'${stamp}',(''),(''),'Time Forge','Time Forge','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${L.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`}
 return {revolve,extrude,flanged,part,assembly,text}}
