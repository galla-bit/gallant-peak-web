// @vitest-environment jsdom
import React from 'react';
import {act,fireEvent,render,screen,cleanup,within,waitFor} from '@testing-library/react';
import {afterEach,test,expect,vi} from 'vitest';
afterEach(()=>{cleanup();localStorage.clear();vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks()});
test.each(['tcg','apparel'] as const)('each %s product setup replaces the legacy path field with its own device picker',async(category)=>{
  const product=(id:string,name:string,imageUrl='')=>({id,name,price:'40',quantity:'1',details:'',imageUrl});
  vi.stubEnv('VITE_DROP_ADMIN_ENABLED','true');
  const fetcher=vi.fn(async(input:string,options:RequestInit={})=>{
    if(options.method==='HEAD')return new Response(null,{status:input.includes('id=second')?200:404});
    if(options.method==='DELETE')return new Response(null,{status:204});
    if(options.method==='PUT')return Response.json({revision:2});
    if(input.includes('sale-catalog'))return Response.json({revision:1,approval:null,products:[product('first','First specimen','/product-image.jpg'),product('second','Second specimen','/another-image.jpg')]});
    return Response.json({notes:[]});
  });
  vi.stubGlobal('fetch',fetcher);
  const {ManualSaleCatalog}=await import('./ManualSaleCatalog');
  render(<ManualSaleCatalog category={category}/>);
  const titles=await Promise.all(['First specimen','Second specimen'].map(name=>screen.findByText(name)));
  const entries=titles.map(title=>title.closest('details')!);
  const firstThumb=within(entries[0].querySelector('summary')!).getByRole('img',{name:'Product photo'});
  const secondThumb=within(entries[1].querySelector('summary')!).getByRole('img',{name:'Product photo'});
  expect(firstThumb.getAttribute('src')).toContain('id=first');
  expect(secondThumb.getAttribute('src')).toContain('id=second');
  fireEvent.error(firstThumb);
  expect(firstThumb.getAttribute('src')).toBe('/product-image.jpg');
  expect(screen.queryByRole('button',{name:'Upload photo'})).toBeNull();
  for(const entry of entries)await act(async()=>{entry.open=true;fireEvent(entry,new Event('toggle',{bubbles:true}));});
  const one=within(entries[0]),two=within(entries[1]);
  const upload=await one.findByRole('button',{name:'Replace photo'});
  await waitFor(()=>expect((upload as HTMLButtonElement).disabled).toBe(false));
  const picker=entries[0].querySelector<HTMLInputElement>('input[type=file]')!;
  expect(picker.accept).toBe('image/*');
  const click=vi.spyOn(picker,'click');
  fireEvent.click(upload);
  expect(click).toHaveBeenCalledOnce();
  expect(one.getByAltText('Existing product photo').getAttribute('src')).toBe('/product-image.jpg');
  expect(await two.findByAltText('Saved draft product photo')).toBeTruthy();
  expect(two.queryByAltText('Existing product photo')).toBeNull();
  fireEvent.click(two.getByRole('button',{name:'Remove saved photo'}));
  await two.findByText('Photo removed.');
  const refreshed=within(entries[1].querySelector('summary')!).getByRole('img',{name:'Product photo'});
  expect(refreshed.getAttribute('src')).toContain('id=second&v=1');
  fireEvent.error(refreshed);
  expect(refreshed.getAttribute('src')).toBe('/another-image.jpg');
  expect(firstThumb.getAttribute('src')).toBe('/product-image.jpg');
  expect(screen.queryByText('IMAGE PATH · OPTIONAL')).toBeNull();
  expect(fetcher.mock.calls.filter(([,o])=>o?.method==='HEAD').map(([uri])=>uri)).toEqual([
    '/api/admin/sale-photo?category='+category+'&id=first','/api/admin/sale-photo?category='+category+'&id=second'
  ]);
  fireEvent.click(screen.getByRole('button',{name:'Save to Cloudflare'}));
  await waitFor(()=>expect(fetcher.mock.calls.some(([,o])=>o?.method==='PUT')).toBe(true));
  expect(JSON.parse(String(fetcher.mock.calls.find(([,o])=>o?.method==='PUT')?.[1]?.body)).products[0].imageUrl).toBe('/product-image.jpg');
});
