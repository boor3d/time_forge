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
 if(y.L<y.D+6.5-1e-9)cap('L',y.D+6.5,'the spring bars must clear the case')
 let widest=Math.floor((y.D-14)*2)/2;if(y.W>widest)cap('W',widest,'the lugs must stay on the case')
 return [y,notes]
}
// Fills settings that an older file does not have.
function complete(x){return x&&typeof x==='object'&&!Array.isArray(x)&&'D' in x?{...defaults,...x}:x}
const shown={
 backCenter:d=>d.back==='Solid',bezel:d=>!['Smooth','Fluted'].includes(d.bezelType),bezelColor:d=>shown.bezel(d)&&d.bezel==='Custom',bezelColor2:d=>d.bezelType==='GMT',
 dialColor:d=>d.dial==='Custom',dateDay:d=>d.date!=='None',magnifier:d=>d.date!=='None',accentColor:d=>d.accent==='Custom',gmtHour:d=>d.gmtHand==='On',
 secondHand:d=>d.subdials!=='Small seconds',...Object.fromEntries(['barrel','centerPin','center','thirdPin','third','fourthPin','fourth','escapePin','turns','amplitude','balanceI','lift'].map(k=>[k,d=>d.calibre==='Own design'])),
 rotorMetal:d=>['Openworked','Solid'].includes(d.rotor)||d.rotor==='Standard'&&d.calibre==='Own design',
 strapColor:d=>['Rubber','Leather','NATO'].includes(d.band),stitchColor:d=>['Leather','NATO'].includes(d.band)}
const kind=k=>{let [,t,a]=F[k];return typeof t==='number'?'number':a?.type||'choice'}

// Steps on the right and the chat on the left.
function showStep(name){for(let b of $('steps').children){let on=b.dataset.step===name;b.classList.toggle('on',on);b.setAttribute('aria-current',on?'step':'false');$('step-'+b.dataset.step).hidden=!on}$('steps').parentElement.scrollTop=0}
for(let b of $('steps').children)b.onclick=()=>showStep(b.dataset.step)
function showChat(on){$('chatPanel').hidden=!on;document.querySelector('main').classList.toggle('chatting',on);$('chatToggle').classList.toggle('on',on);$('chatToggle').setAttribute('aria-expanded',on)}
click('chatToggle',()=>{let on=$('chatPanel').hidden;showChat(on);store.set('chatOpen',on)})
showChat(innerWidth>=1200&&store.get('chatOpen',true))

// layout.json puts parts in families and settings under headings. Anything it does not list goes last.
const families=Object.entries(LAYOUT.families).map(([n,g])=>[n,g.filter(x=>PARTS.includes(x))]);families.push(['Other',PARTS.filter(g=>!families.some(([,l])=>l.includes(g)))])
const sectionOf={};for(let n in LAYOUT.sections)for(let k of LAYOUT.sections[n])sectionOf[k]=n
function sections(g){
 let out=[...Object.keys(LAYOUT.sections),'More'].map(n=>[n,groups[g].filter(k=>(sectionOf[k]||'More')===n&&(!shown[k]||shown[k](d)))])
 return out.filter(([,l])=>l.length)
}
function select(g,flash=true){
 // On narrow windows an open chat covers the steps.
 if(innerWidth<1200&&innerWidth>820)showChat(false)
 group=g;showStep('design');controls();if(flash&&PARTS.includes(g))viewer()?.highlight(g)
}
const active3=()=>typeof active!=='undefined'&&active
// Hidden, exploded or cut parts are easy to forget, and exports follow what is shown.
function shownState(){
 let n=hiddenParts.size,odd=[n&&n+' hidden part'+(n>1?'s':''),+$('spread').value&&'an exploded view',+$('cut').value&&'a cutaway',$('bandLength').className==='on'&&'a shortened bracelet',$('night').className==='on'&&'the lights out'].filter(Boolean)
 $('hiddenNote').hidden=!n;$('hiddenNote').textContent=n+' part'+(n>1?'s':'')+' hidden · Show all';click('hiddenNote',()=>{hiddenParts.clear();applyHidden()})
 $('asShown').hidden=!odd.length;if(!odd.length)return
 let list=odd.length>1?odd.slice(0,-1).join(', ')+' and '+odd.at(-1):odd[0]
 $('asShown').innerHTML='Exports as shown, with '+list+'. <button id=showWhole>Show whole watch</button>'
 click('showWhole',()=>{hiddenParts.clear();$('cut').value=0;$('cut').oninput?.({target:$('cut')});for(let id of ['bandLength','night'])if($(id).className==='on')$(id).click();$('Studio').click();applyHidden()})
}
function applyHidden(){viewer()?.hide([...hiddenParts]);controls()}
function controls(){
 let focus=document.activeElement?.id,solo=PARTS.length-hiddenParts.size===1&&!hiddenParts.has(group)
 $('partName').textContent=group
 $('groups').innerHTML=families.filter(([,l])=>l.length).map(([n,l])=>'<div class=family><span class=lead>'+n+'</span><div class=row>'+l.map(g=>'<button data-g="'+g+'" aria-pressed="'+(g===group)+'" class="'+(g===group?'on':'')+(hiddenParts.has(g)?' off':'')+'">'+g+'</button>').join('')+'</div></div>').join('')
 for(let b of $('groups').querySelectorAll('button'))b.onclick=()=>select(b.dataset.g)
 $('partTools').innerHTML=(PARTS.includes(group)?'<button id=hidePart>'+(hiddenParts.has(group)?'Show':'Hide')+'</button><button id=soloPart>'+(solo?'Show all':'Only this')+'</button>':'')+'<button id=resetPart>Reset</button>'+(group==='Movement'&&(active3()||mode!==3)?'<button id=showGears>Gear drawing</button>':'')
 if($('showGears'))click('showGears',()=>$('tab3').click())
 shownState()
 if($('hidePart')){
  click('hidePart',()=>{hiddenParts.has(group)?hiddenParts.delete(group):hiddenParts.add(group);applyHidden()})
  click('soloPart',()=>{hiddenParts=new Set(solo?[]:PARTS.filter(g=>g!==group));applyHidden()})}
 click('resetPart',()=>change({...d,...Object.fromEntries(groups[group].map(k=>[k,defaults[k]]))}))
 let parts=sections(group);$('params').innerHTML=parts.map(([n,l])=>(parts.length>1?'<h4>'+n+'</h4>':'')+l.map(k=>{
  let [n,t,a,b,c]=F[k],type=kind(k),v=esc(d[k]),at=' min="'+a+'" max="'+b+'" step="'+c+'" value="'+v+'"'
  return '<label>'+n+(type==='choice'?'<select id="p'+k+'">'+F[k].slice(2).map(y=>'<option '+(y===d[k]?'selected':'')+'>'+esc(y)+'</option>').join('')+'</select>'
   :type==='color'?'<input type=color id="p'+k+'" value="'+v+'">':type==='text'?'<input type=text id="p'+k+'" maxlength="'+a.max+'" value="'+v+'">'
   :'<input aria-label="'+n+'" id="r'+k+'" type=range '+at+'><input id="p'+k+'" type=number '+at+'>')+'</label>'}).join('')).join('')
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
function checks(x=d){
 let d=x
 let out=[],add=(g,t)=>out.push([g,t]),a=d.aperture/2,W=window.Watch
 if(d.minLen<=d.hourLen+5)add('Hands','The hour and minute hands are nearly the same length, so the time is hard to read.')
 if(d.minLen>95.5)add('Hands','The minute hand reaches past the minute track. Aim for 92 to 95%.')
 if(d.minLen<88&&d.track!=='None')add('Hands','The minute hand stops short of the minute track. Aim for 92 to 95%.')
 if(W&&contrast(d.lumeColor,W.dialHex(d))<2.5)add('Markers','The markers and hands have low contrast against this dial.')
 if(d.bezelType==='GMT'&&d.gmtHand==='Off')add('Hands','A GMT bezel needs a GMT hand to read the second time zone.')
 if(d.gmtHand==='On'&&d.bezelType!=='GMT')add('Bezel','The GMT hand has no 24-hour scale. Use the GMT bezel.')
 if(d.subdials==='Chronograph'&&d.pushers==='Off')add('Crown','A chronograph needs pushers to start and reset it.')
 if(d.subdials==='Chronograph'&&d.date==="3 o'clock"||d.subdials!=='None'&&d.date==="6 o'clock")add('Dial','The date window overlaps a sub-dial. Move the date to 4:30.')
 if(d.subdials==='None'&&d.pushers==='On')add('Dial','The pushers have no chronograph sub-dials to control.')
 if(d.L>54||d.L-d.D>10)add('Case','The lugs reach '+((d.L-d.D)/2).toFixed(1)+' mm past the case, which wears large.')
 if(window.WatchBuild)out.push(...WatchBuild.checks(d))
 return out
}
function gears(){
 if(!window.WatchBuild)return []
 let m=WatchBuild.stack(d).movement
 if(!m.own)return [['Movement',d.calibre],['Movement size','Ø '+m.fit+' × '+m.height+' mm'],['Beat rate',m.vph+' per hour'],['Power reserve',[...new Set(m.reserve)].join(' to ')+' hours (from the maker)'],['Ask the maker to confirm',m.confirm.join(', ')]]
 let f=WatchBuild.performance(d)
 return [['Seconds hand',f.seconds.toFixed(3)+' rpm (target 1)'],['Beat rate',f.vph.toFixed(0)+' per hour, '+f.hz.toFixed(1)+' Hz'],['Power reserve',Math.min(f.geared,f.energy).toFixed(0)+' hours (estimate)'],['Mainspring',f.strip.toFixed(3)+' mm thick, '+f.torque.toFixed(1)+' N·mm'],['Hairspring stiffness',(f.stiffness*1e7).toFixed(2)+' × 10⁻⁷ N·m']]
}
function build(){
 if(!window.WatchBuild)return []
 let s=WatchBuild.stack(d)
 return [['Crystal needed for '+d.depth+' m',WatchBuild.crystalNeed(d).toFixed(2)+' mm'],['Space behind the rotor',s.room.toFixed(2)+' mm'],['Watch head weight','about '+WatchBuild.headMass(d).toFixed(0)+' g, without '+(s.movement.own?'plates and bridges':'the movement')],...(WatchBuild.bandMass(d)?[['Bracelet weight','about '+WatchBuild.bandMass(d).toFixed(0)+' g']]:[]),...WatchBuild.stacks(d).map(q=>[q.name,q.nominal.toFixed(2)+' mm, '+q.worst.toFixed(2)+' mm if every tolerance is at its worst'])]
}
function report(){
 let list=checks(),lines=l=>l.map(([n,v])=>n+': '+v).join('\n')
 $('stats').textContent=lines([['Case',d.D+' × '+d.H+' mm'],['Lug to lug',d.L+' mm'],['Rim around the crystal',((d.D-d.aperture)/2).toFixed(2)+' mm'],['Strap',d.W+' mm'],...build(),...gears()])
 $('checkCount').hidden=!list.length;$('checkCount').textContent=list.length
 $('partNotes').innerHTML=list.filter(([g])=>g===group).map(([,t])=>'<p>'+t+'</p>').join('')+(group==='Movement'&&d.calibre!=='Own design'?'<p class=hint>'+(d.calibre==='Sellita SW200-1'?'The view through the back follows Sellita\'s own drawings of the SW200-1. It is a picture, not CAD data.':'The view through the back borrows the layout of the SW200-1 at the size of this movement, so it will look different in reality.')+'</p>':'')+(group==='Movement'?'<p class=hint style="white-space:pre-line">'+lines(gears())+'</p>':'')
 $('checks').innerHTML='<strong>'+(list.length?list.length+' design check'+(list.length>1?'s':'')+' to look at':'All checks passed')+'</strong>'+list.map(([g,t])=>'<button data-g="'+g+'">'+g+': '+t+'</button>').join('')
 for(let b of $('checks').querySelectorAll('button'))b.onclick=()=>select(b.dataset.g)
 markPreset()
}

const LOOK=Object.keys(groups).filter(g=>!['Movement','Engraving'].includes(g)).flatMap(g=>groups[g]).filter(k=>!['D','L','H','W','aperture','depth','crystalT','backT','lugDrop','crownD','crownL','brandText','line1','line2','hour','minute','second','gmtHour','dateDay','wrist'].includes(k)&&kind(k)!=='text').concat('calibre')
const PRESETS={
 Blackwater:{band:'Rubber'},
 Polar:{dial:'Frost',marker:'Baton',lumeColor:'#2a333d',handMetal:'Black'},
 Atlantic:{dial:'Atlantic',bezel:'Blue',accent:'Ice'},
 Traveller:{bezelType:'GMT',bezel:'Blue',bezelColor2:'#72283b',gmtHand:'On',calibre:'Sellita SW330-2 GMT',date:"3 o'clock",magnifier:'On',band:'Jubilee',hands:'Mercedes'},
 Chronograph:{dial:'Frost',bezelType:'Tachymeter',subdials:'Chronograph',pushers:'On',guards:'Off',marker:'Baton',hands:'Baton',handMetal:'Black',lumeColor:'#2a333d',band:'Leather',strapColor:'#1b1a19',secondHand:'Plain',crystal:'Box',calibre:'Sellita SW510 chronograph'},
 Dress:{caseMetal:'Rose gold',caseFinish:'Polished',bezelType:'Smooth',dial:'Custom',dialColor:'#efe7d8',marker:'Roman',hands:'Leaf',handMetal:'Rose gold',lumeColor:'#5a3a26',secondHand:'None',guards:'Off',band:'Leather',strapColor:'#4a2c1c',crystal:'Domed',subdials:'Small seconds',back:'Solid',calibre:'Sellita SW260-1 small seconds'},
 Field:{caseMetal:'Titanium',caseFinish:'Blasted',bezelType:'Smooth',dial:'Forest',dialFinish:'Matte',marker:'Arabic',band:'NATO',strapColor:'#3b4232',stitchColor:'#8a8462',guards:'Off',accent:'Amber'}}
const ABOUT={Blackwater:'Black diver on rubber',Polar:'White diver, black hands',Atlantic:'Blue diver on steel',Traveller:'GMT with a date',Chronograph:'White dial, thicker case',Dress:'Rose gold, Roman numerals',Field:'Green dial on NATO'}
// A style keeps the sizes, except that a thicker movement raises the case until it fits.
const styled=n=>raised({...d,...Object.fromEntries(LOOK.map(k=>[k,defaults[k]])),...PRESETS[n]})
function raised(x){
 if(!window.WatchBuild)return x
 let need=.35-WatchBuild.stack(x).room;return need>1e-6?{...x,H:Math.min(F.H[3],+(Math.ceil((x.H+need)/F.H[4]-1e-6)*F.H[4]).toFixed(2))}:x}
$('presets').innerHTML=Object.keys(PRESETS).map(n=>'<button data-n="'+n+'">'+n+'<small>'+(ABOUT[n]||'')+'</small></button>').join('')
for(let b of $('presets').children)b.onclick=()=>change(styled(b.dataset.n))
function markPreset(){for(let b of $('presets').children){let on=!differs(styled(b.dataset.n)).length;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}}

// Undo and redo
function step(from,to){if(!from.length)return;to.push(d);change(from.pop(),false)}
click('undo',()=>step(hist,redos));click('redo',()=>step(redos,hist))
document.addEventListener('keydown',e=>{
 if(!(e.ctrlKey||e.metaKey)||e.altKey)return
 let t=e.target,typing=t.tagName==='TEXTAREA'||t.tagName==='INPUT'&&['text','number'].includes(t.type),k=e.key.toLowerCase()
 if(k==='s'){e.preventDefault();return $('quickSave').click()}
 if(typing||k!=='z'&&k!=='y')return
 e.preventDefault();$(k==='y'||e.shiftKey?'redo':'undo').click()})

// Saved versions live in this browser. Save design still writes a file.
let versions=store.get('versions',[]).filter(v=>v&&typeof v.name==='string'&&valid(complete(v.d)))
const differs=x=>keys.filter(k=>x[k]!==d[k])
function keepVersions(){if(!store.set('versions',versions))$('msg').textContent='This browser could not store the design. Download it from Export instead.';listVersions()}
function listVersions(){
 $('versionList').innerHTML=versions.map((v,i)=>'<div class=version>'+(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.thumb)?'<img alt="" src="'+v.thumb+'">':'')+'<span>'+esc(v.name)+'</span><button data-i='+i+' data-a=load>Load</button><button data-i='+i+' data-a=compare aria-pressed="'+(compare===v)+'">Compare</button><button data-i='+i+' data-a=remove aria-label="Delete '+esc(v.name)+'">✕</button></div>').join('')||'<p class=hint>Nothing saved yet.</p>'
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
 let name=$('versionName').value.trim()||'Design '+(versions.length+1),thumb=''
 try{if(active){let i=new Image(),c=document.createElement('canvas');i.src=viewer().thumb();await i.decode();c.width=c.height=96;let s=Math.min(i.width,i.height),g=c.getContext('2d');g.fillStyle='#2c3842';g.fillRect(0,0,96,96);g.drawImage(i,(i.width-s)/2,(i.height-s)/2,s,s,0,0,96,96);thumb=c.toDataURL('image/jpeg',.8)}}catch{}
 versions=[{name,d:{...d},thumb},...versions].slice(0,60);$('versionName').value='';$('msg').textContent='Saved as '+name+'. Find it under Start.';keepVersions()})
click('quickSave',()=>$('keep').click())
listVersions()

// Runs after every redraw
let saving
function edited(){report();listDiff();clearTimeout(saving);saving=setTimeout(()=>store.set('current',d),300)}
addEventListener('pagehide',()=>store.set('current',d))
{let last=complete(store.get('current',null));if(valid(last)&&differs(last).length){d=settle(last)[0];$('msg').textContent='Restored your last design.';showStep('design')}else showStep('start')}

// 3D tools
function hookViewer(){
 let v=viewer(),measuring=false
 v.on(g=>select(g),m=>$('msg').textContent=m?m.distance.toFixed(2)+' mm from '+m.from.toLowerCase()+' to '+m.to.toLowerCase()+'  (across '+m.x.toFixed(2)+', along '+m.y.toFixed(2)+', depth '+m.z.toFixed(2)+')':measuring?'Click a second point.':'')
 click('measure',()=>{measuring=!measuring;$('measure').className=measuring?'on':'';$('measure').setAttribute('aria-pressed',measuring);v.measure(measuring);$('msg').textContent=measuring?'Click two points on the watch.':''})
 $('cut').oninput=e=>{v.cutaway(+e.target.value?28-e.target.value*.56:null);shownState()}
}
const scadValues=d=>({crownZ:+(window.WatchBuild?WatchBuild.stack(d).crownZ+d.H/2:d.H-d.crystalT-4.2).toFixed(2),D:d.D,L:d.L,W:d.W,H:d.H,aperture:d.aperture,crownD:d.crownD,crownL:d.crownL,crownA:window.Watch.CROWN[d.crownAt],guards:+(d.guards==='On'),pushers:+(d.pushers==='On')})
