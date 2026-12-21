export const PHOTO_LIMIT=512*1024;
const PNG=[137,80,78,71,13,10,26,10];
const TABLE=Uint32Array.from({length:256},(_,c)=>{
  for(let j=0;j<8;j++)c=c&1?(c>>>1)^0xedb88320:c>>>1;
  return c>>>0;
});
function crc(bytes,start,end){
  let c=0xffffffff;
  for(let i=start;i<end;i++)c=TABLE[(c^bytes[i])&255]^(c>>>8);
  return (c^0xffffffff)>>>0;
}
// Only keep the essential chunks of the browser's non-interlaced RGB/RGBA output.
export function normalizePng(bytes){
  if(!(bytes instanceof Uint8Array)||bytes.length<45||bytes.length>PHOTO_LIMIT||!PNG.every((n,i)=>bytes[i]===n))return null;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const keep=[bytes.subarray(0,8)];
  let cursor=8,seenHeader=false,seenData=false,endData=false,n=8;
  while(cursor+12<=bytes.length){
    const size=view.getUint32(cursor),start=cursor+8,end=start+size;
    if(end+4>bytes.length)return null;
    const type=String.fromCharCode(...bytes.subarray(cursor+4,start));
    if(!/^[A-Za-z]{4}$/.test(type)||crc(bytes,cursor+4,end)!==view.getUint32(end))return null;
    if(!seenHeader&&type!=='IHDR')return null;
    if(type==='IHDR'){
      if(seenHeader||size!==13)return null;
      const w=view.getUint32(start),h=view.getUint32(start+4);
      if(!w||!h||w>1200||h>1200||bytes[start+8]!==8||![2,6].includes(bytes[start+9])||
         bytes[start+10]||bytes[start+11]||bytes[start+12])return null;
      seenHeader=true;
    }else if(type==='IDAT'){
      if(endData||!size)return null;
      seenData=true;
    }else if(type==='IEND'){
      if(size||!seenData||end+4!==bytes.length)return null;
    }else{
      if(type[0]===type[0].toUpperCase())return null;
      if(seenData)endData=true;
      cursor=end+4;continue;
    }
    keep.push(bytes.subarray(cursor,end+4));n+=end+4-cursor;cursor=end+4;
    if(type==='IEND'){
      const output=new Uint8Array(n);let offset=0;
      for(const part of keep){output.set(part,offset);offset+=part.length;}
      return output;
    }
  }
  return null;
}
export async function readBounded(body){
  if(!body)return new Uint8Array();
  const reader=body.getReader(),buffer=new Uint8Array(PHOTO_LIMIT);let used=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)return buffer.slice(0,used);
      if(used+value.length>PHOTO_LIMIT){await reader.cancel();return null;}
      buffer.set(value,used);used+=value.length;
    }
  }finally{reader.releaseLock();}
}
