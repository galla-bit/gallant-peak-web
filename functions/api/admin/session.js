import {json,owner} from '../../_lib/access.js';

export async function onRequestGet({request,env}){
  const actor=await owner(request,env);
  if(!actor)return json(403,{error:'Owner sign-in required'});
  return json(200,{email:actor,storageConfigured:!!env.DROPS_DB,authMethod:'Cloudflare Access email code',twoFactorConfigured:false});
}
