import {json,owner,sameOrigin} from '../../_lib/access.js';
import {configuredWorkers} from './session.js';

const id='operator-roles';
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function validWorkers(value,ownerEmails=[]){
  if(!Array.isArray(value)||value.length>100)return false;
  const seen=new Set();
  for(const worker of value){
    if(!worker||typeof worker.email!=='string'||worker.email!==worker.email.trim().toLowerCase()||worker.email.length>254||!emailPattern.test(worker.email)||seen.has(worker.email)||ownerEmails.includes(worker.email)||!Array.isArray(worker.areas)||worker.areas.length<1||worker.areas.length>2||new Set(worker.areas).size!==worker.areas.length||worker.areas.some(area=>!['shop','discoveries'].includes(area)))return false;
    seen.add(worker.email);
  }
  return true;
}
export async function onRequestGet({request,env}){
  if(!await owner(request,env))return json(403,{error:'Owner sign-in required'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  const row=await env.DROPS_DB.prepare('SELECT revision,payload FROM catalog_drafts WHERE id=?').bind(id).first();
  return json(200,{revision:row?.revision||0,workers:row?JSON.parse(row.payload):configuredWorkers(env)});
}
export async function onRequestPut({request,env}){
  const actor=await owner(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  if(!sameOrigin(request))return json(403,{error:'Invalid origin'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json(415,{error:'JSON required'});
  if(Number(request.headers.get('content-length')||0)>30000)return json(413,{error:'Too large'});
  let body;try{body=await request.json()}catch{return json(400,{error:'Invalid JSON'})}
  const owners=(env.OWNER_EMAILS||'').split(',').map(value=>value.trim().toLowerCase()).filter(Boolean);
  if(!Number.isSafeInteger(body?.revision)||body.revision<0||!validWorkers(body.workers,owners)||JSON.stringify(body).length>30000)return json(400,{error:'Invalid worker list'});
  const now=new Date().toISOString(),payload=JSON.stringify(body.workers),next=body.revision+1;
  const result=body.revision===0
    ?await env.DROPS_DB.prepare('INSERT OR IGNORE INTO catalog_drafts(id,revision,payload,updated_at,updated_by) VALUES(?,1,?,?,?)').bind(id,payload,now,actor).run()
    :await env.DROPS_DB.prepare('UPDATE catalog_drafts SET revision=?,payload=?,updated_at=?,updated_by=? WHERE id=? AND revision=?').bind(next,payload,now,actor,id,body.revision).run();
  if(result.meta.changes!==1)return json(409,{error:'Worker list changed. Reload before saving.'});
  await env.DROPS_DB.prepare('INSERT INTO catalog_audit(event,drop_id,actor,revision,created_at) VALUES(?,?,?,?,?)').bind('operator-roles-save',id,actor,next,now).run();
  return json(200,{revision:next,workers:body.workers});
}
