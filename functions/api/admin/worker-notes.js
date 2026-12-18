import {json,operator} from '../../_lib/access.js';
import {validOwnerNotes,activeNotes} from './owner-notes.js';

export async function onRequestGet({request,env}){
  const role=await operator(request,env);if(!role)return json(403,{error:'Operator sign-in required'});
  const area=new URL(request.url).searchParams.get('area');
  if(area!=='shop'&&area!=='discoveries')return json(400,{error:'Unknown work area'});
  if(area==='shop'&&!role.shop||area==='discoveries'&&!role.discoveries)return json(403,{error:'Work area not permitted'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  const row=await env.DROPS_DB.prepare('SELECT payload FROM catalog_drafts WHERE id=?').bind('owner-worker-notes').first();
  const all=row?JSON.parse(row.payload):[];
  if(!validOwnerNotes(all))return json(503,{error:'Notes unavailable'});
  return json(200,{notes:activeNotes(all).filter(note=>note.area===area&&(!note.workerEmail||note.workerEmail.toLowerCase()===role.email))});
}
