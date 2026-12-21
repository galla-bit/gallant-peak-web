import {describe,it,expect} from 'vitest';
import {roleForEmail,approvedRoleForEmail} from './_lib/access.js';
import {validWorkers,onRequestGet,onRequestPut} from './api/admin/operators.js';

const env={OWNER_EMAILS:'owner@example.com',SHOP_ADMIN_EMAILS:'legacy@example.com'};
describe('owner-approved worker roles',()=>{
  it('accepts only unique, bounded worker emails and valid areas',()=>{
    expect(validWorkers([{email:'worker@example.com',areas:['shop','discoveries']}],['owner@example.com'])).toBe(true);
    expect(validWorkers([{email:'owner@example.com',areas:['shop']}],['owner@example.com'])).toBe(false);
    expect(validWorkers([{email:'worker@example.com',areas:['shop']},{email:'worker@example.com',areas:['discoveries']}])).toBe(false);
    expect(validWorkers([{email:'worker@example.com',areas:['owner']}])).toBe(false);
  });
  it('makes the database authoritative after first approval and revocation',async()=>{
    const db=payload=>({prepare:()=>({first:async()=>({payload:JSON.stringify(payload)})})});
    expect(await approvedRoleForEmail('legacy@example.com',{...env,DROPS_DB:db([])})).toBeNull();
    expect(await approvedRoleForEmail('worker@example.com',{...env,DROPS_DB:db([{email:'worker@example.com',areas:['discoveries']}])})).toMatchObject({owner:false,shop:false,discoveries:true});
    expect(await approvedRoleForEmail('owner@example.com',{...env,DROPS_DB:db([])})).toMatchObject({owner:true,shop:true,discoveries:true});
    expect(roleForEmail('worker@example.com',env)).toBeNull();
  });
  it('keeps worker administration owner only',async()=>{
    const request=new Request('https://example.pages.dev/api/admin/operators');
    expect((await onRequestGet({request,env:{...env,DROPS_DB:{}}})).status).toBe(403);
    expect((await onRequestPut({request:new Request(request.url,{method:'PUT'}),env:{...env,DROPS_DB:{}}})).status).toBe(403);
  });
});
