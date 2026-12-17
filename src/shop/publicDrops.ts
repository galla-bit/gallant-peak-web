export type PublishedPiece={id:string;name:string;priceNzd:number|null;imageUrl?:string};
export type PublishedDrop={id:string;name:string;publishedAt:string;pieces:PublishedPiece[]};
export type PublicDropsResult={status:'ready';drops:PublishedDrop[]}|{status:'unavailable'};

const text=(value:unknown,max:number)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
export function parsePublicDrops(value:unknown):PublishedDrop[]|null{
  if(!value||typeof value!=='object')return null;
  const payload=value as Record<string,unknown>;
  if(payload.schema!=='gallant-peak-public-drops/v1'||!Array.isArray(payload.drops)||payload.drops.length>30)return null;
  const result:PublishedDrop[]=[];
  for(const raw of payload.drops){
    if(!raw||typeof raw!=='object')return null;
    const d=raw as Record<string,unknown>;
    if(d.status!=='released'||!text(d.id,80)||!text(d.name,150)||!text(d.publishedAt,40)||Number.isNaN(Date.parse(d.publishedAt as string))||!Array.isArray(d.pieces)||d.pieces.length>50)return null;
    const pieces:PublishedPiece[]=[];
    for(const item of d.pieces){
      if(!item||typeof item!=='object')return null;
      const p=item as Record<string,unknown>;
      if(!text(p.id,80)||!text(p.name,150))return null;
      if(p.priceNzd!==null&&(typeof p.priceNzd!=='number'||!Number.isFinite(p.priceNzd)||p.priceNzd<0))return null;
      if(p.imageUrl!==undefined&&(typeof p.imageUrl!=='string'||!p.imageUrl.startsWith('/')||p.imageUrl.startsWith('//')))return null;
      pieces.push({id:p.id as string,name:p.name as string,priceNzd:p.priceNzd as number|null,...(p.imageUrl?{imageUrl:p.imageUrl as string}:{})});
    }
    result.push({id:d.id as string,name:d.name as string,publishedAt:d.publishedAt as string,pieces});
  }
  return result;
}
export async function loadPublicDrops(signal?:AbortSignal):Promise<PublicDropsResult>{
  if(import.meta.env.VITE_DROP_PUBLIC_FEED_ENABLED!=='true')return {status:'unavailable'};
  try{
    const endpoint=import.meta.env.VITE_DROP_PUBLIC_FEED_URL||'/api/public/v1/drops';
    const response=await fetch(endpoint,{credentials:'omit',cache:'no-store',signal,headers:{Accept:'application/json'}});
    if(!response.ok)return {status:'unavailable'};
    const drops=parsePublicDrops(await response.json());
    return drops?{status:'ready',drops}:{status:'unavailable'};
  }catch{return {status:'unavailable'}}
}
