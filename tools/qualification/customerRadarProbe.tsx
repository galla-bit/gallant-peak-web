/** Test-only v2 consumer. Never imported by App or a production route. */
import {loadCustomerSession} from '../../src/membership/customerSession';

type ProductLink={name:string;url:string};
type Offer=ProductLink&{observed_at:string;availability:'in_stock'};
type Tier='free'|'premium';
type OutboundClick=(tier:Tier)=>void;
type Item={game:string;product:string;in_stock_retailer_count:number;retailers?:Offer[];retailer_links?:ProductLink[]};
export type ProbeResult={status:'denied'|'unavailable'}|{status:'ready';tier:'free'|'premium';items:Item[]};
function object(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==='object'&&!Array.isArray(value);}
function keys(value:Record<string,unknown>,allowed:string[]){return Object.keys(value).sort().join('|')===[...allowed].sort().join('|');}
function text(value:unknown):value is string{return typeof value==='string'&&value.trim().length>0;}
function offer(value:unknown):value is Offer{
  if(!object(value)||!keys(value,['name','url','observed_at','availability'])||!text(value.name)||!text(value.url)
    ||!text(value.observed_at)||!Number.isFinite(Date.parse(value.observed_at))||value.availability!=='in_stock')return false;
  return https(value.url);
}
function https(value:string){
  try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password;}catch{return false;}
}
function productLink(value:unknown):value is ProductLink{
  return object(value)&&keys(value,['name','url'])&&text(value.name)&&text(value.url)&&https(value.url);
}
function taggedUrl(raw:string,tier:Tier){
  const url=new URL(raw);
  for(const key of [...url.searchParams.keys()]){
    if(key.toLowerCase().startsWith('utm_'))url.searchParams.delete(key);
  }
  url.searchParams.set('utm_source','gallantdiscoveries');
  url.searchParams.set('utm_medium','referral');
  url.searchParams.set('utm_campaign','radar');
  url.searchParams.set('utm_content',tier);
  return url.href;
}
export function createRadarClickCounter(){
  const counts={free:0,premium:0};
  const record:OutboundClick=tier=>{counts[tier]++;};
  return {record,snapshot:()=>({...counts})};
}
function items(payload:unknown,premium:boolean):Item[]|null{
  if(!object(payload)||!keys(payload,['schema_version','items'])||payload.schema_version!==2||!Array.isArray(payload.items))return null;
  for(const item of payload.items){
    if(!object(item)||!keys(item,premium?['game','product','in_stock_retailer_count','retailers']:['game','product','in_stock_retailer_count','retailer_links'])
      ||!text(item.game)||!text(item.product)||!Number.isSafeInteger(item.in_stock_retailer_count)||Number(item.in_stock_retailer_count)<0)return null;
    if(premium&&(!Array.isArray(item.retailers)||!item.retailers.every(offer)||item.retailers.length!==item.in_stock_retailer_count))return null;
    if(!premium&&(!Array.isArray(item.retailer_links)||!item.retailer_links.every(productLink)
      ||item.retailer_links.length!==item.in_stock_retailer_count))return null;
  }
  return payload.items as Item[];
}
export async function loadQualifiedRadar(fetcher:typeof fetch):Promise<ProbeResult>{
  const session=await loadCustomerSession('/api/customer/v1/session',fetcher);
  if(!session.authenticated||session.tier==='visitor')return {status:'denied'};
  try{
    const response=await fetcher(session.tier==='premium'?'/api/radar/v2/member':'/api/radar/v2/free',{
      credentials:'include',cache:'no-store',headers:{Accept:'application/json'}});
    if(!response.ok)return {status:response.status===401||response.status===403?'denied':'unavailable'};
    if(response.headers.get('cache-control')!=='private, no-store'||!response.headers.get('vary')?.toLowerCase().split(',').map(s=>s.trim()).includes('cookie'))return {status:'unavailable'};
    const parsed=items(await response.json(),session.tier==='premium');
    return parsed?{status:'ready',tier:session.tier,items:parsed}:{status:'unavailable'};
  }catch{return {status:'unavailable'};}
}
export function QualificationRadar({result,onOutboundClick}:{result:ProbeResult;onOutboundClick?:OutboundClick}){
  if(result.status!=='ready')return <p role="status">{result.status==='denied'?'Sign in required':'Radar unavailable'}</p>;
  const tier=result.tier;
  const report=()=>{try{onOutboundClick?.(tier);}catch{/* Metrics must not block the product link. */}};
  return <section aria-label="Qualification Radar">
    <p>{tier==='free'?'Stock shown with a 17-minute delay':'Current stock'}</p>
    <ul>{result.items.map((item,i)=><li key={i}>
      {item.product}: {item.in_stock_retailer_count}
      {(tier==='free'?item.retailer_links:item.retailers)?.map((r,n)=>
        <a key={n} href={taggedUrl(r.url,tier)} rel="noreferrer" onClick={report}
          onAuxClick={event=>{if(event.button===1)report();}}>{r.name}</a>)}
    </li>)}</ul></section>;
}
