import {describe,it,expect} from 'vitest';
import {validSaleProducts,onRequestGet,onRequestPut} from './api/admin/sale-catalog.js';
import {onRequestPost} from './api/admin/sale-approve.js';

const product={id:'tee',name:'White heavyweight tee',price:'80',quantity:'1',details:'Manual review item',imageUrl:''};

describe('manual sale catalog boundary',()=>{
  it('validates finite NZD prices and whole quantities without duplicate IDs',()=>{
    expect(validSaleProducts([product])).toBe(true);
    expect(validSaleProducts([product,product])).toBe(false);
    expect(validSaleProducts([{...product,price:'NaN'}])).toBe(false);
    expect(validSaleProducts([{...product,price:'80.999'}])).toBe(false);
    expect(validSaleProducts([{...product,quantity:'1.5'}])).toBe(false);
    expect(validSaleProducts([{...product,imageUrl:'https://other.example/image.jpg'}])).toBe(false);
  });
  it('requires verified owner identity for reading, saving and approving',async()=>{
    const request=new Request('https://example.pages.dev/api/admin/sale-catalog?category=tcg');
    const env={DROPS_DB:{}};
    expect((await onRequestGet({request,env})).status).toBe(403);
    expect((await onRequestPut({request:new Request(request.url,{method:'PUT'}),env})).status).toBe(403);
    expect((await onRequestPost({request:new Request('https://example.pages.dev/api/admin/sale-approve',{method:'POST'}),env})).status).toBe(403);
  });
});
