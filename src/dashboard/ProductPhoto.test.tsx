// @vitest-environment jsdom
import {render,screen,fireEvent,waitFor,cleanup} from '@testing-library/react';
import React from 'react';
import {afterEach,expect,test,vi} from 'vitest';
import {ProductPhoto} from './ProductPhoto';
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals()});
test('selecting a photo only previews it; explicit save stores it, and removal clears it', async()=>{
  const prepare=vi.fn().mockResolvedValue(new Blob(['converted'],{type:'image/png'}));
  const fetcher=vi.fn(async (_:string,opt:RequestInit)=>new Response(null,{status:opt.method==='HEAD'?404:opt.method==='PUT'?201:204}));
  vi.stubGlobal('fetch',fetcher);
  vi.stubGlobal('URL',Object.assign(class extends URL {},{createObjectURL:()=> 'blob:test-preview',revokeObjectURL:vi.fn()}));
  const notify=vi.fn();
  render(<ProductPhoto category="tcg" id="stage-item" prepare={prepare} onSavedChange={notify}/>);
  await waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByLabelText('Upload photo'),{target:{files:[new File(['photo'],'phone.jpg',{type:'image/jpeg'})]}});
  await screen.findByAltText('Selected product photo');
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(notify).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Save photo to draft'}));
  await screen.findByText('Photo saved privately.');
  expect(notify).toHaveBeenNthCalledWith(1,true);
  expect(fetcher.mock.calls[1][1].method).toBe('PUT');
  expect((fetcher.mock.calls[1][1].body as Blob).type).toBe('image/png');
  fireEvent.click(screen.getByRole('button',{name:'Remove saved photo'}));
  await screen.findByText('Photo removed.');
  expect(notify).toHaveBeenNthCalledWith(2,false);
  expect(fetcher.mock.calls[2][1].method).toBe('DELETE');
});
