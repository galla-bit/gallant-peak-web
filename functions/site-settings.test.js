import {describe,it,expect} from 'vitest';
import {validRows,onRequestGet,onRequestPut} from './api/admin/site-settings.js';
import {onRequestPost} from './api/admin/site-settings-approve.js';

const link={id:'instagram',name:'Instagram',path:'https://instagram.com/gallantpeak',detail:'Home and Shop',enabled:true};

describe('private website settings boundary',()=>{
  it('validates links, paths, duplicate IDs and limits',()=>{
    expect(validRows([link],'pages-media')).toBe(true);
    expect(validRows([link,link],'pages-media')).toBe(false);
    expect(validRows([{...link,path:'javascript:alert(1)'}],'pages-media')).toBe(false);
    expect(validRows([{...link,path:'https://user:pass@example.com'}],'pages-media')).toBe(false);
    expect(validRows([{...link,path:'https://ok.example',enabled:false}],'pages-media')).toBe(true);
    expect(validRows([{...link,path:'/shop'}],'collections')).toBe(true);
    expect(validRows([{...link,path:'//evil.example'}],'collections')).toBe(false);
  });
  it('denies reads, saves and approvals without a verified owner',async()=>{
    const env={DROPS_DB:{}};
    const url='https://example.pages.dev/api/admin/site-settings?kind=shipping';
    expect((await onRequestGet({request:new Request(url),env})).status).toBe(403);
    expect((await onRequestPut({request:new Request(url,{method:'PUT'}),env})).status).toBe(403);
    expect((await onRequestPost({request:new Request('https://example.pages.dev/api/admin/site-settings-approve',{method:'POST'}),env})).status).toBe(403);
  });
});
