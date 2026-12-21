import {operator} from './_lib/access.js';
export async function onRequestGet({request,env}){
  if(!await operator(request,env))return new Response('Owner sign-in required',{status:403,headers:{'cache-control':'no-store'}});
  return env.ASSETS.fetch(new URL('/index.html',request.url));
}
