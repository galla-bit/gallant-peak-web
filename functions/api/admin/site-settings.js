import {json,shopAdmin,sameOrigin} from '../../_lib/access.js';

export const kinds={collections:'site-collections','pages-media':'site-pages-media',shipping:'site-shipping'};
const maxBody=100000;
export function validRows(rows,kind){
  if(!Array.isArray(rows)||rows.length>50)return false;
  const ids=new Set();
  for(const row of rows){
    if(!row||typeof row.id!=='string'||!row.id||row.id.length>80||ids.has(row.id)||typeof row.name!=='string'||row.name.length>150||typeof row.path!=='string'||row.path.length>500||typeof row.detail!=='string'||row.detail.length>1000||typeof row.enabled!=='boolean')return false;
    ids.add(row.id);
    if(kind==='pages-media'&&row.enabled){
      try{const url=new URL(row.path);if(url.protocol!=='https:'||url.username||url.password)return false}catch{return false}
    }
    if(kind==='collections'&&row.path&&!/^\/[a-z0-9/-]*$/.test(row.path))return false;
  }
  return true;
}
export async function onRequestGet({request,env}){
  if(!await shopAdmin(request,env))return json(403,{error:'Owner sign-in required'});
  const kind=new URL(request.url).searchParams.get('kind'),id=kinds[kind];
  if(!id)return json(400,{error:'Unknown settings section'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  const row=await env.DROPS_DB.prepare('SELECT revision,payload,updated_at FROM catalog_drafts WHERE id=?').bind(id).first();
  const data=row?JSON.parse(row.payload):null;
  return json(200,{kind,revision:row?.revision??0,rows:data?.rows??null,approval:data?.approval??null,updatedAt:row?.updated_at??null});
}
export async function onRequestPut({request,env}){
  const actor=await shopAdmin(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  if(!sameOrigin(request))return json(403,{error:'Invalid origin'});
  const kind=new URL(request.url).searchParams.get('kind'),id=kinds[kind];
  if(!id)return json(400,{error:'Unknown settings section'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json(415,{error:'JSON required'});
  if(Number(request.headers.get('content-length')||0)>maxBody)return json(413,{error:'Settings too large'});
  let body;try{body=await request.json()}catch{return json(400,{error:'Invalid JSON'})}
  if(!Number.isSafeInteger(body?.revision)||body.revision<0||!validRows(body.rows,kind)||JSON.stringify(body).length>maxBody)return json(400,{error:'Invalid settings'});
  const now=new Date().toISOString(),next=body.revision+1,payload=JSON.stringify({rows:body.rows,approval:null});
  const result=body.revision===0
    ?await env.DROPS_DB.prepare('INSERT OR IGNORE INTO catalog_drafts(id,revision,payload,updated_at,updated_by) VALUES(?,1,?,?,?)').bind(id,payload,now,actor).run()
    :await env.DROPS_DB.prepare('UPDATE catalog_drafts SET revision=?,payload=?,updated_at=?,updated_by=? WHERE id=? AND revision=?').bind(next,payload,now,actor,id,body.revision).run();
  if(result.meta.changes!==1)return json(409,{error:'Settings changed elsewhere. Reload before saving.'});
  await env.DROPS_DB.prepare('INSERT INTO catalog_audit(event,drop_id,actor,revision,created_at) VALUES(?,?,?,?,?)').bind('site-settings-save',id,actor,next,now).run();
  return json(200,{kind,revision:next,approval:null,updatedAt:now});
}
