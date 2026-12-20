import {useEffect,useState} from 'react';
import {OwnerComments,useOwnerComments} from './OwnerComments';
import {ProductPhoto,ProductPhotoThumbnail} from './ProductPhoto';

type Category='apparel'|'tcg';
type Product={id:string;name:string;price:string;quantity:string;details:string;imageUrl:string};
type Approval={approvedAt:string;approvedBy:string;approvedRevision:number};
const serverEnabled=import.meta.env.VITE_DROP_ADMIN_ENABLED==='true';
const item=(id:string,name:string,price:string,quantity:string,details=''):Product=>({id,name,price,quantity,details,imageUrl:''});
const seeds:Record<Category,Product[]>={
  apparel:[
    item('white-heavyweight-tee','Gallant Peak white heavyweight tee','80','','First drop · oversized fit · HTV front-right slogan and mountain/river back artwork. Sizes to confirm.'),
    item('first-drop-hoodie','First-drop hoodie','','','Design, sizes, colours and price to confirm.'),
    item('first-drop-track-pants','First-drop track pants','','','Design, sizes, colours and price to confirm.'),
    item('first-drop-bomber','First-drop bomber jacket','','','Design, sizes, colours and price to confirm.'),
  ],
  tcg:[
    item('30th-etb','30th Celebrations ETB','200','1'),
    item('30th-booster-bundle','30th Celebrations booster bundle','100','2','Price each.'),
    item('30th-upc-day','30th Celebrations UPC — Day','650','1'),
    item('30th-upc-night','30th Celebrations UPC — Night','700','1'),
    item('30th-figure-mewtwo','30th Celebrations Mewtwo figure collection','100','1'),
    item('30th-figure-ditto','30th Celebrations Ditto figure collection','140','1'),
    item('30th-battle-day','30th Celebrations battle box — Day','','2'),
    item('30th-battle-night','30th Celebrations battle box — Night','','1'),
    item('30th-booster-tin','30th Celebrations booster tin','70','4','Larger tin · price each.'),
    item('30th-mini-tin','30th Celebrations mini tin','40','2','Price each.'),
    item('delta-etb','Delta Reign ETB','150','2','Price each.'),
    item('delta-bundle','Delta Reign booster bundle','80','6','Price each.'),
    item('ascended-bundle','Ascended Heroes / Focused Fighters booster bundle','350','1'),
    item('shrouded-bundle','Shrouded Fables booster bundle','80','1'),
    item('santa-cruz-blind','Santa Cruz × Pokémon blind deck','','2'),
    item('santa-cruz-espeon','Santa Cruz × Pokémon Espeon deck','','2'),
    item('santa-cruz-umbreon','Santa Cruz × Pokémon Umbreon deck','','1'),
    item('moltres-tin','Moltres tin','','2'),
  ],
};
function valid(value:unknown):value is Product[]{
  if(!Array.isArray(value)||value.length>100)return false;
  const ids=new Set<string>();
  return value.every(p=>{if(!p||typeof p!=='object'||typeof p.id!=='string'||!p.id||ids.has(p.id))return false;ids.add(p.id);return ['name','price','quantity','details','imageUrl'].every(k=>typeof p[k]==='string')});
}
const storageKey=(category:Category)=>'gallant-peak-manual-sale-'+category+'-v1';
function misfiled(value:Product[],category:Category){
  if(!value.length)return false;
  const other=category==='tcg'?'apparel':'tcg';
  const otherIds=new Set(seeds[other].map(p=>p.id));
  return value.every(p=>otherIds.has(p.id));
}
function initial(category:Category):Product[]{try{const v=JSON.parse(localStorage.getItem(storageKey(category))||'null');if(valid(v)&&!misfiled(v,category))return v}catch{}return seeds[category]}

export function ManualSaleCatalog({category}:{category:Category}){
  const comments=useOwnerComments('shop');
  const [products,setProducts]=useState<Product[]>(()=>initial(category));
  const [revision,setRevision]=useState(0);
  const [approval,setApproval]=useState<Approval|null>(null);
  const [state,setState]=useState(serverEnabled?'Loading saved catalog':'Local review draft');
  const [dirty,setDirty]=useState(false);
  const [review,setReview]=useState(false);
  const [busy,setBusy]=useState(false);
  const [photoVersions,setPhotoVersions]=useState<Record<string,number>>({});
  const [photoRows,setPhotoRows]=useState<Record<string,boolean>>({});
  useEffect(()=>{try{localStorage.setItem(storageKey(category),JSON.stringify(products))}catch{}},[category,products]);
  useEffect(()=>{
    if(!serverEnabled)return;
    const controller=new AbortController();
    setState('Loading saved catalog');
    fetch('/api/admin/sale-catalog?category='+category,{credentials:'same-origin',signal:controller.signal,headers:{Accept:'application/json'}})
      .then(async r=>{if(!r.ok)throw Error('Cloudflare catalog unavailable');return r.json()})
      .then(data=>{if(controller.signal.aborted)return;
        if(data.products!==null){
          if(!valid(data.products))throw Error('Saved catalog invalid');
          if(misfiled(data.products,category)){
            setProducts(seeds[category]);setRevision(data.revision);setApproval(null);setDirty(true);
            setState('Wrong-category seed found in Cloudflare · review the corrected list, then save');
            return;
          }
          setProducts(data.products);
        }
        setRevision(data.revision);setApproval(data.approval);setDirty(false);
        setState(data.products===null?'Review seed list · save when ready':data.approval?'Approved manual catalog':'Saved to Cloudflare');
      })
      .catch(e=>{if(!controller.signal.aborted)setState(e instanceof Error?e.message:'Cloudflare catalog unavailable')});
    return()=>controller.abort();
  },[category]);
  const changed=()=>{setDirty(true);setApproval(null);setState('Unsaved changes')};
  const update=(id:string,patch:Partial<Product>)=>{setProducts(all=>all.map(p=>p.id===id?{...p,...patch}:p));changed()};
  const add=()=>{setProducts(all=>[...all,item(crypto.randomUUID(),'New product','','')]);changed()};
  const remove=(p:Product)=>{if(!window.confirm('Remove "'+p.name+'" from this manual sale draft?'))return;setProducts(all=>all.filter(x=>x.id!==p.id));changed()};
  const save=async()=>{
    if(!serverEnabled||busy)return;setBusy(true);setState('Saving…');
    try{const r=await fetch('/api/admin/sale-catalog?category='+category,{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,products})});const data=await r.json();if(!r.ok)throw Error(data.error||'Save failed');setRevision(data.revision);setApproval(null);setDirty(false);setState('Saved to Cloudflare')}
    catch(e){setState(e instanceof Error?e.message:'Save failed')}finally{setBusy(false)}
  };
  const missing=products.filter(p=>!p.name.trim()||p.price===''||p.quantity==='');
  const approve=async()=>{
    if(!serverEnabled||busy||dirty||revision<1||missing.length||!products.length)return;
    if(!window.confirm('Approve this saved '+category+' manual-sale catalog? This does not publish products or alter automatic updates.'))return;
    setBusy(true);setState('Approving…');
    try{const r=await fetch('/api/admin/sale-approve',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({category,revision,confirmation:'APPROVE '+category.toUpperCase()})});const data=await r.json();if(!r.ok)throw Error(data.error||'Approval failed');setRevision(data.revision);setApproval(data.approval);setReview(false);setState('Approved manual catalog')}
    catch(e){setState(e instanceof Error?e.message:'Approval failed')}finally{setBusy(false)}
  };
  return <div className="manual-sale">
    <div className="eyebrow">{category==='apparel'?'WEBSITE / PRODUCTS & STOCK':'WEBSITE / TCG PRODUCTS FOR SALE'}</div>
    <h2>{category==='apparel'?'APPAREL PRODUCTS':'TCG SALE PRODUCTS'}</h2>
    <p>{category==='tcg'?'Gallant Peak-owned sale products are separate from TCG Hunt Radar and automatic retailer updates.':'Review first-drop garments and confirm stock, price and product details.'} This section approval records a manual snapshot; it does not publish products.</p>
    <div className="manual-sale-actions"><span role="status">{state}{approval&&!dirty?' · approved '+new Date(approval.approvedAt).toLocaleString():''}</span><button type="button" onClick={add}>+ Add product</button>{serverEnabled&&<button type="button" disabled={busy||state==='Loading saved catalog'} onClick={()=>void save()}>Save to Cloudflare</button>}<button type="button" onClick={()=>setReview(true)}>Review approval</button></div>
    <ul className="manual-sale-list">{products.map(p=><li key={p.id}><details onToggle={event=>{const open=event.currentTarget.open;setPhotoRows(value=>value[p.id]===open?value:{...value,[p.id]:open})}}><summary><ProductPhotoThumbnail key={category+':'+p.id+':'+(photoVersions[p.id]??0)+':'+p.imageUrl} category={category} id={p.id} legacyPhoto={p.imageUrl} remoteEnabled={serverEnabled} version={photoVersions[p.id]??0}/><strong>{p.name||'Unnamed product'}</strong><span>{p.price?`NZ$${Number(p.price).toFixed(2)}`:'Price to confirm'} · {p.quantity===''?'Quantity to confirm':p.quantity+' in stock'}</span></summary><div className="manual-sale-fields"><label>PRODUCT NAME<input value={p.name} maxLength={150} onChange={e=>update(p.id,{name:e.target.value})}/></label><label>PRICE · NZD<input type="number" min="0" step="0.01" value={p.price} onChange={e=>update(p.id,{price:e.target.value})}/></label><label>QUANTITY<input type="number" min="0" step="1" value={p.quantity} onChange={e=>update(p.id,{quantity:e.target.value})}/></label>{serverEnabled&&photoRows[p.id]&&<ProductPhoto key={category+':'+p.id} category={category} id={p.id} legacyPhoto={p.imageUrl} onRemoveLegacy={()=>update(p.id,{imageUrl:''})} onSavedChange={()=>setPhotoVersions(versions=>({...versions,[p.id]:(versions[p.id]??0)+1}))}/>}<label className="wide-field">DETAILS<textarea value={p.details} maxLength={2000} onChange={e=>update(p.id,{details:e.target.value})}/></label><small>Item ID: {p.id}</small><OwnerComments notes={comments} targetType="product" targetId={p.id}/><button type="button" onClick={()=>remove(p)}>Remove product</button></div></details></li>)}</ul>
    {review&&<div className="dashboard-review" role="dialog" aria-modal="true" aria-label={'Review '+category+' approval'}><h3>Review {category} approval</h3><p>{products.length} manually entered products · {missing.length} missing a name, price or quantity.</p>{missing.length>0&&<p>Complete: {missing.map(p=>p.name||'Unnamed product').join(', ')}</p>}<p>Save the current version before approval. Approval records this category only. Automatic stock updates and website publishing remain separate.</p>{approval&&!dirty&&<p>Approved by {approval.approvedBy} at {new Date(approval.approvedAt).toLocaleString()}.</p>}<button type="button" disabled={!serverEnabled||busy||dirty||revision<1||missing.length>0||products.length===0||Boolean(approval)} onClick={()=>void approve()}>Approve manual catalog</button><button type="button" onClick={()=>setReview(false)}>Close review</button></div>}
  </div>
}
