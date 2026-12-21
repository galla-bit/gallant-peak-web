import {json,shopAdmin,sameOrigin} from '../../_lib/access.js';
import {validSaleProducts} from './sale-catalog.js';

const categories={apparel:'sale-apparel',tcg:'sale-tcg'};
export async function onRequestPost({request,env}){
  const actor=await shopAdmin(request,env);if(!actor)return json(403,{error:'Owner sign-in required'});
  if(!sameOrigin(request))return json(403,{error:'Invalid origin'});
  if(!env.DROPS_DB)return json(503,{error:'Database not configured'});
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json(415,{error:'JSON required'});
  let body;try{body=await request.json()}catch{return json(400,{error:'Invalid JSON'})}
  const id=categories[body?.category];
  if(!id||!Number.isSafeInteger(body.revision)||body.revision<1||body.confirmation!==`APPROVE ${body.category.toUpperCase()}`)return json(400,{error:'Approval confirmation required'});
  const row=await env.DROPS_DB.prepare('SELECT revision,payload FROM catalog_drafts WHERE id=?').bind(id).first();
  if(!row||row.revision!==body.revision)return json(409,{error:'Catalog changed. Review and save again.'});
  const data=JSON.parse(row.payload);
  if(!validSaleProducts(data.products)||!data.products.length||data.approval)return json(409,{error:'Catalog is empty, invalid or already approved'});
  if(data.products.some(p=>!p.name.trim()||p.price===''||p.quantity===''))return json(400,{error:'Enter each item name, price and quantity before approval'});
  const now=new Date().toISOString(),next=row.revision+1;
  const approval={approvedAt:now,approvedBy:actor,approvedRevision:next};
  const payload=JSON.stringify({products:data.products,approval});
  const result=await env.DROPS_DB.prepare('UPDATE catalog_drafts SET revision=?,payload=?,updated_at=?,updated_by=? WHERE id=? AND revision=?').bind(next,payload,now,actor,id,row.revision).run();
  if(result.meta.changes!==1)return json(409,{error:'Catalog changed. Review again.'});
  await env.DROPS_DB.prepare('INSERT INTO catalog_audit(event,drop_id,actor,revision,created_at) VALUES(?,?,?,?,?)').bind('sale-approve',id,actor,next,now).run();
  return json(200,{category:body.category,revision:next,approval});
}
