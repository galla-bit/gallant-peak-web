import {json,shopAdmin,sameOrigin,validCatalog} from '../../_lib/access.js';
const headers={'cache-control':'no-store'};
export async function onRequestGet({request,env}){
  const actor=await shopAdmin(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  const row=await env.DROPS_DB.prepare("SELECT revision,payload,updated_at FROM catalog_drafts WHERE id='main'").first();
  return json(200,{revision:row?.revision??0,drops:row?JSON.parse(row.payload):null,updatedAt:row?.updated_at??null});
}
export async function onRequestPut({request,env}){
  const actor=await shopAdmin(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  if(!sameOrigin(request))return json(403,{error:'Invalid origin'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json(415,{error:'JSON required'});
  if(Number(request.headers.get('content-length')||0)>500000)return json(413,{error:'Catalog too large'});
  let body;try{body=await request.json()}catch{return json(400,{error:'Invalid JSON'})}
  if(!Number.isSafeInteger(body?.revision)||body.revision<0||!validCatalog(body.drops)||JSON.stringify(body).length>500000)return json(400,{error:'Invalid catalog'});
  const now=new Date().toISOString(),payload=JSON.stringify(body.drops),next=body.revision+1;
  const result=body.revision===0
    ?await env.DROPS_DB.prepare("INSERT OR IGNORE INTO catalog_drafts(id,revision,payload,updated_at,updated_by) VALUES('main',1,?,?,?)").bind(payload,now,actor).run()
    :await env.DROPS_DB.prepare("UPDATE catalog_drafts SET revision=?,payload=?,updated_at=?,updated_by=? WHERE id='main' AND revision=?").bind(next,payload,now,actor,body.revision).run();
  if(result.meta.changes!==1)return json(409,{error:'Draft changed elsewhere. Reload before saving.'});
  await env.DROPS_DB.prepare("INSERT INTO catalog_audit(event,drop_id,actor,revision,created_at) VALUES('save',NULL,?,?,?)").bind(actor,next,now).run();
  return json(200,{revision:next,updatedAt:now});
}
