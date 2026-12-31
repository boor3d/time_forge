// What the chat model knows about the studio, and what it can do in it. New settings need nothing here:
// they come from fields.json and groups.json, and `shown` in editor.js says what each one depends on.
{
const at=(id,v)=>{let e=$(id),n=Number(v);if(v===''||!Number.isFinite(n))throw Error('"'+v+'" is not a number');e.value=Math.max(+e.min,Math.min(+e.max,n));e.dispatchEvent(new Event('input',{bubbles:true}))}
const named=(list,v)=>{let f=list.find(x=>x.toLowerCase()===String(v).trim().toLowerCase());if(!f)throw Error('there is no "'+v+'"');return f}
const several=v=>String(v).split(',').filter(x=>x.trim()).map(x=>named(PARTS,x))
const hide=list=>{hiddenParts=new Set(list);applyHidden()}
const views={Studio:'Studio',Front:'Front',Crown:'Crown',"9 o'clock side":null,Back:'Back',Exploded:'Layers'},drawings=['Front','Dial','Section','Gears']
const exports={'3D model GLB':'glb','Picture PNG':'shot','Drawing SVG':'svg','STEP assembly for a manufacturer':'step','Part drawings':'sheets','Parts list CSV':'bom','Case SCAD':'scad','Fit STL':'stl','Design file JSON':'save'}
const version=v=>versions.find(x=>x.name===named(versions.map(x=>x.name),v))
// `design` tools return a new design for the person to review. The others act straight away and are all harmless to repeat or reverse.
const TOOLS={
 preset:{about:'Start from a style preset. It replaces the look and keeps the sizes, texts and time shown. Your changes are added on top.',values:()=>Object.keys(PRESETS),design:v=>({...d,...Object.fromEntries(LOOK.map(k=>[k,defaults[k]])),...PRESETS[named(Object.keys(PRESETS),v)]})},
 reset_part:{about:'Return every setting of one part to its default.',values:()=>Object.keys(groups),design:v=>({...d,...Object.fromEntries(groups[named(Object.keys(groups),v)].map(k=>[k,defaults[k]]))})},
 reset_all:{about:'Return the whole watch to the default design.',design:()=>({...defaults})},
 load_version:{about:'Bring back a saved version.',values:()=>versions.map(v=>v.name),design:v=>complete(version(v).d)},
 save_version:{about:'Keep the current design as a named version, before any change you are proposing now.',value:'a name of up to 40 characters',run:v=>{$('versionName').value=String(v).slice(0,40);$('keep').click()}},
 undo:{about:'Undo the last applied change.',run:()=>{if($('undo').disabled)throw Error('there is nothing to undo');$('undo').click()}},
 redo:{about:'Redo the last undone change.',run:()=>{if($('redo').disabled)throw Error('there is nothing to redo');$('redo').click()}},
 view:{about:'Turn the 3D watch. Use it to show the place you changed. Crown looks at the side at 3 and Back at the caseback.',values:()=>Object.keys(views),run:v=>{v=named(Object.keys(views),v);if(!viewer())throw Error('3D is not available');if(!active)choose.click();if(views[v])$(views[v]).click();else viewer().view('Side')}},
 drawing:{about:'Open a flat drawing instead of the 3D view.',values:()=>drawings,run:v=>$('tab'+drawings.indexOf(named(drawings,v))).click()},
 step:{about:'Switch the side panel. Start has styles and saved designs, Design the settings, Check the problems and measurements, Export the files.',values:()=>['Start','Design','Check','Export'],run:v=>showStep(named(['Start','Design','Check','Export'],v).toLowerCase())},
 open_part:{about:'Open the settings of a part so the person can adjust them.',values:()=>Object.keys(groups),run:v=>select(named(Object.keys(groups),v))},
 hide_parts:{about:'Hide parts in the 3D view, for example to look at what is under them.',value:'part names separated by commas',run:v=>hide([...hiddenParts,...several(v)])},
 only_parts:{about:'Show only these parts in the 3D view.',value:'part names separated by commas',run:v=>{let keep=several(v);if(!keep.length)throw Error('no part was named');hide(PARTS.filter(g=>!keep.includes(g)))}},
 show_all_parts:{about:'Show every part again.',run:()=>hide([])},
 light:{about:'Turn the studio light around the watch.',value:'0 to 360 degrees',run:v=>at('light',v)},
 explode:{about:'Pull the layers of the watch apart.',value:'0 closed to 100 fully apart',run:v=>at('spread',v)},
 cutaway:{about:'Cut the watch open to show the inside.',value:'0 whole to 100 fully cut',run:v=>at('cut',v)},
 export:{about:'Download a file. Only when the person asks for one.',values:()=>Object.keys(exports),run:v=>$(exports[named(Object.keys(exports),v)]).click()}}

// The choices that would make a hidden setting take effect, found by trying them.
const choices=keys.filter(k=>kind(k)==='choice')
function needs(k,x){
 let options=[]
 for(let c of choices){let on=F[c].slice(2).filter((o,i,all)=>all.indexOf(o)===i&&o!==x[c]&&shown[k]({...x,[c]:o}));if(on.length)options.push(F[c][0]+' ('+c+') = '+on.join(' or '))}
 return options.length?'Only shows when '+options.join(', or '):'Only shows when more than one other setting changes'}
const idle=x=>Object.keys(shown).filter(k=>k in F&&!shown[k](x))

const Assistant={
 // An area chat can move the view but never change parts outside its area.
 tools:area=>Object.entries(TOOLS).filter(([,t])=>!area||!t.design).map(([name,t])=>({name,about:t.about,value:t.values?t.values():t.value||'leave empty'})),
 // What the person is looking at right now.
 state(area){
  let state={size:$('stats').textContent,designChecks:checks().map(([g,t])=>g+': '+t),noEffectNow:Object.fromEntries(idle(d).map(k=>[k,needs(k,d)])),
   view:active?'3D studio':drawings[mode]+' drawing',openPart:group,hiddenParts:[...hiddenParts],savedVersions:versions.map(v=>v.name).slice(0,20),light:+$('light').value,explode:+$('spread').value,cutaway:+$('cut').value}
  if(area)state.boxDrawnOn=area.pin.mode===undefined?'the 3D watch':drawings[area.pin.mode]+' drawing'
  return state},
 // Works out the design a reply leads to, and what in it would not do what the model expects.
 plan(reply,sent){
  let base={...d},problems=[...reply.problems||[]]
  for(let {name,value} of reply.actions){let t=TOOLS[name];if(t?.design)try{base=t.design(value)}catch(e){problems.push(name+': '+e.message+'.')}}
  let wanted={...base,...reply.changes}
  if(!valid(wanted))return {diff:{},problems:[...problems,'The result was not a valid design.'],notes:[]}
  let [design,notes]=settle(wanted),hidden=idle(design)
  for(let k in reply.changes)if(hidden.includes(k)&&reply.changes[k]!==sent[k])problems.push(F[k][0]+' ('+k+') will not be visible. '+needs(k,design)+'.')
  for(let k of hidden)if(kind(k)==='text'&&design[k]&&(!shown[k]||shown[k](d))&&!(k in reply.changes))problems.push('This hides '+F[k][0]+' "'+design[k]+'". '+needs(k,design)+'.')
  return {diff:Object.fromEntries(keys.filter(k=>design[k]!==d[k]).map(k=>[k,design[k]])),problems,notes}},
 // Runs the actions that do not touch the design. Returns what was done, in words.
 run(actions){
  return actions.filter(a=>!TOOLS[a.name]?.design).map(({name,value})=>{
   let label=name.replaceAll('_',' ')+(value?' '+value:'')
   try{if(!TOOLS[name])throw Error('unknown action');TOOLS[name].run(value);return '✓ '+label}catch(e){return '✕ '+label+': '+e.message}})}}
window.Assistant=Assistant
}
