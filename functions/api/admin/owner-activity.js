import {json,owner} from '../../_lib/access.js';

export async function onRequestGet({request,env}){
  if(!await owner(request,env))return json(403,{error:'Owner sign-in required'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  const result=await env.DROPS_DB.prepare('SELECT event,drop_id,actor,revision,created_at FROM catalog_audit ORDER BY created_at DESC LIMIT 40').all();
  return json(200,{items:result.results||[]});
}
