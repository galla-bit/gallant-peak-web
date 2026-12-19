import {json,shopAdmin,sameOrigin,validCatalog} from '../../_lib/access.js';
export async function onRequestPost({request,env}){
  const actor=await shopAdmin(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  if(!sameOrigin(request))return json(403,{error:'Invalid origin'});
  if(env.ENABLE_DROP_PUBLISH!=='true')return json(503,{error:'Publishing is disabled until launch'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json(415,{error:'JSON required'});
  let body;try{body=await request.json()}catch{return json(400,{error:'Invalid JSON'})}
  if(typeof body?.dropId!=='string'||body.dropId.length>80||!Number.isSafeInteger(body.revision)||body.confirmation!=='APPROVE DROP')return json(400,{error:'Approval confirmation required'});
  const row=await env.DROPS_DB.prepare("SELECT revision,payload FROM catalog_drafts WHERE id='main'").first();
  if(!row||row.revision!==body.revision)return json(409,{error:'Draft changed. Review again.'});
  const catalog=JSON.parse(row.payload);
  if(!validCatalog(catalog))return json(409,{error:'Invalid saved catalog'});
  const drop=catalog.find(d=>d.id===body.dropId);
  if(!drop||!drop.name.trim()||!drop.pieces.length||drop.pieces.length>50||drop.pieces.some(p=>!p.name.trim()))return json(400,{error:'Complete drop name and item names before approval'});
  const now=new Date().toISOString();
  const release={id:drop.id,name:drop.name,publishedAt:now,status:'released',pieces:drop.pieces.map(p=>({id:p.id,name:p.name,priceNzd:p.price===''?null:Number(p.price)}))};
  const result=await env.DROPS_DB.prepare("INSERT OR IGNORE INTO catalog_releases(id,payload,published_at,approved_by,source_revision) VALUES(?,?,?,?,?)").bind(drop.id,JSON.stringify(release),now,actor,row.revision).run();
  if(result.meta.changes!==1)return json(409,{error:'This drop has already been approved'});
  await env.DROPS_DB.prepare("INSERT INTO catalog_audit(event,drop_id,actor,revision,created_at) VALUES('approve',?,?,?,?)").bind(drop.id,actor,row.revision,now).run();
  return json(200,{id:drop.id,publishedAt:now});
}
