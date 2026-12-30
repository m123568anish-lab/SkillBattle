"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";

// Mount network-backed dashboard widgets just before they become visible.
export default function NearViewport({children}:{children:ReactNode}){
  const ref=useRef<HTMLDivElement>(null);
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    if(!ref.current || !("IntersectionObserver" in window)){
      setVisible(true);
      return;
    }
    const observer=new IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){
        observer.disconnect();
        setVisible(true);
      }
    },{rootMargin:"600px 0px"});
    observer.observe(ref.current);
    const reveal=()=>setVisible(true);
    window.addEventListener("beforeprint",reveal);
    return ()=>{
      observer.disconnect();
      window.removeEventListener("beforeprint",reveal);
    };
  },[]);
  return visible?<>{children}</>:<div aria-hidden ref={ref} className="col-span-full min-h-72 rounded-2xl bg-[var(--surface-card)]"/>;
}
