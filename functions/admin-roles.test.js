import {describe,it,expect} from 'vitest';
import {roleForEmail,owner,shopAdmin,discoveriesDeveloper} from './_lib/access.js';
import {validWatchDrafts,onRequestGet,onRequestPut} from './api/admin/gd-watches.js';
import {validOwnerNotes,activeNotes,onRequestGet as getNotes,onRequestPut as putNotes} from './api/admin/owner-notes.js';
import {onRequestGet as getWorkerNotes} from './api/admin/worker-notes.js';
import {onRequestGet as getActivity} from './api/admin/owner-activity.js';
import {configuredWorkers} from './api/admin/session.js';

const env={OWNER_EMAILS:'Gallantpeak26@gmail.com,gatorway344@gmail.com',SHOP_ADMIN_EMAILS:'shop@example.com',DISCOVERIES_DEVELOPER_EMAILS:'dev@example.com'};
describe('admin role separation',()=>{
  it('lists worker management areas once and excludes owner identities',()=>{
    expect(configuredWorkers({...env,SHOP_ADMIN_EMAILS:'shop@example.com,DEV@example.com,Gallantpeak26@gmail.com',DISCOVERIES_DEVELOPER_EMAILS:'dev@example.com,dev@example.com'})).toEqual([
      {email:'dev@example.com',areas:['shop','discoveries']},
      {email:'shop@example.com',areas:['shop']},
    ]);
  });
  it('gives owners both workspaces and isolates shop/developer allowlists',()=>{
    expect(roleForEmail('GALLANTPEAK26@gmail.com',env)).toMatchObject({owner:true,shop:true,discoveries:true});
    expect(roleForEmail('shop@example.com',env)).toMatchObject({owner:false,shop:true,discoveries:false});
    expect(roleForEmail('dev@example.com',env)).toMatchObject({owner:false,shop:false,discoveries:true});
    expect(roleForEmail('stranger@example.com',env)).toBeNull();
  });
  it('denies missing signed identity for every role',async()=>{
    const request=new Request('https://example.pages.dev/api/admin/gd-watches');
    expect(await owner(request,env)).toBeNull();
    expect(await shopAdmin(request,env)).toBeNull();
    expect(await discoveriesDeveloper(request,env)).toBeNull();
    expect((await onRequestGet({request,env:{...env,DROPS_DB:{}}})).status).toBe(403);
    expect((await onRequestPut({request:new Request(request.url,{method:'PUT'}),env:{...env,DROPS_DB:{}}})).status).toBe(403);
  });
  it('permits bounded drafts and rejects invalid URLs, sources and intervals',()=>{
    const w={id:'w1',name:'30th bundle',kind:'product',source:'farmers',intervalMinutes:5,productId:'123',url:'https://www.farmers.co.nz/product',audience:'general',online:true,stores:false,regions:'',mode:'search',query:'',include:[],exclude:[],rules:['availability'],destinations:[]};
    expect(validWatchDrafts([w])).toBe(true);
    expect(validWatchDrafts([w,w])).toBe(false);
    expect(validWatchDrafts([{...w,url:'http://example.com'}])).toBe(false);
    expect(validWatchDrafts([{...w,source:'unknown'}])).toBe(false);
    expect(validWatchDrafts([{...w,intervalMinutes:0}])).toBe(false);
  });
  it('keeps named worker notes and activity owner only',async()=>{
    const note={id:'n1',workerName:'Worker',workerEmail:'worker@example.com',area:'shop',targetType:'product',targetId:'30th-etb',note:'Prepare stock review',updatedAt:'2026-12-19T00:00:00Z'};
    expect(validOwnerNotes([note])).toBe(true);
    expect(validOwnerNotes([note,note])).toBe(false);
    expect(validOwnerNotes([{...note,note:'x'.repeat(3001)}])).toBe(false);
    const now=Date.parse('2026-12-19T00:00:00Z');
    expect(activeNotes([{...note,expiresAt:new Date(now+48*60*60*1000).toISOString()}],now)).toHaveLength(1);
    expect(activeNotes([{...note,expiresAt:new Date(now+48*60*60*1000).toISOString()}],now+48*60*60*1000)).toHaveLength(0);
    const request=new Request('https://example.pages.dev/api/admin/owner-notes');
    const dbEnv={...env,DROPS_DB:{}};
    expect((await getNotes({request,env:dbEnv})).status).toBe(403);
    expect((await putNotes({request:new Request(request.url,{method:'PUT'}),env:dbEnv})).status).toBe(403);
    expect((await getActivity({request:new Request('https://example.pages.dev/api/admin/owner-activity'),env:dbEnv})).status).toBe(403);
    expect((await getWorkerNotes({request:new Request('https://example.pages.dev/api/admin/worker-notes?area=shop'),env:dbEnv})).status).toBe(403);
  });
});
