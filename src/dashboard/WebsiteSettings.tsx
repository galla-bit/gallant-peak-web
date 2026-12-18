import {useEffect,useState} from 'react';

type Kind='collections'|'pages-media'|'shipping';
type Row={id:string;name:string;path:string;detail:string;enabled:boolean};
type Approval={approvedAt:string;approvedBy:string;approvedRevision:number};
const connected=import.meta.env.VITE_DROP_ADMIN_ENABLED==='true';
const seeds:Record<Kind,Row[]>={
  collections:[
    {id:'shop-apparel',name:'Clothing & Apparel',path:'/shop',detail:'Upcoming drop · Latest drops',enabled:true},
    {id:'shop-collectibles',name:'Collectibles & Hobbies',path:'/shop',detail:'TCG products for sale · review draft',enabled:true},
    {id:'custom',name:'Custom',path:'/custom',detail:'Custom apparel enquiries and estimates',enabled:true},
    {id:'tcg-hunt',name:'TCG Hunt',path:'/tcg-hunt',detail:'Retail stock intelligence · separate from our sale inventory',enabled:true},
    {id:'story',name:'Our Story',path:'/story',detail:'The Climb and Gallant Peak history',enabled:true},
    {id:'contact',name:'Contact',path:'/contact',detail:'Enquiries and social contact links',enabled:true},
  ],
  'pages-media':[
    {id:'instagram',name:'Instagram',path:'',detail:'Home, Our Story and Shop social links',enabled:false},
    {id:'facebook',name:'Facebook',path:'',detail:'Home, Our Story and Shop social links',enabled:false},
    {id:'tiktok',name:'TikTok',path:'',detail:'Home and apparel media',enabled:false},
    {id:'youtube',name:'YouTube',path:'',detail:'Our Story and video media',enabled:false},
    {id:'discord',name:'Discord',path:'',detail:'TCG Hunt community · webhook delivery configured separately',enabled:false},
  ],
  shipping:[
    {id:'nz-shipping',name:'New Zealand shipping',path:'NZ',detail:'Price and dispatch time to confirm',enabled:false},
    {id:'local-pickup',name:'Whanganui pickup',path:'Whanganui',detail:'Location, availability and instructions to confirm',enabled:false},
    {id:'international',name:'International shipping',path:'International',detail:'Rates and destinations to confirm',enabled:false},
  ],
};
const meta={collections:{title:'Collections',hint:'These match the public website sections. Edit the labels and descriptions, then review before approving.'},'pages-media':{title:'Pages & media',hint:'Add official social URLs and choose whether each link is ready for the website. Approval stores a reviewed configuration; posting to external feeds is a separate action.'},shipping:{title:'Shipping & pickup',hint:'Prepare delivery and pickup options with their locations, rates and instructions before opening orders.'}};
const key=(kind:Kind)=>`gallant-peak-${kind}-draft-v1`;
function valid(value:unknown):value is Row[]{return Array.isArray(value)&&value.length<=50&&value.every(r=>r&&typeof r.id==='string'&&r.id.length<=80&&r.id!==''&&typeof r.name==='string'&&r.name.length<=150&&typeof r.path==='string'&&r.path.length<=500&&typeof r.detail==='string'&&r.detail.length<=1000&&typeof r.enabled==='boolean');}
function load(kind:Kind):Row[]{try{const v=JSON.parse(localStorage.getItem(key(kind))||'null');if(valid(v))return v}catch{}return seeds[kind]}
function safeUrl(value:string){try{const u=new URL(value);return u.protocol==='https:'&&u.username===''&&u.password===''}catch{return false}}

export function WebsiteSettings({kind}:{kind:Kind}){
  const [rows,setRows]=useState<Row[]>(()=>load(kind));
  const [revision,setRevision]=useState(0);
  const [approval,setApproval]=useState<Approval|null>(null);
  const [status,setStatus]=useState(connected?'Loading Cloudflare draft':'Saved on this device');
  const [dirty,setDirty]=useState(false);
  const [busy,setBusy]=useState(false);
  const [selected,setSelected]=useState('shop-apparel');
  useEffect(()=>{try{localStorage.setItem(key(kind),JSON.stringify(rows))}catch{}},[kind,rows]);
  useEffect(()=>{if(!connected)return;const controller=new AbortController();fetch(`/api/admin/site-settings?kind=${kind}`,{credentials:'same-origin',signal:controller.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Service unavailable');return d}).then(d=>{if(controller.signal.aborted)return;if(d.rows!==null){if(!valid(d.rows))throw Error('Saved settings invalid');setRows(d.rows)}setRevision(d.revision);setApproval(d.approval);setStatus(d.rows===null?'Review seed settings · save when ready':d.approval?'Approved configuration':'Saved to Cloudflare')}).catch(e=>{if(!controller.signal.aborted)setStatus(e.message)});return()=>controller.abort()},[kind]);
  const change=(id:string,patch:Partial<Row>)=>{setRows(all=>all.map(r=>r.id===id?{...r,...patch}:r));setDirty(true);setApproval(null);setStatus('Unsaved changes')};
  const add=()=>{setRows(all=>[...all,{id:crypto.randomUUID(),name:'New option',path:'',detail:'',enabled:false}]);setDirty(true);setApproval(null);setStatus('Unsaved changes')};
  const remove=(id:string)=>{if(!window.confirm('Remove this draft row?'))return;setRows(all=>all.filter(r=>r.id!==id));setDirty(true);setApproval(null);setStatus('Unsaved changes')};
  const save=async()=>{if(!connected)return;setBusy(true);try{const r=await fetch(`/api/admin/site-settings?kind=${kind}`,{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,rows})});const d=await r.json();if(!r.ok)throw Error(d.error||'Save failed');setRevision(d.revision);setDirty(false);setStatus('Saved to Cloudflare')}catch(e){setStatus(e instanceof Error?e.message:'Save failed')}finally{setBusy(false)}};
  const approve=async()=>{if(!connected||dirty||revision<1)return;if(!window.confirm(`Approve ${meta[kind].title} settings as reviewed? This does not open orders or post to external channels.`))return;setBusy(true);try{const r=await fetch('/api/admin/site-settings-approve',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind,revision,confirmation:`APPROVE ${kind.toUpperCase()}`})});const d=await r.json();if(!r.ok)throw Error(d.error||'Approval failed');setRevision(d.revision);setApproval(d.approval);setStatus('Approved configuration')}catch(e){setStatus(e instanceof Error?e.message:'Approval failed')}finally{setBusy(false)}};
  return <div className="site-settings"><div className="eyebrow">{kind==='shipping'?'SYSTEM':'WEBSITE'} / {meta[kind].title.toUpperCase()}</div><h2>{meta[kind].title}</h2><p>{meta[kind].hint}</p><div className="dashboard-tools"><span role="status">{status}{approval?` · ${new Date(approval.approvedAt).toLocaleDateString()}`:''}</span><button type="button" onClick={()=>{add();if(kind==='collections')setSelected('')}}>+ Add {kind==='shipping'?'option':'entry'}</button>{connected&&<><button type="button" disabled={busy} onClick={()=>void save()}>Save to Cloudflare</button><button type="button" disabled={busy||dirty||revision<1||!!approval} onClick={()=>void approve()}>Review & approve</button></>}</div>{kind==='collections'&&<div className="collection-submenus" aria-label="Website collection sections">{rows.map(row=><button type="button" key={row.id} aria-pressed={selected===row.id} onClick={()=>setSelected(row.id)}>{row.name||'Unnamed collection'}</button>)}</div>}<div className="site-settings-list">{rows.filter(row=>kind!=='collections'||!selected||row.id===selected).map(row=><article key={row.id}><div className="site-settings-fields"><label>NAME<input value={row.name} maxLength={150} onChange={e=>change(row.id,{name:e.target.value})}/></label><label>{kind==='pages-media'?'OFFICIAL HTTPS URL':kind==='shipping'?'ZONE OR PICKUP AREA':'WEBSITE PATH'}<input value={row.path} maxLength={500} placeholder={kind==='pages-media'?'https://…':kind==='shipping'?'NZ or Whanganui':'/shop'} onChange={e=>change(row.id,{path:e.target.value})}/></label><label className="wide-field">{kind==='shipping'?'RATE, TIMING & INSTRUCTIONS':'DESCRIPTION & WEBSITE PLACEMENT'}<textarea value={row.detail} maxLength={1000} onChange={e=>change(row.id,{detail:e.target.value})}/></label></div><div className="site-settings-row-actions"><label><input type="checkbox" checked={row.enabled} onChange={e=>change(row.id,{enabled:e.target.checked})}/> {kind==='shipping'?'Offer when ready':'Show when published'}</label><button type="button" onClick={()=>{remove(row.id);if(selected===row.id)setSelected('')}}>Remove</button></div>{kind==='pages-media'&&row.enabled&&row.path&&!safeUrl(row.path)&&<p role="alert">Use a complete HTTPS URL before approval.</p>}</article>)}</div></div>;
}

export function AccessSettings(){
  const [session,setSession]=useState<{email:string;storageConfigured:boolean;authMethod:string;twoFactorConfigured:boolean}|null>(null);
  const [status,setStatus]=useState(connected?'Checking operator session':'Production access unavailable in preview');
  const check=()=>{if(!connected)return;fetch('/api/admin/session',{credentials:'same-origin'}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error||'Session unavailable');return d}).then(d=>{setSession(d);setStatus('Verified operator session')}).catch(e=>{setSession(null);setStatus(e.message)})};
  useEffect(()=>{check()},[]);
  return <div className="site-settings"><div className="eyebrow">SYSTEM / ACCESS & SETTINGS</div><h2>Access & settings</h2><p>Owner dashboard access is enforced by Cloudflare Access and verified again by the API. Operator changes must be applied to both the Access policy and owner email configuration.</p><div className="settings"><div>Session <span>{status}</span></div><div>Signed in as <span>{session?.email||'—'}</span></div><div>Sign-in <span>{session?.authMethod||'Cloudflare Access email code'}</span></div><div>Owner operators <span>Gallantpeak26@gmail.com · gatorway344@gmail.com</span></div><div>Dashboard save <span>{session?.storageConfigured?'Cloudflare D1 connected':'Status unavailable'}</span></div><div>Additional 2FA <span>{session?.twoFactorConfigured?'Connected':'Not connected'}</span></div><div>Public checkout <span>Not open</span></div></div><div className="dashboard-tools"><button type="button" onClick={check}>Check session</button>{connected&&<a className="button" href="/cdn-cgi/access/logout">Sign out</a>}</div><p>Use Website menus to edit catalogs and social links. Shipping & pickup options are in System. Security changes require a verified operator workflow before they can be edited here.</p></div>
}
