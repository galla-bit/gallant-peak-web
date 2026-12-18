import {json,shopAdmin,sameOrigin} from '../../_lib/access.js';

const categories={apparel:'sale-apparel',tcg:'sale-tcg'};
const maxBody=500000;
function categoryOf(request){return new URL(request.url).searchParams.get('category')}
export function validSaleProducts(value){
  if(!Array.isArray(value)||value.length>100)return false;
  const ids=new Set();
  for(const p of value){
    if(!p||typeof p!=='object'||typeof p.id!=='string'||!p.id||p.id.length>80||ids.has(p.id))return false;
    ids.add(p.id);
    for(const [key,max] of [['name',150],['price',30],['quantity',20],['details',2000],['imageUrl',500]]){
      if(typeof p[key]!=='string'||p[key].length>max)return false;
    }
    if(p.price!==''&&(!/^\d+(\.\d{1,2})?$/.test(p.price)||!Number.isFinite(Number(p.price))))return false;
    if(p.quantity!==''&&(!/^(0|[1-9]\d*)$/.test(p.quantity)||!Number.isSafeInteger(Number(p.quantity))))return false;
    if(p.imageUrl&&(!p.imageUrl.startsWith('/')||p.imageUrl.startsWith('//')||p.imageUrl.includes('?')||p.imageUrl.includes('#')))return false;
  }
  return true;
}
async function authorized(request,env){
  const actor=await shopAdmin(request,env);
  return actor;
}
export async function onRequestGet({request,env}){
  const actor=await authorized(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  const category=categoryOf(request),id=categories[category];if(!id)return json(400,{error:'Unknown category'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  const row=await env.DROPS_DB.prepare('SELECT revision,payload,updated_at FROM catalog_drafts WHERE id=?').bind(id).first();
  const data=row?JSON.parse(row.payload):null;
  return json(200,{category,revision:row?.revision??0,products:data?.products??null,approval:data?.approval??null,updatedAt:row?.updated_at??null});
}
export async function onRequestPut({request,env}){
  const actor=await authorized(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  if(!sameOrigin(request))return json(403,{error:'Invalid origin'});
  const category=categoryOf(request),id=categories[category];if(!id)return json(400,{error:'Unknown category'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json(415,{error:'JSON required'});
  if(Number(request.headers.get('content-length')||0)>maxBody)return json(413,{error:'Catalog too large'});
  let body;try{body=await request.json()}catch{return json(400,{error:'Invalid JSON'})}
  if(!Number.isSafeInteger(body?.revision)||body.revision<0||!validSaleProducts(body.products)||JSON.stringify(body).length>maxBody)return json(400,{error:'Invalid sale catalog'});
  const now=new Date().toISOString(),next=body.revision+1,payload=JSON.stringify({products:body.products,approval:null});
  const result=body.revision===0
    ?await env.DROPS_DB.prepare('INSERT OR IGNORE INTO catalog_drafts(id,revision,payload,updated_at,updated_by) VALUES(?,1,?,?,?)').bind(id,payload,now,actor).run()
    :await env.DROPS_DB.prepare('UPDATE catalog_drafts SET revision=?,payload=?,updated_at=?,updated_by=? WHERE id=? AND revision=?').bind(next,payload,now,actor,id,body.revision).run();
  if(result.meta.changes!==1)return json(409,{error:'Catalog changed elsewhere. Reload before saving.'});
  await env.DROPS_DB.prepare('INSERT INTO catalog_audit(event,drop_id,actor,revision,created_at) VALUES(?,?,?,?,?)').bind('sale-save',id,actor,next,now).run();
  return json(200,{category,revision:next,approval:null,updatedAt:now});
}
