// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

afterEach(()=>{cleanup();vi.unstubAllGlobals();vi.unstubAllEnvs()});

it.each([
  [{owner:false,shop:true,discoveries:false},'Website','GallantDiscoveries'],
  [{owner:false,shop:false,discoveries:true},'GallantDiscoveries','Website'],
])('shows only the operator workspace granted by the verified session',async(roles,visible,hidden)=>{
  vi.stubEnv('VITE_DROP_ADMIN_ENABLED','true');
  vi.stubGlobal('fetch',vi.fn(async(url:string)=>new Response(JSON.stringify(String(url).includes('/session')?{roles,email:'operator@example.com'}:{revision:0,drops:null,watches:[]}),{status:200,headers:{'content-type':'application/json'}})));
  const {DashboardPreview}=await import('./DashboardPreview');
  render(<MemoryRouter><DashboardPreview/></MemoryRouter>);
  expect(await screen.findByRole('button',{name:new RegExp(visible)})).toBeTruthy();
  expect(screen.queryByRole('button',{name:new RegExp(hidden)})).toBeNull();
  expect(screen.queryByRole('button',{name:/Owner/})).toBeNull();
});
