// @vitest-environment jsdom
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {HashRouter} from 'react-router-dom';
import App from '../App';

const url = '/api/admin/session';
const link = {name: 'Back to dashboard'};
const response = (roles: object) => new Response(JSON.stringify({roles}), {headers:{'Content-Type':'application/json'}});
const open = () => render(<HashRouter><App/></HashRouter>);
const fetcher = vi.fn<typeof fetch>();
beforeEach(() => {
  vi.stubEnv('VITE_DROP_ADMIN_ENABLED','true');
  fetcher.mockReset();
  vi.stubGlobal('fetch',fetcher);
  vi.spyOn(window,'scrollTo').mockImplementation(()=>{});
  history.replaceState(null,'','/#/');
});
afterEach(() => {cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks()});

it.each(['owner','shop','discoveries'])('shows the dashboard link for verified %s',async role=>{
  fetcher.mockResolvedValue(response({[role]:true}));
  open();
  const anchor=await screen.findByRole('link',link);
  expect(anchor.getAttribute('href')).toBe('#/admin');
  expect(fetcher).toHaveBeenCalledWith(url,expect.objectContaining({credentials:'same-origin',cache:'no-store',redirect:'error'}));
});
it('navigates to the dashboard and back to the private site',async()=>{
  fetcher.mockImplementation(async input=>input===url?response({discoveries:true}):new Response('{}',{status:404}));
  open();
  fireEvent.click(await screen.findByRole('link',link));
  expect(window.location.hash).toBe('#/admin');
  fireEvent.click(await screen.findByRole('link',{name:/return to site/i}));
  expect(window.location.hash).toBe('#/');
  expect(await screen.findByRole('link',link)).toBeTruthy();
});
it.each([401,403,500])('hides the link for HTTP %s',async status=>{
  fetcher.mockResolvedValue(new Response('{}',{status}));
  open();
  await waitFor(()=>expect(fetcher).toHaveBeenCalledWith(url,expect.anything()));
  expect(screen.queryByRole('link',link)).toBeNull();
});
it.each([{}, {shop:'true'}, {owner:false,shop:false,discoveries:false}])('requires an explicit approved role: %j',async roles=>{
  fetcher.mockResolvedValue(response(roles));
  open();
  await waitFor(()=>expect(fetcher).toHaveBeenCalledWith(url,expect.anything()));
  expect(screen.queryByRole('link',link)).toBeNull();
});
it('removes a previously visible link when a restored page rechecks a revoked role',async()=>{
  fetcher.mockResolvedValue(response({shop:true}));
  open();
  expect(await screen.findByRole('link',link)).toBeTruthy();
  fetcher.mockResolvedValue(new Response('{}',{status:403}));
  fireEvent(window,new Event('pageshow'));
  await waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole('link',link)).toBeNull();
});
it('keeps the public build free of the link and the session lookup',()=>{
  vi.stubEnv('VITE_DROP_ADMIN_ENABLED','false');
  open();expect(screen.queryByRole('link',link)).toBeNull();expect(fetcher).not.toHaveBeenCalled();
});
