import {json,discoveriesDeveloper,sameOrigin} from '../../_lib/access.js';

const id='gd-watch-drafts';
const sources=new Set(['mightyape','thewarehouse','farmers','pokemon_official']);
const rules=new Set(['availability','price','discovery','review']);
const destinations=new Set(['stock','review']);
const validText=(value,max)=>typeof value==='string'&&value.length<=max;
const validList=(value,allowed)=>Array.isArray(value)&&value.length<=allowed.size&&value.every(x=>allowed.has(x))&&new Set(value).size===value.length;
const validTerms=value=>Array.isArray(value)&&value.length<=30&&value.every(x=>validText(x,200));
function validUrl(value){try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&value.length<=2048}catch{return false}}
export function validWatchDrafts(value){
  if(!Array.isArray(value)||value.length>100)return false;
  const ids=new Set();
  for(const w of value){
    if(!w||!validText(w.id,80)||!w.id||ids.has(w.id)||!validText(w.name,120)||!w.name.trim()||!['product','discovery'].includes(w.kind)||!sources.has(w.source)||!Number.isSafeInteger(w.intervalMinutes)||w.intervalMinutes<1||w.intervalMinutes>10080||!validList(w.rules,rules)||!validList(w.destinations,destinations)||!validText(w.productId,64)||!validText(w.url,2048)||!['general','paid_primate'].includes(w.audience)||typeof w.online!=='boolean'||typeof w.stores!=='boolean'||!validText(w.regions,200)||!['search','category','feed'].includes(w.mode)||!validText(w.query,200)||!validTerms(w.include)||!validTerms(w.exclude))return false;
    ids.add(w.id);
    if(w.kind==='product'&&(!w.productId.trim()||!validUrl(w.url)||!w.online&&!w.stores))return false;
    if(w.kind==='discovery'&&(w.mode==='search'?!w.query.trim():!validUrl(w.url)))return false;
  }
  return true;
}
export async function onRequestGet({request,env}){
  if(!await discoveriesDeveloper(request,env))return json(403,{error:'Owner sign-in required'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  const row=await env.DROPS_DB.prepare('SELECT revision,payload,updated_at FROM catalog_drafts WHERE id=?').bind(id).first();
  return json(200,{revision:row?.revision??0,watches:row?JSON.parse(row.payload):null,updatedAt:row?.updated_at??null,desktopConnected:false});
}
export async function onRequestPut({request,env}){
  const actor=await discoveriesDeveloper(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  if(!sameOrigin(request))return json(403,{error:'Invalid origin'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json(415,{error:'JSON required'});
  if(Number(request.headers.get('content-length')||0)>100000)return json(413,{error:'Watch draft too large'});
  let body;try{body=await request.json()}catch{return json(400,{error:'Invalid JSON'})}
  if(!Number.isSafeInteger(body?.revision)||body.revision<0||!validWatchDrafts(body.watches)||JSON.stringify(body).length>100000)return json(400,{error:'Invalid watch drafts'});
  const now=new Date().toISOString(),next=body.revision+1,payload=JSON.stringify(body.watches);
  const result=body.revision===0
    ?await env.DROPS_DB.prepare('INSERT OR IGNORE INTO catalog_drafts(id,revision,payload,updated_at,updated_by) VALUES(?,1,?,?,?)').bind(id,payload,now,actor).run()
    :await env.DROPS_DB.prepare('UPDATE catalog_drafts SET revision=?,payload=?,updated_at=?,updated_by=? WHERE id=? AND revision=?').bind(next,payload,now,actor,id,body.revision).run();
  if(result.meta.changes!==1)return json(409,{error:'Watch drafts changed elsewhere. Reload before saving.'});
  await env.DROPS_DB.prepare('INSERT INTO catalog_audit(event,drop_id,actor,revision,created_at) VALUES(?,?,?,?,?)').bind('gd-watch-save',id,actor,next,now).run();
  return json(200,{revision:next,updatedAt:now});
}
