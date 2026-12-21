import {json,shopAdmin,sameOrigin} from '../../_lib/access.js';
import {kinds,validRows} from './site-settings.js';

export async function onRequestPost({request,env}){
  const actor=await shopAdmin(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  if(!sameOrigin(request))return json(403,{error:'Invalid origin'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json(415,{error:'JSON required'});
  let body;try{body=await request.json()}catch{return json(400,{error:'Invalid JSON'})}
  const id=kinds[body?.kind];
  if(!id||!Number.isSafeInteger(body.revision)||body.revision<1||body.confirmation!==`APPROVE ${body.kind.toUpperCase()}`)return json(400,{error:'Approval confirmation required'});
  const row=await env.DROPS_DB.prepare('SELECT revision,payload FROM catalog_drafts WHERE id=?').bind(id).first();
  if(!row||row.revision!==body.revision)return json(409,{error:'Settings changed. Review again.'});
  const data=JSON.parse(row.payload);
  if(!validRows(data.rows,body.kind)||!data.rows.length||data.approval)return json(409,{error:'Settings invalid or already approved'});
  if(data.rows.some(r=>r.enabled&&(!r.name.trim()||!r.detail.trim()||!r.path.trim())))return json(400,{error:'Complete name, location and details for every enabled option'});
  const now=new Date().toISOString(),next=row.revision+1;
  const approval={approvedAt:now,approvedBy:actor,approvedRevision:next};
  const result=await env.DROPS_DB.prepare('UPDATE catalog_drafts SET revision=?,payload=?,updated_at=?,updated_by=? WHERE id=? AND revision=?').bind(next,JSON.stringify({rows:data.rows,approval}),now,actor,id,row.revision).run();
  if(result.meta.changes!==1)return json(409,{error:'Settings changed. Review again.'});
  await env.DROPS_DB.prepare('INSERT INTO catalog_audit(event,drop_id,actor,revision,created_at) VALUES(?,?,?,?,?)').bind('site-settings-approve',id,actor,next,now).run();
  return json(200,{kind:body.kind,revision:next,approval});
}
