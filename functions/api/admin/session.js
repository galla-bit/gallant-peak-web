import {json,operator} from '../../_lib/access.js';

export function configuredWorkers(env){
  const parse=value=>(value||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean);
  const owners=new Set(parse(env.OWNER_EMAILS));
  const workers=new Map();
  for(const [key,area] of [['SHOP_ADMIN_EMAILS','shop'],['DISCOVERIES_DEVELOPER_EMAILS','discoveries']]){
    for(const email of parse(env[key])){
      if(owners.has(email))continue;
      const entry=workers.get(email)||{email,areas:[]};
      if(!entry.areas.includes(area))entry.areas.push(area);
      workers.set(email,entry);
    }
  }
  return [...workers.values()].sort((a,b)=>a.email.localeCompare(b.email));
}

export async function onRequestGet({request,env}){
  const actor=await operator(request,env);
  if(!actor)return json(403,{error:'Operator sign-in required'});
  return json(200,{email:actor.email,roles:{owner:actor.owner,shop:actor.shop,discoveries:actor.discoveries},ownerEmails:actor.owner?(env.OWNER_EMAILS||'').split(',').map(v=>v.trim()).filter(Boolean):undefined,workers:actor.owner?configuredWorkers(env):undefined,storageConfigured:!!env.DROPS_DB,authMethod:'Cloudflare Access email code',twoFactorConfigured:false});
}
