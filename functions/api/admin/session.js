import {json,operator} from '../../_lib/access.js';

export async function onRequestGet({request,env}){
  const actor=await operator(request,env);
  if(!actor)return json(403,{error:'Operator sign-in required'});
  return json(200,{email:actor.email,roles:{owner:actor.owner,shop:actor.shop,discoveries:actor.discoveries},ownerEmails:actor.owner?(env.OWNER_EMAILS||'').split(',').map(v=>v.trim()).filter(Boolean):undefined,storageConfigured:!!env.DROPS_DB,authMethod:'Cloudflare Access email code',twoFactorConfigured:false});
}
