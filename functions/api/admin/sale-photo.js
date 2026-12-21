import {json,shopAdmin} from '../../_lib/access.js';
import {normalizePng,readBounded,PHOTO_LIMIT} from '../../_lib/product-photo.js';
const photoHeaders={'content-type':'image/png','cache-control':'private, no-store','x-content-type-options':'nosniff','cross-origin-resource-policy':'same-origin'};
const matchProduct="SELECT 1 FROM catalog_drafts AS c, json_each(c.payload,'$.products') AS p WHERE c.id=? AND json_extract(p.value,'$.id')=?";
export function photoHandlers(authorize=shopAdmin){
  async function run({request,env},method){
    const actor=await authorize(request,env);
    if(!actor)return json(403,{error:'Shop access required'});
    const url=new URL(request.url);
    if(method!=='GET'&&method!=='HEAD'&&request.headers.get('Origin')!==url.origin)return json(403,{error:'Invalid origin'});
    const category=url.searchParams.get('category'),id=url.searchParams.get('id');
    if(!['tcg','apparel'].includes(category)||!id||!/^[a-zA-Z0-9_-]{1,80}$/.test(id))return json(400,{error:'Invalid product'});
    const catalog='sale-'+category,db=env.DROPS_DB;
    if(!db)return json(503,{error:'Private draft storage is unavailable'});
    try{
      if(method==='GET'||method==='HEAD'){
        const cols=method==='HEAD'?'1':'bytes';
        const row=await db.prepare('SELECT '+cols+' FROM sale_draft_photos WHERE catalog_id=? AND product_id=? AND EXISTS ('+matchProduct+')').bind(catalog,id,catalog,id).first();
        if(!row)return json(404,{error:'No saved photo'});
        return new Response(method==='HEAD'?null:Uint8Array.from(row.bytes),{status:200,headers:photoHeaders});
      }
      if(method==='DELETE'){
        await db.prepare('DELETE FROM sale_draft_photos WHERE catalog_id=? AND product_id=?').bind(catalog,id).run();
        return new Response(null,{status:204,headers:{'cache-control':'private, no-store'}});
      }
      if(request.headers.get('content-type')!=='image/png')return json(415,{error:'Choose a photo and let GP Control convert it'});
      if(Number(request.headers.get('content-length')||0)>PHOTO_LIMIT)return json(413,{error:'Photo exceeds 512 KB'});
      const incoming=await readBounded(request.body);
      if(!incoming)return json(413,{error:'Photo exceeds 512 KB'});
      const bytes=normalizePng(incoming);
      if(!bytes)return json(415,{error:'Unsupported or invalid photo'});
      const stored=await db.prepare('INSERT INTO sale_draft_photos (catalog_id,product_id,bytes,updated_at) SELECT ?,?,?,? WHERE EXISTS ('+matchProduct+') ON CONFLICT (catalog_id,product_id) DO UPDATE SET bytes=excluded.bytes,updated_at=excluded.updated_at').bind(catalog,id,bytes.buffer,new Date().toISOString(),catalog,id).run();
      if(!stored.meta.changes)return json(404,{error:'Save this product to the draft first'});
      return json(201,{saved:true});
    }catch{return json(503,{error:'Private draft photo storage is unavailable'});}
  }
  return Object.fromEntries(['GET','HEAD','PUT','DELETE'].map(method=>[method,ctx=>run(ctx,method)]));
}
const handlers=photoHandlers();
export const {GET:onRequestGet,HEAD:onRequestHead,PUT:onRequestPut,DELETE:onRequestDelete}=handlers;
