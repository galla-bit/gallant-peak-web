export async function onRequestGet({request,env}){
  const origin=request.headers.get('Origin');
  const allowed=origin&&origin===env.PUBLIC_SHOP_ORIGIN?origin:null;
  const headers={'content-type':'application/json; charset=utf-8','cache-control':'public, max-age=60','x-content-type-options':'nosniff',...(allowed?{'access-control-allow-origin':allowed,'vary':'Origin'}:{})};
  if(!env.DROPS_DB||env.ENABLE_DROP_PUBLISH!=='true')return new Response(JSON.stringify({schema:'gallant-peak-public-drops/v1',drops:[]}),{headers});
  const {results}=await env.DROPS_DB.prepare('SELECT payload FROM catalog_releases ORDER BY published_at DESC LIMIT 30').all();
  return new Response(JSON.stringify({schema:'gallant-peak-public-drops/v1',drops:results.map(row=>JSON.parse(row.payload))}),{headers});
}
