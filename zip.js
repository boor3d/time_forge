// A plain zip file without compression, so packages can be made in the browser with no library.
const TABLE=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xedb88320^i>>>1:i>>>1;return i>>>0})
const crc=b=>{let c=~0;for(const v of b)c=TABLE[(c^v)&255]^c>>>8;return ~c>>>0}
export function zip(files,when=new Date()){
 const out=[],index=[],enc=new TextEncoder();let at=0,n=0
 const day=(when.getFullYear()-1980)<<9|(when.getMonth()+1)<<5|when.getDate(),time=when.getHours()<<11|when.getMinutes()<<5|when.getSeconds()>>1
 const record=(sig,size,fill)=>{const b=new Uint8Array(size),v=new DataView(b.buffer);v.setUint32(0,sig,true);fill((o,x)=>v.setUint16(o,x,true),(o,x)=>v.setUint32(o,x,true));return b}
 for(const [name,text] of Object.entries(files)){
  const b=typeof text==='string'?enc.encode(text):text,N=enc.encode(name),sum=crc(b),here=at
  // Flag 0x800 says the name is UTF-8.
  const shared=(s2,s4,o)=>{s2(o,20);s2(o+2,0x800);s2(o+6,time);s2(o+8,day);s4(o+10,sum);s4(o+14,b.length);s4(o+18,b.length);s2(o+22,N.length)}
  const head=record(0x04034b50,30,(s2,s4)=>shared(s2,s4,4));out.push(head,N,b);at+=30+N.length+b.length
  index.push(record(0x02014b50,46,(s2,s4)=>{s2(4,20);shared(s2,s4,6);s4(42,here)}),N);n++}
 const size=index.reduce((m,b)=>m+b.length,0)
 return new Blob([...out,...index,record(0x06054b50,22,(s2,s4)=>{s2(8,n);s2(10,n);s4(12,size);s4(16,at)})],{type:'application/zip'})}
