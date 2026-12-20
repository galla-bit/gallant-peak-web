import {useEffect,useId,useRef,useState} from 'react';

const limit=512*1024;
async function encodePhoto(file:File):Promise<Blob>{
  if(file.size>20*1024*1024)throw Error('Choose a photo smaller than 20 MB.');
  if(!file.type.startsWith('image/')||['image/svg+xml','image/gif'].includes(file.type))throw Error('Choose a still photo such as JPG or PNG.');
  const source=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=source;
    try{await image.decode()}catch{throw Error('This device could not open that photo. Try a JPG or PNG copy.')}
    const {naturalWidth:w,naturalHeight:h}=image;
    if(!w||!h||w*h>48_000_000)throw Error('Choose a smaller photo.');
    for(const edge of [1200,960,768,576,432,320]){
      const ratio=Math.min(1,edge/Math.max(w,h));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));
      const context=canvas.getContext('2d');
      if(!context)throw Error('Photo preview is unavailable in this browser.');
      context.drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/png'));
      canvas.width=1;canvas.height=1;
      if(blob?.type==='image/png'&&blob.size<=limit)return blob;
    }
    throw Error('This photo could not be reduced for upload.');
  }finally{URL.revokeObjectURL(source)}
}

type PhotoIdentity={category:'tcg'|'apparel';id:string};
export const salePhotoEndpoint=({category,id}:PhotoIdentity)=>'/api/admin/sale-photo?'+new URLSearchParams({category,id});
function legacyPath(value:string){
  return /^\/(?!\/)[A-Za-z0-9_./% -]+\.(?:png|jpe?g|webp|avif|gif|svg)$/i.test(value)&&!value.includes('..')&&!/%(?:2f|5c|2e)/i.test(value)?value:'';
}
export function ProductPhotoThumbnail({category,id,legacyPhoto='',remoteEnabled,version}:PhotoIdentity&{
  legacyPhoto?:string;remoteEnabled:boolean;version:number;
}){
  const [fallback,setFallback]=useState(!remoteEnabled);
  const [missing,setMissing]=useState(false);
  const src=fallback?legacyPath(legacyPhoto):salePhotoEndpoint({category,id})+'&v='+version;
  if(!src||missing)return <span className="product-photo-placeholder" aria-hidden="true">No photo</span>;
  return <img alt="Product photo" src={src} width={48} height={48} loading="lazy" decoding="async" referrerPolicy="no-referrer"
    style={{objectFit:'cover',verticalAlign:'middle',marginInlineEnd:8,borderRadius:4}}
    onError={()=>fallback?setMissing(true):setFallback(true)}/>;
}

export function ProductPhoto({category,id,prepare=encodePhoto,legacyPhoto='',onRemoveLegacy,onSavedChange}:PhotoIdentity&{
  prepare?:(file:File)=>Promise<Blob>;legacyPhoto?:string;onRemoveLegacy?:()=>void;onSavedChange?:(saved:boolean)=>void;
}){
  const elementId=useId();
  const fileInput=useRef<HTMLInputElement>(null);
  const endpoint=salePhotoEndpoint({category,id});
  const [saved,setSaved]=useState(false);
  const [pending,setPending]=useState<Blob|null>(null);
  const [preview,setPreview]=useState('');
  const [status,setStatus]=useState('');
  const [version,setVersion]=useState(0);
  const [busy,setBusy]=useState(true);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(endpoint,{method:'HEAD',credentials:'same-origin',cache:'no-store',signal:controller.signal})
      .then(r=>{if(r.ok)setSaved(true);else if(r.status!==404)setStatus('Could not check for a saved photo.')})
      .catch(()=>{if(!controller.signal.aborted)setStatus('Could not check for a saved photo.')})
      .finally(()=>{if(!controller.signal.aborted)setBusy(false)});
    return()=>controller.abort();
  },[endpoint]);
  useEffect(()=>{
    if(!pending){setPreview('');return}
    const url=URL.createObjectURL(pending);setPreview(url);
    return()=>URL.revokeObjectURL(url);
  },[pending]);
  const choose=async(file?:File)=>{
    if(!file)return;
    setBusy(true);setPending(null);setStatus('Preparing photo…');
    try{setPending(await prepare(file));setStatus('Photo ready to preview.')}
    catch(error){setStatus(error instanceof Error?error.message:'Could not prepare the photo.')}
    finally{setBusy(false)}
  };
  const change=async(method:'PUT'|'DELETE')=>{
    if(method==='PUT'&&!pending)return;
    setBusy(true);setStatus(method==='PUT'?'Saving photo…':'Removing photo…');
    try{
      const res=await fetch(endpoint,{method,credentials:'same-origin',cache:'no-store',...(method==='PUT'?{headers:{'Content-Type':'image/png'},body:pending}:{})});
      if(!res.ok)throw Error(res.status===403?'Your account no longer has Shop access.':
        res.status===404?'Save this product to the draft first.':
        res.status===503?'Private photo storage is not available.':'Could not finish the photo update.');
      setSaved(method==='PUT');onSavedChange?.(method==='PUT');setVersion(n=>n+1);setPending(null);
      setStatus(method==='PUT'?'Photo saved privately.':'Photo removed.');
    }catch(error){setStatus(error instanceof Error?error.message:'Could not update the photo.')}
    finally{setBusy(false)}
  };
  const existing=legacyPath(legacyPhoto);
  const chooser=saved||legacyPhoto?'Replace photo':'Upload photo';
  return <fieldset className="wide-field">
    <legend>Product photo</legend>
    {(preview||saved||existing)&&<img alt={preview?'Selected product photo':saved?'Saved draft product photo':'Existing product photo'} src={preview||(saved?endpoint+'&v='+version:existing)} width={160} referrerPolicy="no-referrer" style={{display:'block',maxWidth:'100%',height:'auto',objectFit:'contain',maxHeight:160}}/>}
    <button type="button" disabled={busy} onClick={()=>fileInput.current?.click()}>{chooser}</button>
    <input ref={fileInput} id={elementId} aria-label={chooser} hidden type="file" accept="image/*" disabled={busy} onChange={event=>{
      const file=event.currentTarget.files?.[0];event.currentTarget.value='';void choose(file);
    }}/>
    {pending&&<><button type="button" disabled={busy} onClick={()=>void change('PUT')}>Save photo to draft</button>
      <button type="button" disabled={busy} onClick={()=>{setPending(null);setStatus('Selection cleared.')}}>Clear selection</button></>}
    {saved&&!pending&&<button type="button" disabled={busy} onClick={()=>void change('DELETE')}>Remove saved photo</button>}
    {!saved&&!pending&&legacyPhoto&&onRemoveLegacy&&<button type="button" disabled={busy} onClick={()=>{
      onRemoveLegacy();setStatus('Existing photo cleared. Save the product draft to keep this change.');
    }}>Remove existing photo</button>}
    <p>Photos stay private. Save the product draft before adding a photo.</p>
    <p role="status" aria-live="polite">{status}</p>
  </fieldset>
}
