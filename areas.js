// Draw a box on the watch and open a chat that can only edit the parts inside it.
{
const parts=['Case','Bezel','Crystal','Dial','Markers','Hands','Crown','Strap','Back','Engraving','Movement'],stageNow=()=>active?$('viewport'):$('art')
const svgns='http://www.w3.org/2000/svg',overlay=document.createElementNS(svgns,'svg')
overlay.id='areas';document.querySelector('article').append(overlay)
let picking=false,drag=null,areaCount=0
const areaChats=()=>chats.filter(c=>c.area)

// Parts at a point in the flat drawings, in drawing millimetres.
function partAt(x,y){
 let {D,L,W,H,aperture,crownD,crownL}=d,turn=Watch.CROWN[d.crownAt],r=D/2,a=aperture/2,w=W/2,R=Math.hypot(x,y),X=Math.abs(x),Y=Math.abs(y)
 if(mode===3)return X<27&&Y<27?'Movement':null
 if(mode===2){
 let side=turn===180?-x:x,s=WatchBuild.stack(d),z=-y
 if(side>r&&side<r+crownL+.2&&Math.abs(z-s.crownZ)<crownD/2)return 'Crown'
 if(X>r||z>s.top+1.2||z<-s.top)return null
 if(z<s.mid[0]&&(X>s.thread||z<s.back))return 'Back'
 if(X<a)return z>s.under?'Crystal':z>s.face+.5?'Hands':z>s.seat?'Dial':'Movement'
 return z>s.mid[1]&&X>a+1.2?'Bezel':'Case'}
 if(R<a){
 for(let [deg,len] of [[(d.hour%12+d.minute/60)*30,a*d.hourLen/100],[d.minute*6,a*d.minLen/100],...(d.secondHand==='None'?[]:[[d.second*6,a-1]])]){let t=deg*Math.PI/180,along=x*Math.sin(t)-y*Math.cos(t);if(along>-1&&along<len&&Math.abs(x*Math.cos(t)+y*Math.sin(t))<.7)return 'Hands'}
 return R>a-4.5&&R<a-1.4?'Markers':'Dial'}
 if(mode===1)return null
 if(R<r)return 'Bezel'
 let q=turn*Math.PI/180,cx=x*Math.cos(q)-y*Math.sin(q),cy=Math.abs(x*Math.sin(q)+y*Math.cos(q))
 if(cx>r-1&&cx<r+crownL&&cy<crownD/2||d.guards==='On'&&cx>0&&cx<r+2&&cy<crownD/2+4.4)return 'Crown'
 if(X<w)return Y<34?'Strap':null
 return X<w+3.5&&Y<L/2?'Case':null
}
function pick2([x0,y0,x1,y1],n=40){
 let counts={},hits=0
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){let g=partAt(x0+(x1-x0)*(i+.5)/n,y0+(y1-y0)*(j+.5)/n);if(g){counts[g]=(counts[g]||0)+1;hits++}}
 return hits?{counts,hits,pin:{mode,corners:[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]}}:null
}
function toMm(px,py){let q=new DOMPoint(px,py).matrixTransform($('art').getScreenCTM().inverse());return [q.x,q.y]}

// Overlay
function outline(chat){
 let pin=chat.area.pin,box=overlay.getBoundingClientRect()
 if(pin.mode===undefined){
 if(!active)return null
 let {points,facing}=v3.locate(pin);return {points:points.map(([x,y])=>[x*box.width,y*box.height]),facing}}
 if(active||pin.mode!==mode)return null
 let m=$('art').getScreenCTM();return {points:pin.corners.map(([x,y])=>{let q=new DOMPoint(x,y).matrixTransform(m);return [q.x-box.x,q.y-box.y]}),facing:true}
}
function shape(tag,attrs,text){let e=document.createElementNS(svgns,tag);for(let k in attrs)e.setAttribute(k,attrs[k]);if(text!==undefined)e.textContent=text;return e}
function placeAreas(){
 let s=stageNow()
 Object.assign(overlay.style,{left:s.offsetLeft+'px',top:s.offsetTop+'px',width:s.offsetWidth+'px',height:s.offsetHeight+'px'})
 if(!active){let b=s.getBoundingClientRect(),p=overlay.parentElement.getBoundingClientRect();Object.assign(overlay.style,{left:b.x-p.x+'px',top:b.y-p.y+'px',width:b.width+'px',height:b.height+'px'})}
 overlay.replaceChildren()
 for(let c of areaChats()){
 let o=outline(c);if(!o)continue
 let g=shape('g',{class:(c===chat?'on ':'')+(o.facing?'':'away')}),[x,y]=o.points.reduce((a,b)=>b[1]+b[0]<a[1]+a[0]?b:a)
 let tag=shape('g',{class:'tag',transform:'translate('+x+' '+y+')'})
 tag.append(shape('rect',{x:0,y:-20,width:22,height:20,rx:4}),shape('text',{x:11,y:-6,'text-anchor':'middle'},c.area.number))
 tag.onclick=()=>{showChat(true);openChat(c)}
 g.append(shape('polygon',{points:o.points.map(p=>p.join()).join(' ')}),tag);overlay.append(g)}
 if(drag){let [a,b,u,v]=drag;overlay.append(shape('rect',{class:'draft',x:Math.min(a,u),y:Math.min(b,v),width:Math.abs(u-a),height:Math.abs(v-b)}))}
}
function setPicking(on){
 picking=on;drag=null;overlay.classList.toggle('picking',on)
 for(let id of ['pickArea','addArea']){$(id).classList.toggle('on',on);$(id).setAttribute('aria-pressed',on)}
 $('pickArea').textContent=on?'Cancel':'Select area'
 $('msg').textContent=on?'Drag a box around the part of the watch you want to change.':''
 placeAreas()
}
const at=e=>{let b=overlay.getBoundingClientRect();return [Math.max(0,Math.min(b.width,e.clientX-b.x)),Math.max(0,Math.min(b.height,e.clientY-b.y))]}
overlay.onpointerdown=e=>{if(!picking||e.button)return;e.preventDefault();overlay.setPointerCapture(e.pointerId);let p=at(e);drag=[...p,...p]}
overlay.onpointermove=e=>{if(drag){drag.splice(2,2,...at(e));placeAreas()}}
overlay.onpointercancel=()=>{drag=null;placeAreas()}
overlay.onpointerup=()=>{
 if(!drag)return
 let [a,b,u,v]=drag,x0=Math.min(a,u),x1=Math.max(a,u),y0=Math.min(b,v),y1=Math.max(b,v),box=overlay.getBoundingClientRect(),found
 drag=null;placeAreas()
 if(x1-x0<8||y1-y0<8)return $('msg').textContent='Drag a larger box.'
 if(active)found=v3.pick([x0/box.width,y0/box.height,x1/box.width,y1/box.height])
 else found=pick2([...toMm(x0+box.x,y0+box.y),...toMm(x1+box.x,y1+box.y)])
 if(!found)return $('msg').textContent='No part of the watch is inside that box. Try again.'
 // Ignore slivers at the edges of the box. The part buttons in the chat can add them back.
 let ranked=Object.keys(found.counts).sort((p,q)=>found.counts[q]-found.counts[p])
 setPicking(false)
 let c=newChat({number:++areaCount,pin:found.pin,groups:engravable(ranked.filter((g,i)=>!i||found.counts[g]>=found.hits*.03))})
 openChat(c,false);showChat(true);$('q').focus({preventScroll:innerWidth>820})
}
addEventListener('keydown',e=>{if(e.key==='Escape'&&picking)setPicking(false)})

// These parts can carry engraving, so a chat about one of them can add it.
function engravable(list){return !list.includes('Engraving')&&list.some(g=>['Case','Crown','Dial','Back'].includes(g))?[...list,'Engraving']:list}
// Chat list
const areaName=a=>a.groups.length>3?a.groups.slice(0,2).join(', ')+' +'+(a.groups.length-2):a.groups.join(', ')||'No parts'
const areaFields=a=>keys.filter(k=>a.groups.includes(GROUPS[k]))
function showArea(c){
 let pin=c.area?.pin;if(!pin)return
 if(pin.mode!==undefined){if(active||mode!==pin.mode)$('tab'+pin.mode).click()}
 else{if(!active)choose.click();v3.revisit(pin)}
}
function openChat(c,move=true){selectChat(c);if(move)showArea(c);placeAreas()}
function renderChats(){
 $('chats').replaceChildren(...chats.map(c=>{
 let b=document.createElement('button');b.textContent=c.area?c.area.number+' · '+areaName(c.area):'Whole watch';b.className=c===chat?'on':'';b.setAttribute('aria-pressed',c===chat);b.onclick=()=>openChat(c);return b}))
 let a=chat.area;$('scope').hidden=!a
 $('q').placeholder=a?'What should change in this area?':'Try a 39.5 mm Atlantic dial on rubber. Keep the movement unchanged.'
 if(!a)return
 $('partList').replaceChildren(...parts.map(g=>{let b=document.createElement('button'),on=a.groups.includes(g);b.textContent=g;b.className=on?'on':'';b.disabled=!!waiting;b.setAttribute('aria-pressed',on);b.onclick=()=>{a.groups=on?a.groups.filter(x=>x!==g):[...a.groups,g];discard();renderChats()};return b}))
 let names=areaFields(a).map(k=>F[k][0])
 $('scopeText').title=names.join(', ');$('scopeText').textContent=names.length?'This chat can only change the parts marked below ('+names.length+' settings).':'Nothing in this area has an editable setting. Select another part to include it.'
 $('removeArea').disabled=!!waiting
}
click('pickArea',()=>setPicking(!picking));click('addArea',()=>setPicking(!picking))
click('removeArea',()=>{let c=chat;chats.splice(chats.indexOf(c),1);openChat(chats[0])})
if(v3)v3.onrender(()=>{if(active)placeAreas()})
new ResizeObserver(placeAreas).observe($('viewport'));new ResizeObserver(placeAreas).observe($('art'))
for(let b of $('tabs').querySelectorAll('button'))b.addEventListener('click',()=>{if(picking)setPicking(false);placeAreas()})
Object.assign(window,{renderChats,placeAreas})
renderChats();placeAreas()
}
