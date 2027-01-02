// Read only. A lost POST response is never a reason to repeat that POST.
export async function recoverAcceptedTrip(id,read,live,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),clock=Date.now){
  const start=clock();
  for(const delay of [1000,3000,5000]){
    await wait(Math.max(0,start+delay-clock()));
    if(!live())return;
    try{
      const items=await read();
      if(!live())return;
      const match=items.find(t=>t.id===id && ["ACCEPTED","CONTACTED","IN_PROGRESS"].includes(t.status));
      if(match)return match;
    }catch{ /* bounded reconciliation */ }
  }
}
