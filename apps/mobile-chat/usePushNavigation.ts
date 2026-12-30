import {useEffect,useRef,useState} from "react";
import * as Notifications from "expo-notifications";
import {claimNotificationResponse} from "../api/src/shared/chatNotificationNavigation.js";

export function usePushNavigation(ready:boolean, navigate:(response:Notifications.NotificationResponse)=>Promise<boolean>|boolean) {
  const [pending,setPending]=useState<Notifications.NotificationResponse|null>(null);
  const latest=useRef(navigate);latest.current=navigate;
  const readyRef=useRef(ready);readyRef.current=ready;
  const running=useRef(false);
  const active=useRef(true);
  const retry=useRef<ReturnType<typeof setTimeout>|null>(null);
  const receivedLive=useRef(false);
  const [tick,setTick]=useState(0);
  useEffect(()=>{
    active.current=true;
    const deliver=(response:Notifications.NotificationResponse|null)=>{
      if(!response || !claimNotificationResponse(response))return;
      setPending(response);
    };
    const listener=Notifications.addNotificationResponseReceivedListener(response=>{receivedLive.current=true;deliver(response);});
    void Notifications.getLastNotificationResponseAsync().then(response=>{if(active.current&&!receivedLive.current)deliver(response);}).catch(()=>{});
    return()=>{active.current=false;listener.remove();if(retry.current)clearTimeout(retry.current);};
  },[]);
  useEffect(()=>{
    if(!ready||!pending||running.current)return;
    running.current=true;
    void (async()=>{
      let done=false;
      try{done=await latest.current(pending);}catch(error){console.warn("Notification navigation failed",error);}
      running.current=false;
      if(!active.current)return;
      if(done){
        // A later notification must not be cleared by completion of an older one.
        const last=await Notifications.getLastNotificationResponseAsync().catch(()=>null);
        if(last?.notification.request.identifier===pending.notification.request.identifier)await Notifications.clearLastNotificationResponseAsync().catch(()=>{});
        setPending(value=>value===pending?null:value);
      }else if(readyRef.current){
        retry.current=setTimeout(()=>setTick(value=>value+1),1000);
      }
      if(done)setTick(value=>value+1);
    })();
  },[ready,pending,tick]);
}
