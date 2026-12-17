const json=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
export {json};

function decode(part){const base=part.replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(base.padEnd(Math.ceil(base.length/4)*4,'=')))}

export async function owner(request,env){
  const token=request.headers.get('Cf-Access-Jwt-Assertion');
  const domain=env.ACCESS_TEAM_DOMAIN;
  const audience=env.ACCESS_AUD;
  const allowed=(env.OWNER_EMAILS||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean);
  if(!token||!domain||!audience||!allowed.length)return null;
  const parts=token.split('.');
  if(parts.length!==3)return null;
  try{
    const header=decode(parts[0]),claims=decode(parts[1]);
    const issuer='https://'+domain.replace(/^https?:\/\//,'').replace(/\/$/,'');
    if(header.alg!=='RS256'||!header.kid||claims.iss!==issuer||!Array.isArray(claims.aud)||!claims.aud.includes(audience)||typeof claims.email!=='string'||!allowed.includes(claims.email.toLowerCase())||typeof claims.exp!=='number'||claims.exp<=Date.now()/1000)return null;
    const keys=await fetch(issuer+'/cdn-cgi/access/certs',{cf:{cacheTtl:300}}).then(r=>r.ok?r.json():null);
    const jwk=keys?.keys?.find(k=>k.kid===header.kid&&k.kty==='RSA');
    if(!jwk)return null;
    const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    const bytes=Uint8Array.from(atob(parts[2].replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(parts[2].length/4)*4,'=')),c=>c.charCodeAt(0));
    const data=new TextEncoder().encode(parts[0]+'.'+parts[1]);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes,data)?claims.email.toLowerCase():null;
  }catch{return null}
}

export function sameOrigin(request){
  const origin=request.headers.get('Origin');
  return !origin||origin===new URL(request.url).origin;
}

export function validCatalog(value){
  if(!Array.isArray(value)||!value.length||value.length>30)return false;
  const ids=new Set();
  const text=(v,n)=>typeof v==='string'&&v.length<=n;
  for(const d of value){
    if(!d||!text(d.id,80)||!d.id||ids.has(d.id)||!text(d.name,150)||!text(d.launchNote,250)||!Array.isArray(d.pieces)||d.pieces.length>100)return false;
    ids.add(d.id);const pieceIds=new Set();
    for(const p of d.pieces){
      if(!p||!text(p.id,80)||!p.id||pieceIds.has(p.id)||!text(p.name,150)||!text(p.price,30)||!text(p.sizes,300)||!text(p.colours,300)||!text(p.notes,2000)||p.price!==''&&(!Number.isFinite(Number(p.price))||Number(p.price)<0))return false;
      pieceIds.add(p.id);
    }
  }
  return true;
}
