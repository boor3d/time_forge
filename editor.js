// Editing panel and tools: part groups, undo and redo, saved versions, autosave, design checks, 3D picking.
const groups={},HISTORY=100;for(let k in GROUPS)(groups[GROUPS[k]]??=[]).push(k)
const PARTS=Object.keys(groups)
const store={get(k,f){try{return JSON.parse(localStorage.getItem('timeforge.'+k))??f}catch{return f}},set(k,v){try{localStorage.setItem('timeforge.'+k,JSON.stringify(v));return true}catch{return false}}}
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const viewer=()=>typeof v3==='undefined'?null:v3
let group='Case',hiddenParts=new Set(),redos=[],compare=null

// Keeps linked dimensions buildable. The case diameter leads and the others give way.
function settle(x){
 let y={...x},notes=[],cap=(k,v,why)=>{let [n,,lo,hi,c]=F[k];v=Math.min(hi,Math.max(lo,v));y[k]=+v.toFixed(2);notes.push(n+' held at '+y[k]+' mm: '+why)}
 if(y.aperture>y.D-6+1e-9)cap('aperture',y.D-6,'the bezel needs a 3 mm rim')
 if(y.L<y.D+5-1e-9)cap('L',y.D+5,'the lugs must clear the case')
 let widest=Math.floor((y.D-14)*2)/2;if(y.W>widest)cap('W',widest,'the lugs must stay on the case')
 return [y,notes]
}
// Fills settings that an older file does not have.
function complete(x){return x&&typeof x==='object'&&!Array.isArray(x)&&'D' in x?{...defaults,...x}:x}
const shown={
 backCenter:d=>d.back==='Solid',bezel:d=>!['Smooth','Fluted'].includes(d.bezelType),bezelColor:d=>shown.bezel(d)&&d.bezel==='Custom',bezelColor2:d=>d.bezelType==='GMT',
 dialColor:d=>d.dial==='Custom',dateDay:d=>d.date!=='None',magnifier:d=>d.date!=='None',accentColor:d=>d.accent==='Custom',gmtHour:d=>d.gmtHand==='On',
 secondHand:d=>d.subdials!=='Small seconds',strapColor:d=>['Rubber','Leather','NATO'].includes(d.band),stitchColor:d=>['Leather','NATO'].includes(d.band)}
const kind=k=>{let [,t,a]=F[k];return typeof t==='number'?'number':a?.type||'choice'}

function select(g,flash=true){
 group=g;controls();if(flash&&PARTS.includes(g))viewer()?.highlight(g)
}
function applyHidden(){viewer()?.hide([...hiddenParts]);controls()}
function controls(){
 let focus=document.activeElement?.id,solo=PARTS.length-hiddenParts.size===1&&!hiddenParts.has(group)
 $('groups').innerHTML=Object.keys(groups).map(g=>'<button data-g="'+g+'" aria-pressed="'+(g===group)+'" class="'+(g===group?'on':'')+(hiddenParts.has(g)?' off':'')+'">'+g+'</button>').join('')
 for(let b of $('groups').children)b.onclick=()=>select(b.dataset.g)
 $('partTools').innerHTML=(PARTS.includes(group)?'<button id=hidePart>'+(hiddenParts.has(group)?'Show':'Hide')+'</button><button id=soloPart>'+(solo?'Show all':'Only this')+'</button>':'')+'<button id=resetPart>Reset '+group.toLowerCase()+'</button>'
 if($('hidePart')){
  click('hidePart',()=>{hiddenParts.has(group)?hiddenParts.delete(group):hiddenParts.add(group);applyHidden()})
  click('soloPart',()=>{hiddenParts=new Set(solo?[]:PARTS.filter(g=>g!==group));applyHidden()})}
 click('resetPart',()=>change({...d,...Object.fromEntries(groups[group].map(k=>[k,defaults[k]]))}))
 $('params').innerHTML=groups[group].filter(k=>!shown[k]||shown[k](d)).map(k=>{
  let [n,t,a,b,c]=F[k],type=kind(k),v=esc(d[k]),at=' min="'+a+'" max="'+b+'" step="'+c+'" value="'+v+'"'
  return '<label>'+n+(type==='choice'?'<select id="p'+k+'">'+F[k].slice(2).map(y=>'<option '+(y===d[k]?'selected':'')+'>'+esc(y)+'</option>').join('')+'</select>'
   :type==='color'?'<input type=color id="p'+k+'" value="'+v+'">':type==='text'?'<input type=text id="p'+k+'" maxlength="'+a.max+'" value="'+v+'">'
   :'<input aria-label="'+n+'" id="r'+k+'" type=range '+at+'><input id="p'+k+'" type=number '+at+'>')+'</label>'}).join('')
 for(let k of groups[group]){
  let p=$('p'+k),r=$('r'+k),old;if(!p)continue
  p.onchange=()=>{let from=old||d,x={...d,[k]:r?+p.value:p.value};old=null;if(!valid(x)){controls();return $('msg').textContent='Check parameter bounds'}d=from;change(x)}
  let live=el=>()=>{old??=d;let v=r?+el.value:el.value;if(!valid({...d,[k]:v}))return;d=settle({...d,[k]:v})[0];if(r){p.value=d[k];r.value=d[k]}discard();draw()}
  if(r){r.oninput=live(r);r.onchange=()=>p.onchange()}
  else if(kind(k)==='color')p.oninput=live(p)}
 if(focus&&focus!==document.activeElement?.id)$(focus)?.focus()
 $('undo').disabled=!hist.length;$('redo').disabled=!redos.length
}

function luminance(hex){let n=parseInt(hex.slice(1),16),f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(n>>16)+.7152*f(n>>8&255)+.0722*f(n&255)}
function contrast(a,b){let [x,y]=[luminance(a),luminance(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)}
function checks(){
 let out=[],add=(g,t)=>out.push([g,t]),a=d.aperture/2,W=window.Watch
 if(d.minLen<=d.hourLen+5)add('Hands','The hour and minute hands are nearly the same length, so the time is hard to read.')
 if(a*d.minLen/100>a-.8)add('Hands','The minute hand is within 0.4 mm of the dial ring.')
 if(W&&contrast(d.lumeColor,W.dialHex(d))<2.5)add('Markers','The markers and hands have low contrast against this dial.')
 if(d.bezelType==='GMT'&&d.gmtHand==='Off')add('Hands','A GMT bezel needs a GMT hand to read the second time zone.')
 if(d.gmtHand==='On'&&d.bezelType!=='GMT')add('Bezel','The GMT hand has no 24-hour scale. Use the GMT bezel.')
 if(d.subdials==='Chronograph'&&d.pushers==='Off')add('Crown','A chronograph needs pushers to start and reset it.')
 if(d.subdials==='Chronograph'&&d.date==='4:30')add('Dial','The date window sits very close to two sub-dials.')
 if(d.subdials==='None'&&d.pushers==='On')add('Dial','The pushers have no chronograph sub-dials to control.')
 if(d.L>54||d.L-d.D>10)add('Case','The lugs reach '+((d.L-d.D)/2).toFixed(1)+' mm past the case, which wears large.')
 let fourth=d.center/d.thirdPin*d.third/d.fourthPin/60,escape=fourth*d.fourth/d.escapePin
 if(Math.abs(fourth-1)+Math.abs(escape-16)>1e-6)add('Movement','The gear ratios do not give a 4 Hz movement.')
 if(Math.abs((d.center+d.thirdPin)*.09-(d.third+d.fourthPin)*.085)>1e-6)add('Movement','The coaxial centre distances differ, so centre seconds will not line up.')
 return out
}
function report(){
 let list=checks()
 $('checks').innerHTML='<strong>'+(list.length?list.length+' design check'+(list.length>1?'s':'')+' to look at':'Design checks passed')+'</strong>'+list.map(([g,t])=>'<button data-g="'+g+'">'+g+': '+t+'</button>').join('')
 for(let b of $('checks').querySelectorAll('button'))b.onclick=()=>select(b.dataset.g)
}

const LOOK=Object.keys(groups).filter(g=>!['Movement','Engraving'].includes(g)).flatMap(g=>groups[g]).filter(k=>!['D','L','H','W','aperture','lugDrop','crownD','crownL','brandText','line1','line2','hour','minute','second','gmtHour','dateDay','wrist'].includes(k)&&kind(k)!=='text')
const PRESETS={
 Blackwater:{band:'Rubber'},
 Polar:{dial:'Frost',marker:'Baton',lumeColor:'#2a333d',handMetal:'Black'},
 Atlantic:{dial:'Atlantic',bezel:'Blue',accent:'Ice'},
 Traveller:{bezelType:'GMT',bezel:'Blue',bezelColor2:'#72283b',gmtHand:'On',date:"3 o'clock",magnifier:'On',band:'Jubilee',hands:'Mercedes'},
 Chronograph:{dial:'Frost',bezelType:'Tachymeter',subdials:'Chronograph',pushers:'On',guards:'Off',marker:'Baton',hands:'Baton',handMetal:'Black',lumeColor:'#2a333d',band:'Leather',strapColor:'#1b1a19',secondHand:'Plain',crystal:'Box'},
 Dress:{caseMetal:'Rose gold',caseFinish:'Polished',bezelType:'Smooth',dial:'Custom',dialColor:'#efe7d8',marker:'Roman',hands:'Leaf',handMetal:'Rose gold',lumeColor:'#5a3a26',secondHand:'None',guards:'Off',band:'Leather',strapColor:'#4a2c1c',crystal:'Domed',subdials:'Small seconds',back:'Solid'},
 Field:{caseMetal:'Titanium',caseFinish:'Blasted',bezelType:'Smooth',dial:'Forest',dialFinish:'Matte',marker:'Arabic',band:'NATO',strapColor:'#3b4232',stitchColor:'#8a8462',guards:'Off',accent:'Amber'}}
$('presets').innerHTML=Object.keys(PRESETS).map(n=>'<button>'+n+'</button>').join('')
for(let b of $('presets').children)b.onclick=()=>change({...d,...Object.fromEntries(LOOK.map(k=>[k,defaults[k]])),...PRESETS[b.textContent]})

// Undo and redo
function step(from,to){if(!from.length)return;to.push(d);change(from.pop(),false)}
click('undo',()=>step(hist,redos));click('redo',()=>step(redos,hist))
document.addEventListener('keydown',e=>{
 if(!(e.ctrlKey||e.metaKey)||e.altKey)return
 let t=e.target,typing=t.tagName==='TEXTAREA'||t.tagName==='INPUT'&&['text','number'].includes(t.type),k=e.key.toLowerCase()
 if(typing||k!=='z'&&k!=='y')return
 e.preventDefault();$(k==='y'||e.shiftKey?'redo':'undo').click()})

// Saved versions live in this browser. Save design still writes a file.
let versions=store.get('versions',[]).filter(v=>v&&typeof v.name==='string'&&valid(complete(v.d)))
const differs=x=>keys.filter(k=>x[k]!==d[k])
function keepVersions(){if(!store.set('versions',versions))$('msg').textContent='This browser could not store the version. Use Save design instead.';listVersions()}
function listVersions(){
 $('versionList').innerHTML=versions.map((v,i)=>'<div class=version>'+(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.thumb)?'<img alt="" src="'+v.thumb+'">':'')+'<span>'+esc(v.name)+'</span><button data-i='+i+' data-a=load>Load</button><button data-i='+i+' data-a=compare aria-pressed="'+(compare===v)+'">Compare</button><button data-i='+i+' data-a=remove aria-label="Delete '+esc(v.name)+'">✕</button></div>').join('')||'<p class=hint>No saved versions yet.</p>'
 for(let b of $('versionList').querySelectorAll('button'))b.onclick=()=>{
  let v=versions[b.dataset.i],a=b.dataset.a
  if(a==='load'){compare=null;change({...complete(v.d)})}
  if(a==='compare'){compare=compare===v?null:v}
  if(a==='remove'){if(b.textContent!=='Sure?')return b.textContent='Sure?';versions=versions.filter(x=>x!==v);if(compare===v)compare=null;return keepVersions()}
  listVersions();listDiff()}
 listDiff()
}
function listDiff(){
 if(!compare)return $('diff').textContent=''
 let x=complete(compare.d),k=differs(x)
 $('diff').textContent=k.length?compare.name+' → current\n'+k.map(k=>F[k][0]+': '+x[k]+' → '+d[k]).join('\n'):'Same as '+compare.name
}
click('keep',async()=>{
 let name=$('versionName').value.trim()||'Version '+(versions.length+1),thumb=''
 try{if(active){let i=new Image(),c=document.createElement('canvas');i.src=viewer().thumb();await i.decode();c.width=c.height=96;let s=Math.min(i.width,i.height),g=c.getContext('2d');g.fillStyle='#2c3842';g.fillRect(0,0,96,96);g.drawImage(i,(i.width-s)/2,(i.height-s)/2,s,s,0,0,96,96);thumb=c.toDataURL('image/jpeg',.8)}}catch{}
 versions=[{name,d:{...d},thumb},...versions].slice(0,60);$('versionName').value='';keepVersions()})
listVersions()

// Runs after every redraw
let saving
function edited(){report();listDiff();clearTimeout(saving);saving=setTimeout(()=>store.set('current',d),300)}
addEventListener('pagehide',()=>store.set('current',d))
{let last=complete(store.get('current',null));if(valid(last)&&differs(last).length){d=settle(last)[0];$('msg').textContent='Restored your last design. Reset starts over.'}}

// 3D tools
function hookViewer(){
 let v=viewer(),measuring=false
 v.on(g=>select(g),m=>$('msg').textContent=m?m.distance.toFixed(2)+' mm from '+m.from.toLowerCase()+' to '+m.to.toLowerCase()+'  (across '+m.x.toFixed(2)+', along '+m.y.toFixed(2)+', depth '+m.z.toFixed(2)+')':measuring?'Click a second point.':'')
 click('measure',()=>{measuring=!measuring;$('measure').className=measuring?'on':'';$('measure').setAttribute('aria-pressed',measuring);v.measure(measuring);$('msg').textContent=measuring?'Click two points on the watch.':''})
 $('cut').oninput=e=>v.cutaway(+e.target.value?28-e.target.value*.56:null)
}
const scadValues=d=>({D:d.D,L:d.L,W:d.W,H:d.H,aperture:d.aperture,crownD:d.crownD,crownL:d.crownL,crownA:window.Watch.CROWN[d.crownAt],guards:+(d.guards==='On'),pushers:+(d.pushers==='On')})
