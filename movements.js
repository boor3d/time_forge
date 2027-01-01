// Movements the watch can be built around. Sizes in mm, from makers' published documents where they could be read.
// fit: casing diameter, over: largest diameter, stem: crown axis below the dial seat, bores: hour, minute, seconds hand holes,
// hole: dial centre hole, date: date centre from the middle, window: date opening.
// feet: dial feet centres seen from the front with the crown at 3 o'clock, x right and y up. foot: their diameter, footL: length.
// The SW200-1 feet are from Sellita's drawing. The others come from the open dial_generator project
// (github.com/ghthbl/dial_generator), whose y axis points down, so their signs are turned here.
// posts: tops of the hour, minute and seconds posts above the dial seat. shape: outline of the movement as [radius, depth below the dial seat].
// confirm: figures that need the maker's own drawing before anything is ordered.
export const MOVEMENTS={
 'Sellita SW200-1':{fit:25.6,over:26,height:4.6,stem:1.8,bores:[1.5,.9,.25],hole:2,date:10.2,window:[2.7,2],has:['Date'],feet:[[11.6,3.78],[-11.6,-3.78]],foot:.75,footL:2.4,posts:[.95,1.35,1.75],shape:[[0,4.6],[9.8,4.6],[12.8,3.5],[12.8,1.2],[13,1.2],[13,.8],[12.8,.8],[12.8,0],[0,0]],vph:28800,reserve:[38,41],lift:50,maker:'Sellita, Switzerland',swiss:true,source:'Sellita technical documentation SW200-1, revision 07 (2 September 2024), drawings on pages 19, 21, 23 and 25',confirm:['that revision 07 is still current','hand fitting height 2 (standard)']},
 'Sellita SW330-2 GMT':{fit:25.6,over:26.2,height:4.1,stem:1.6,bores:[1.5,.9,.25],gmt:1.8,hole:2.3,date:10.2,window:[2.7,2],has:['Date','GMT'],feet:[[11.6,3.78],[-11.6,-3.78]],foot:.75,posts:[1.05,1.45,1.85],vph:28800,reserve:[50,56],lift:51,maker:'Sellita, Switzerland',swiss:true,source:'Sellita technical documentation SW330-2',confirm:['crown axis height','date position and window size','dial feet positions','hand post heights, with a GMT hand that clears the markers']},
 'Sellita SW260-1 small seconds':{fit:25.6,over:26,height:5.6,stem:1.8,bores:[1.5,.9,.25],hole:2,date:10.2,window:[2.7,2],has:['Date','Small seconds'],sub:[6.4],vph:28800,reserve:[38,41],lift:50,maker:'Sellita, Switzerland',swiss:true,source:'Grail Watch Reference (small seconds position)',confirm:['every size, no maker drawing was available']},
 'Sellita SW510 chronograph':{fit:30,over:30.4,height:7.9,stem:3,bores:[2,1.2,.25],hole:2.6,posts:[1.65,2.2,2.64],date:11.5,window:[2.7,2],has:['Date','Chronograph'],vph:28800,reserve:[48,56],lift:49,maker:'Sellita, Switzerland',swiss:true,source:'Sellita technical documentation SW510 (diameter, height, hand holes)',confirm:['hand post heights','crown axis height','pusher positions','sub-dial positions','date position','dial centre hole','power reserve']},
 'Miyota 9015':{fit:25.6,over:26,height:4.1,stem:1.53,bores:[1.52,1,.17],hole:2,date:10.2,window:[2.7,2],has:['Date'],feet:[[-11.6,-3.76],[11.85,2.83]],foot:.7,vph:28800,reserve:[42,42],lift:51,maker:'Miyota, Japan',source:'Miyota frame drawing 901500C0, quoted by Watch Design Lab',confirm:['hand post heights','hand hole sizes','dial feet positions']},
 'Seiko NH35':{fit:29.36,over:29.36,height:5.32,stem:1.92,bores:[1.5,.88,.198],hole:2.05,date:10.55,window:[2.9,2],has:['Date'],feet:[[9.672,8.667],[-9.466,-8.93]],foot:.64,vph:21600,reserve:[41,41],lift:53,maker:'TMI (Seiko), Japan',source:'TMI NH35A drawing (16 November 2022), quoted by Watch Design Lab',confirm:['hand post heights','dial feet positions']},
 'Own design':{fit:25.4,over:25.4,height:4.2,stem:2,bores:[1.5,.9,.25],hole:2.2,date:11.2,window:[2.6,2],has:['Date','GMT','Small seconds','Chronograph'],own:true,maker:'Own design',source:'caliber.js',confirm:['everything: this movement is a design study without plates, bridges or shock protection']}}
// How high the hour, minute and seconds hands sit above the dial face, so that each one grips its post. A dial is 0.4 thick.
// Movements without published post heights get the usual Swiss ones. With a GMT hand the others rise to let it pass over the markers.
export const handLevels=(d,[h,m,s]=movement(d).posts||[.95,1.35,1.75])=>d.gmtHand==='On'?[1.12,1.42,1.74]:[h-.55,m-.59,s-.6]
export const movement=d=>MOVEMENTS[d.calibre]||MOVEMENTS['Sellita SW200-1']
// What the design asks for that the movement cannot do, as [part, sentence].
export function mismatches(d){
 const m=movement(d),out=[],offer=f=>Object.keys(MOVEMENTS).find(k=>MOVEMENTS[k].swiss&&MOVEMENTS[k].has.includes(f)),need=(g,f,what)=>{if(!m.has.includes(f))out.push([g,'The '+d.calibre+' cannot drive '+what+'. Choose the '+offer(f)+' as the movement.'])}
 if(d.gmtHand==='On')need('Hands','GMT','a GMT hand')
 if(d.subdials==='Chronograph')need('Dial','Chronograph','chronograph sub-dials')
 if(d.subdials==='Small seconds')need('Dial','Small seconds','a small seconds hand')
 if(d.pushers==='On'&&d.subdials==='Chronograph'&&m.has.includes('Chronograph')&&d.crownAt!=="3 o'clock"&&!m.own)out.push(['Crown','The chronograph pushers sit beside the crown at 3 o\'clock. Turning the movement also turns the sub-dials and date.'])
 return out}
