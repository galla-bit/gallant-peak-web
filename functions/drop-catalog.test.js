import {describe,it,expect} from 'vitest';
import {validCatalog,owner} from './_lib/access.js';
import {onRequestGet} from './api/public/v1/drops.js';
import {onRequestPost} from './api/admin/approve.js';

const draft=[{id:'first-drop',name:'First Drop',launchNote:'Launching with website',pieces:[{id:'tee',name:'White tee',price:'80',sizes:'',colours:'White',notes:''}]}];

describe('drop catalog boundary',()=>{
  it('accepts the first drop and rejects duplicate items or bad prices',()=>{
    expect(validCatalog(draft)).toBe(true);
    expect(validCatalog([{...draft[0],pieces:[draft[0].pieces[0],draft[0].pieces[0]]}])).toBe(false);
    expect(validCatalog([{...draft[0],pieces:[{...draft[0].pieces[0],price:'NaN'}]}])).toBe(false);
  });
  it('fails closed without Access identity',async()=>{
    expect(await owner(new Request('https://example.pages.dev/api/admin/catalog'),{OWNER_EMAILS:'owner@example.com'})).toBeNull();
    const response=await onRequestPost({request:new Request('https://example.pages.dev/api/admin/approve',{method:'POST'}),env:{ENABLE_DROP_PUBLISH:'true'}});
    expect(response.status).toBe(403);
  });
  it('keeps public releases empty while publishing is disabled',async()=>{
    const response=await onRequestGet({request:new Request('https://example.pages.dev/api/public/v1/drops'),env:{ENABLE_DROP_PUBLISH:'false'}});
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({schema:'gallant-peak-public-drops/v1',drops:[]});
  });
});
