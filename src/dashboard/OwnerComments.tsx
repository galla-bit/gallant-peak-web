import {useEffect,useState} from 'react';

type Area='shop'|'discoveries';
type Note={id:string;workerName:string;area:Area;targetType:string;targetId:string;note:string;updatedAt:string};
export function useOwnerComments(area:Area,enabled=true){
  const [notes,setNotes]=useState<Note[]>([]);
  const [now,setNow]=useState(Date.now());
  useEffect(()=>{if(!enabled||import.meta.env.VITE_DROP_ADMIN_ENABLED!=='true')return;const controller=new AbortController();fetch(`/api/admin/worker-notes?area=${area}`,{credentials:'same-origin',signal:controller.signal}).then(async r=>{if(!r.ok)throw Error('Comments unavailable');return r.json()}).then(d=>{if(!controller.signal.aborted)setNotes(d.notes)}).catch(()=>{});return()=>controller.abort()},[area,enabled]);
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),60_000);return()=>window.clearInterval(timer)},[]);
  return notes.filter(note=>Date.parse((note as Note&{expiresAt?:string}).expiresAt||'')>now);
}
export function OwnerComments({notes,targetType,targetId}:{notes:Note[];targetType:string;targetId:string}){
  const comments=notes.filter(note=>note.note.trim()&&(note.targetType==='general'||note.targetType===targetType&&note.targetId===targetId));
  if(!comments.length)return null;
  return <div className="owner-comments" aria-label="Owner comments">{comments.map(item=><div key={item.id}><strong>Owner comment{item.workerName?` for ${item.workerName}`:''}</strong><p>{item.note}</p></div>)}</div>;
}
