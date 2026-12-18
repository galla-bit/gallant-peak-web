import {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {ManualSaleCatalog} from './ManualSaleCatalog';
import {AccessSettings,WebsiteSettings} from './WebsiteSettings';

type Piece={id:string;name:string;price:string;sizes:string;colours:string;notes:string};
type Drop={id:string;name:string;launchNote:string;pieces:Piece[]};
const storageKey='gallant-peak-drop-catalog-v1';
const serverEnabled=import.meta.env.VITE_DROP_ADMIN_ENABLED==='true';
const initialDrop:Drop={id:'first-drop',name:'First Gallant Peak Drop',launchNote:'Launching with the website',pieces:[
  {id:'white-tee',name:'White heavyweight tee',price:'80',sizes:'',colours:'White',notes:'Finished design · HTV front-right slogan and back artwork'},
  {id:'hoodie',name:'Hoodie',price:'',sizes:'',colours:'',notes:''},
  {id:'track-pants',name:'Track pants',price:'',sizes:'',colours:'',notes:''},
  {id:'bomber-jacket',name:'Bomber jacket',price:'',sizes:'',colours:'',notes:''},
]};
const menuGroups:{id:string;title:string;entries:{id:string;title:string}[]}[]=[
  {id:'website',title:'Website',entries:[{id:'drops',title:'Upcoming drops'},{id:'products',title:'Apparel products'},{id:'sale-tcg',title:'TCG products for sale'},{id:'collections',title:'Collections'},{id:'content',title:'Pages & media'}]},
  {id:'system',title:'System',entries:[{id:'access',title:'Access & settings'},{id:'shipping',title:'Shipping & pickup'},{id:'features',title:'Feature switches'}]},
  {id:'app',title:'App',entries:[{id:'tcg',title:'TCG Hunt intelligence'},{id:'notifications',title:'Notifications'},{id:'mobile',title:'Mobile app'}]},
];
function readDraft():Drop[]{try{const value=JSON.parse(localStorage.getItem(storageKey)||'null');if(parseCatalogImport(value))return value}catch{}return [initialDrop]}
function freshId(){return Math.random().toString(36).slice(2,10)}
export function parseCatalogImport(value:unknown):Drop[]|null{
  if(!Array.isArray(value)||!value.length||value.length>30)return null;
  const ids=new Set<string>();
  const validText=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max;
  for(const drop of value){
    if(!drop||typeof drop!=='object'||!validText(drop.id,80)||!drop.id||ids.has(drop.id)||!validText(drop.name,150)||!validText(drop.launchNote,250)||!Array.isArray(drop.pieces)||drop.pieces.length>100)return null;
    ids.add(drop.id);
    const pieceIds=new Set<string>();
    for(const piece of drop.pieces){
      if(!piece||typeof piece!=='object'||!validText(piece.id,80)||!piece.id||pieceIds.has(piece.id)||!validText(piece.name,150)||!validText(piece.price,30)||!validText(piece.sizes,300)||!validText(piece.colours,300)||!validText(piece.notes,2000))return null;
      if(piece.price!==''&&(!Number.isFinite(Number(piece.price))||Number(piece.price)<0))return null;
      pieceIds.add(piece.id);
    }
  }
  return value as Drop[];
}
export function DashboardPreview(){
  const [drops,setDrops]=useState<Drop[]>(readDraft);
  const [selectedDrop,setSelectedDrop]=useState('first-drop');
  const [group,setGroup]=useState('website');
  const [section,setSection]=useState('drops');
  const [saveState,setSaveState]=useState('Saved on this device');
  const [view,setView]=useState<'edit'|'preview'>('edit');
  const [reviewOpen,setReviewOpen]=useState(false);
  const [revision,setRevision]=useState(0);
  const [serverState,setServerState]=useState(serverEnabled?'Connecting to Cloudflare':'Production service not connected');
  const [publishing,setPublishing]=useState(false);
  const fileInput=useRef<HTMLInputElement>(null);
  useEffect(()=>{try{localStorage.setItem(storageKey,JSON.stringify(drops));setSaveState('Saved on this device')}catch{setSaveState('Browser storage unavailable — download a copy of your draft')}},[drops]);
  useEffect(()=>{if(!serverEnabled)return;const controller=new AbortController();fetch('/api/admin/catalog',{credentials:'same-origin',signal:controller.signal,headers:{Accept:'application/json'}}).then(async response=>{if(!response.ok)throw Error('Owner access unavailable');const data=await response.json();if(data.drops){const valid=parseCatalogImport(data.drops);if(!valid)throw Error('Invalid saved catalog');setDrops(valid);setSelectedDrop(valid[0].id)}setRevision(data.revision);setServerState(data.drops?'Saved to Cloudflare':'Ready to save first draft')}).catch(()=>{if(!controller.signal.aborted)setServerState('Cloudflare save unavailable')});return()=>controller.abort()},[]);
  const current=drops.find(d=>d.id===selectedDrop)??drops[0];
  const updateDrop=(patch:Partial<Drop>)=>{setDrops(all=>all.map(d=>d.id===current.id?{...d,...patch}:d));if(serverEnabled)setServerState('Unsaved changes')};
  const updatePiece=(id:string,patch:Partial<Piece>)=>updateDrop({pieces:current.pieces.map(piece=>piece.id===id?{...piece,...patch}:piece)});
  const addDrop=()=>{const id=freshId();setDrops(all=>[...all,{id,name:'New drop',launchNote:'Launch date to be confirmed',pieces:[]}]);setSelectedDrop(id);setGroup('website');setSection('drops');if(serverEnabled)setServerState('Unsaved changes')};
  const addPiece=()=>updateDrop({pieces:[...current.pieces,{id:freshId(),name:'New item',price:'',sizes:'',colours:'',notes:''}]});
  const removePiece=(id:string)=>updateDrop({pieces:current.pieces.filter(piece=>piece.id!==id)});
  const removeDrop=(id:string)=>{const target=drops.find(drop=>drop.id===id);if(!target||drops.length===1)return;if(!window.confirm(`Remove "${target.name}" and its ${target.pieces.length} item(s) from the draft? Save to Cloudflare afterward to apply this change across devices.`))return;const next=drops.filter(drop=>drop.id!==id);setDrops(next);if(selectedDrop===id){setSelectedDrop(next[0].id);setView('edit')}if(serverEnabled)setServerState('Unsaved changes')};
  const importDraft=async(file?:File)=>{if(!file)return;try{if(file.size>500000)throw Error('File is too large');const parsed:unknown=JSON.parse(await file.text());const valid=parseCatalogImport(parsed);if(!valid)throw Error('Invalid catalog format');setDrops(valid);setSelectedDrop(valid[0].id);setView('edit');setSaveState('Imported draft saved on this device');if(serverEnabled)setServerState('Unsaved changes')}catch{setSaveState('Import failed — select a valid Gallant Peak draft JSON file')}finally{if(fileInput.current)fileInput.current.value=''}};
  const saveServer=async()=>{if(!serverEnabled)return;setServerState('Saving…');try{const response=await fetch('/api/admin/catalog',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,drops})});const data=await response.json();if(!response.ok)throw Error(data.error||'Save failed');setRevision(data.revision);setServerState('Saved to Cloudflare')}catch(error){setServerState(error instanceof Error?error.message:'Save failed')}};
  const approveServer=async()=>{if(!serverEnabled||serverState!=='Saved to Cloudflare'||!window.confirm('Publish this approved drop to the website catalog and Latest Drops?'))return;setPublishing(true);try{const response=await fetch('/api/admin/approve',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({dropId:current.id,revision,confirmation:'APPROVE DROP'})});const data=await response.json();if(!response.ok)throw Error(data.error||'Approval failed');setServerState('Approved for Latest Drops');setReviewOpen(false)}catch(error){setServerState(error instanceof Error?error.message:'Approval failed')}finally{setPublishing(false)}};
  const download=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(drops,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='gallant-peak-upcoming-drops.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
  const activeTitle=menuGroups.flatMap(item=>item.entries).find(item=>item.id===section)?.title;
  return <main id="main-content" tabIndex={-1} className="admin dashboard">
    <div className="eyebrow">GALLANT PEAK CONTROL</div><h1>DASHBOARD</h1>
    <div className="warning">{serverEnabled?<><b>OWNER WORKSPACE · PRIVATE DRAFT</b><p>Sign-in is protected by Cloudflare Access. Your edits are copied on this device until you choose Save to Cloudflare. Approved publishing remains disabled while this drop is in preparation.</p></>:<><b>PREVIEW WORKSPACE · LOCAL DRAFT</b><p>There is no production sign-in or server save in this build. Catalog edits stay in this browser on this device. Download a copy before changing browsers or clearing site data. Nothing here publishes products or opens orders.</p></>}</div>
    <div className="dashboard-layout"><aside className="dashboard-menu" aria-label="Dashboard menus">{menuGroups.map(menu=><div className="dashboard-group" key={menu.id}><button type="button" className={group===menu.id?'selected':''} onClick={()=>{setGroup(menu.id);setSection(menu.entries[0].id)}}>{menu.title}<span aria-hidden="true">↗</span></button>{group===menu.id&&<div className="dashboard-submenu">{menu.entries.map(entry=><button type="button" key={entry.id} className={section===entry.id?'selected':''} onClick={()=>setSection(entry.id)}>{entry.title}</button>)}</div>}</div>)}<Link to="/">← Return to site</Link></aside>
    <section className="dashboard-content" aria-label={activeTitle}>{section==='drops'?<><div className="dashboard-heading"><div><div className="eyebrow">WEBSITE / UPCOMING DROPS</div><h2>DROP CATALOG</h2><p>Build the upcoming range here. Sizes, colours and prices can be filled in as they are confirmed.</p></div><button type="button" onClick={addDrop}>+ New drop</button></div>
      {drops.length>1?<div className="drop-list" aria-label="Upcoming drops"><h3>UPCOMING DROPS <small>{drops.length}</small></h3><ul>{drops.map(drop=><li key={drop.id} className={current.id===drop.id?'active':''}><div className="drop-list-details"><button type="button" aria-current={current.id===drop.id?'true':undefined} onClick={()=>{setSelectedDrop(drop.id);setView('edit')}}>{drop.name||'Unnamed drop'}</button><span>{drop.pieces.length} {drop.pieces.length===1?'item':'items'} · {drop.launchNote||'Launch to confirm'}</span></div><details className="drop-settings"><summary aria-label={`Settings for ${drop.name||'Unnamed drop'}`}>Settings ▾</summary><div><button type="button" onClick={()=>{setSelectedDrop(drop.id);setView('edit')}}>Edit drop</button><button type="button" onClick={()=>{setSelectedDrop(drop.id);setView('preview')}}>Preview drop</button><button type="button" onClick={()=>removeDrop(drop.id)}>Remove drop</button></div></details></li>)}</ul></div>:<div className="eyebrow">CURRENT DROP · {current.name}</div>}
      <div className="dashboard-tools"><span role="status">{saveState}{serverEnabled?' · '+serverState:''}</span>{serverEnabled&&<button type="button" onClick={()=>void saveServer()}>Save to Cloudflare</button>}<button type="button" onClick={()=>setView(view==='edit'?'preview':'edit')}>{view==='edit'?'Preview drop':'Edit drop'}</button><button type="button" onClick={()=>fileInput.current?.click()}>Import draft JSON</button><input ref={fileInput} type="file" accept="application/json,.json" onChange={e=>void importDraft(e.target.files?.[0])} hidden aria-label="Import draft JSON"/><button type="button" onClick={download}>Download draft JSON</button><button type="button" onClick={()=>setReviewOpen(true)}>Review approval</button></div>
      {view==='preview'?<div className="dashboard-preview" aria-label="Drop preview"><div className="eyebrow">UPCOMING DROP · DRAFT</div><h3>{current.name}</h3><p>{current.launchNote}</p><div className="drop-pieces">{current.pieces.map(piece=><article className="drop-piece" key={piece.id}><h4>{piece.name||'Unnamed item'}</h4><p>{piece.price?`NZ$${Number(piece.price).toFixed(2)}`:'Price to confirm'}</p><p>Sizes: {piece.sizes||'To confirm'} · Colours: {piece.colours||'To confirm'}</p><p>{piece.notes}</p></article>)}</div></div>:<><div className="drop-fields"><label>DROP NAME<input value={current.name} onChange={e=>updateDrop({name:e.target.value})}/></label><label>LAUNCH NOTE<input value={current.launchNote} onChange={e=>updateDrop({launchNote:e.target.value})}/></label></div>
      <div className="dashboard-heading"><div><h3>PIECES <small>{current.pieces.length}</small></h3><p>Only confirmed details need to be entered now.</p></div><button type="button" onClick={addPiece}>+ Add item</button></div>
      <div className="drop-pieces">{current.pieces.map((piece,index)=><article className="drop-piece" key={piece.id}><div className="drop-piece-number">ITEM {String(index+1).padStart(2,'0')} <button type="button" onClick={()=>{if(window.confirm('Remove this item from the draft?'))removePiece(piece.id)}}>Remove item</button></div><div className="drop-piece-fields"><label>NAME<input value={piece.name} onChange={e=>updatePiece(piece.id,{name:e.target.value})}/></label><label>PRICE · NZD<input type="number" min="0" step="0.01" value={piece.price} placeholder="To confirm" onChange={e=>updatePiece(piece.id,{price:e.target.value})}/></label><label>SIZES<input value={piece.sizes} placeholder="To confirm" onChange={e=>updatePiece(piece.id,{sizes:e.target.value})}/></label><label>COLOURS<input value={piece.colours} placeholder="To confirm" onChange={e=>updatePiece(piece.id,{colours:e.target.value})}/></label><label className="wide-field">NOTES<textarea value={piece.notes} placeholder="Artwork, material or production details" onChange={e=>updatePiece(piece.id,{notes:e.target.value})}/></label></div></article>)}</div></>}
      {reviewOpen&&<div className="dashboard-review" role="dialog" aria-modal="true" aria-label="Review drop approval"><h3>Review before approval</h3><p>{current.name} · {current.pieces.length} items</p><p>{serverEnabled?'Review the selected drop and its items before publishing. Save any changes first.':'The production save and sign-in service is still being connected. This local draft cannot publish to the website yet.'}</p><button type="button" onClick={download}>Download review copy</button>{serverEnabled&&<button type="button" disabled={publishing||serverState!=='Saved to Cloudflare'} onClick={()=>void approveServer()}>{publishing?'Approving…':'Approve drop'}</button>}<button type="button" onClick={()=>setReviewOpen(false)}>Close review</button></div>}
    </>:section==='products'?<ManualSaleCatalog key="apparel" category="apparel"/>:section==='sale-tcg'?<ManualSaleCatalog key="tcg" category="tcg"/>:section==='collections'?<WebsiteSettings kind="collections"/>:section==='content'?<WebsiteSettings kind="pages-media"/>:section==='shipping'?<WebsiteSettings kind="shipping"/>:section==='access'?<AccessSettings/>:section==='tcg'?<div className="dashboard-placeholder"><div className="eyebrow">APP / TCG HUNT</div><h2>TCG HUNT INTELLIGENCE</h2><p>Retailer stock alerts and TCG product discovery live on the public <Link to="/tcg-hunt">TCG Hunt page</Link>. Your own sealed TCG sale inventory is edited under Website → TCG products for sale. These two feeds remain separate.</p></div>:<div className="dashboard-placeholder"><div className="eyebrow">{group.toUpperCase()}</div><h2>{activeTitle}</h2><p>This dashboard area is reserved for a future connected editor. Upcoming drops can be drafted in Website now.</p></div>}</section></div>
  </main>
}
