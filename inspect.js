// Inspection tools for the 3D view: pick a part, hide or isolate parts, cut the watch open, measure between two points.
import * as T from 'three'
export function inspector({renderer,scene,camera,controls,render,parts}){
 const el=renderer.domElement,ray=new T.Raycaster(),overlay=new T.Group(),marks=new T.Group(),plane=new T.Plane(new T.Vector3(-1,0,0),0)
 const teal=new T.MeshBasicMaterial({color:0x7df0d0,transparent:true,opacity:.38,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
 let root,hidden=new Set(),cut=false,measuring=false,points=[],onPick=()=>{},onMeasure=()=>{},timer,down
 scene.add(overlay,marks);renderer.localClippingEnabled=true
 const each=f=>root?.traverse(o=>{if(o.isMesh)f(o)})
 function show(){each(o=>o.visible=!hidden.has(o.userData.group))}
 // Planes sit on the materials, not the renderer, so the removed half stops casting shadows too.
 function sides(){each(o=>{for(let m of [o.material].flat()){m.userData.side??=m.side;m.side=cut?T.DoubleSide:m.userData.side;m.clippingPlanes=cut?[plane]:null;m.clipShadows=true;m.needsUpdate=true}})}
 const removed=p=>cut&&plane.distanceToPoint(p)<0
 function hit(e){
  let b=el.getBoundingClientRect();camera.updateMatrixWorld();root.updateMatrixWorld(true)
  ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera)
  // Glass is see-through, so clicks pass to the part behind it.
  return ray.intersectObject(root,true).find(h=>h.object.visible&&(h.object.userData.solid||!h.object.material.transparent)&&!removed(h.point))
 }
 function clear(){clearTimeout(timer);overlay.clear();render()}
 function highlight(group){
  clear();if(!root)return
  root.updateMatrixWorld(true)
  each(o=>{if(o.userData.group===group&&o.visible){let c=new T.Mesh(o.geometry,teal);c.matrixAutoUpdate=false;c.matrix.copy(o.matrixWorld);overlay.add(c)}})
  render();timer=setTimeout(clear,700)
 }
 function drop(){for(let o of [...marks.children]){o.geometry.dispose();o.material.dispose()}marks.clear();points=[]}
 function mark(e){
  let h=hit(e);if(!h)return
  if(points.length===2)drop()
  // Undo the exploded offset so the reading is always the assembled distance.
  let layer=h.object;while(layer&&!parts().includes(layer))layer=layer.parent
  let real=h.point.clone();if(layer)real.z-=layer.position.z
  points.push({at:h.point,real,group:h.object.userData.group})
  let line={depthTest:false,transparent:true},dot=new T.Mesh(new T.SphereGeometry(.35,16,12),new T.MeshBasicMaterial({color:0xffc46b,...line}));dot.position.copy(h.point);dot.renderOrder=9;marks.add(dot)
  if(points.length===2){
   let l=new T.Line(new T.BufferGeometry().setFromPoints(points.map(p=>p.at)),new T.LineBasicMaterial({color:0xffc46b,...line}));l.renderOrder=9;marks.add(l)
   let [p,q]=points,v=q.real.clone().sub(p.real);onMeasure({distance:v.length(),x:Math.abs(v.x),y:Math.abs(v.y),z:Math.abs(v.z),from:p.group,to:q.group})
  }else onMeasure(null)
  render()
 }
 el.addEventListener('pointerdown',e=>down=e.isPrimary&&e.button===0?[e.clientX,e.clientY]:null)
 el.addEventListener('pointerup',e=>{
  let d=down;down=null
  if(!d||!root||!controls.enabled||Math.hypot(e.clientX-d[0],e.clientY-d[1])>4)return
  if(measuring)return mark(e)
  let h=hit(e);if(h)onPick(h.object.userData.group)
 })
 return {
  clear,highlight,removed,
  // True when no part is hidden and the watch is not cut open.
  whole:()=>!cut&&!hidden.size,
  refresh(r){root=r;clearTimeout(timer);overlay.clear();drop();show();if(cut)sides()},
  moved(){overlay.clear();if(points.length){drop();onMeasure(null)}},
  hide(names){hidden=new Set(names);show();clear()},
  // x is the last visible position from the crown side, in mm. null closes the watch.
  cutaway(x){let was=cut;cut=x!==null;plane.constant=x??0;if(was!==cut)sides();render()},
  measure(on){measuring=on;drop();render()},
  on(pick,measure){onPick=pick;onMeasure=measure}
 }
}
