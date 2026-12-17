import {describe,expect,it} from 'vitest';
import {parsePublicDrops} from './publicDrops';

const released={schema:'gallant-peak-public-drops/v1',drops:[{id:'first',name:'First Gallant Peak Drop',status:'released',publishedAt:'2026-12-01T00:00:00Z',pieces:[{id:'tee',name:'White heavyweight tee',priceNzd:80,imageUrl:'/assets/tee.jpg'}]}]};
describe('public latest drops',()=>{
  it('accepts a released catalog projection',()=>{expect(parsePublicDrops(released)?.[0].pieces[0].priceNzd).toBe(80)});
  it('fails closed on drafts and invalid schemas',()=>{expect(parsePublicDrops({...released,drops:[{...released.drops[0],status:'approved'}]})).toBeNull();expect(parsePublicDrops({...released,schema:'unknown'})).toBeNull()});
  it('rejects external image URLs',()=>{expect(parsePublicDrops({...released,drops:[{...released.drops[0],pieces:[{...released.drops[0].pieces[0],imageUrl:'https://external.example/image.jpg'}]}]})).toBeNull()});
});
