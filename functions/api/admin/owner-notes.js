import {json,owner,sameOrigin} from '../../_lib/access.js';

const id='owner-worker-notes';
export function validOwnerNotes(value){
  if(!Array.isArray(value)||value.length>100)return false;
  const ids=new Set();
  for(const note of value){
    if(!note||typeof note.id!=='string'||!note.id||note.id.length>80||ids.has(note.id)||typeof note.workerName!=='string'||note.workerName.length>150||note.workerEmail!==undefined&&(typeof note.workerEmail!=='string'||note.workerEmail.length>254)||note.workerEmail&& !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(note.workerEmail)||!['shop','discoveries'].includes(note.area)||!['product','drop','watch','general'].includes(note.targetType)||typeof note.targetId!=='string'||note.targetId.length>80||typeof note.note!=='string'||note.note.length>3000||typeof note.updatedAt!=='string'||note.updatedAt.length>40||note.expiresAt!==undefined&&(typeof note.expiresAt!=='string'||note.expiresAt.length>40))return false;
    ids.add(note.id);
  }
  return true;
}
export const activeNotes=(notes,now=Date.now())=>notes.filter(note=>typeof note.expiresAt==='string'&&Date.parse(note.expiresAt)>now);
export async function onRequestGet({request,env}){
  if(!await owner(request,env))return json(403,{error:'Owner sign-in required'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  const row=await env.DROPS_DB.prepare('SELECT revision,payload,updated_at FROM catalog_drafts WHERE id=?').bind(id).first();
  const stored=row?JSON.parse(row.payload):[];
  if(!validOwnerNotes(stored))return json(503,{error:'Notes unavailable'});
  return json(200,{revision:row?.revision??0,notes:activeNotes(stored),updatedAt:row?.updated_at??null});
}
export async function onRequestPut({request,env}){
  const actor=await owner(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  if(!sameOrigin(request))return json(403,{error:'Invalid origin'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json(415,{error:'JSON required'});
  if(Number(request.headers.get('content-length')||0)>350000)return json(413,{error:'Notes too large'});
  let body;try{body=await request.json()}catch{return json(400,{error:'Invalid JSON'})}
  if(!Number.isSafeInteger(body?.revision)||body.revision<0||!validOwnerNotes(body.notes)||JSON.stringify(body).length>350000)return json(400,{error:'Invalid owner notes'});
  const now=new Date().toISOString(),next=body.revision+1;
  const prior=body.revision>0?await env.DROPS_DB.prepare('SELECT payload FROM catalog_drafts WHERE id=? AND revision=?').bind(id,body.revision).first():null;
  if(body.revision>0&&!prior)return json(409,{error:'Notes changed elsewhere. Reload before saving.'});
  const previous=new Map((prior?JSON.parse(prior.payload):[]).map(note=>[note.id,note]));
  const notes=body.notes.map(note=>{
    const old=previous.get(note.id);
    const same=old&&['workerName','workerEmail','area','targetType','targetId','note'].every(field=>old[field]===note[field]);
    const expiresAt=same?old.expiresAt:new Date(Date.now()+48*60*60*1000).toISOString();
    return {...note,updatedAt:same?old.updatedAt:now,expiresAt};
  }).filter(note=>Date.parse(note.expiresAt)>Date.now());
  const result=body.revision===0
    ?await env.DROPS_DB.prepare('INSERT OR IGNORE INTO catalog_drafts(id,revision,payload,updated_at,updated_by) VALUES(?,1,?,?,?)').bind(id,JSON.stringify(notes),now,actor).run()
    :await env.DROPS_DB.prepare('UPDATE catalog_drafts SET revision=?,payload=?,updated_at=?,updated_by=? WHERE id=? AND revision=?').bind(next,JSON.stringify(notes),now,actor,id,body.revision).run();
  if(result.meta.changes!==1)return json(409,{error:'Notes changed elsewhere. Reload before saving.'});
  await env.DROPS_DB.prepare('INSERT INTO catalog_audit(event,drop_id,actor,revision,created_at) VALUES(?,?,?,?,?)').bind('owner-notes-save',id,actor,next,now).run();
  return json(200,{revision:next,notes:activeNotes(notes),updatedAt:now});
}
