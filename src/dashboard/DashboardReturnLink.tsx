import {useEffect,useState} from 'react';
import {Link,useLocation} from 'react-router-dom';

export function DashboardReturnLink(){
  const {key}=useLocation();
  const [approvedKey,setApprovedKey]=useState<string|null>(null);

  useEffect(()=>{
    if(import.meta.env.VITE_DROP_ADMIN_ENABLED!=='true')return;
    let active:AbortController|undefined;
    const check=()=>{
      active?.abort();
      setApprovedKey(null);
      const controller=new AbortController();
      active=controller;
      void (async()=>{
        try{
          const response=await fetch('/api/admin/session',{
            credentials:'same-origin',cache:'no-store',redirect:'error',
            signal:controller.signal,headers:{Accept:'application/json'}
          });
          if(!response.ok)return;
          const {roles}=await response.json();
          if(!controller.signal.aborted&&(roles?.owner===true||roles?.shop===true||roles?.discoveries===true)){
            setApprovedKey(key);
          }
        }catch{/* No verified session; leave the link hidden. */}
      })();
    };
    check();
    window.addEventListener('pageshow',check);
    return ()=>{
      active?.abort();
      window.removeEventListener('pageshow',check);
    };
  },[key]);

  if(import.meta.env.VITE_DROP_ADMIN_ENABLED!=='true'||approvedKey!==key)return null;
  return <Link to="/admin">Back to dashboard</Link>;
}
