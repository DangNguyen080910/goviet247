import {useCallback,useEffect,useRef,useState} from "react";
export type AdminTripPageMeta={page:number;pageSize:number;total:number;totalPages:number;hasMore:boolean};
export type AdminTripPage<T>={items:T[];meta?:AdminTripPageMeta};
export function useAdminTripPaging<T extends {id:string}>(
  tab:string, search:string,
  fetchPage:(query:string)=>Promise<AdminTripPage<T>>,
  setters:{setItems:React.Dispatch<React.SetStateAction<T[]>>;setLoading:(v:boolean)=>void;setRefreshing:(v:boolean)=>void;setError?:(v:string)=>void},
){
  const [sort,setSort]=useState("created:desc");
  const [q,setQ]=useState(search.trim());
  const [dates,setDates]=useState({dateFrom:"",dateTo:""});
  const [meta,setMeta]=useState<AdminTripPageMeta|null>(null);
  const [moreLoading,setMoreLoading]=useState(false);
  const [pageError,setPageError]=useState("");
  const failedAppend=useRef(false);
  useEffect(()=>{const timer=setTimeout(()=>setQ(search.trim()),300);return()=>clearTimeout(timer);},[search]);
  const key=JSON.stringify([tab,q,dates.dateFrom,dates.dateTo,sort]);
  const latest=useRef(key);latest.current=key;
  const transport=useRef(fetchPage);transport.current=fetchPage;
  const state=useRef({key:"",page:0,hasMore:false,busy:false,version:0});
  useEffect(()=>()=>{state.current.version++;},[key]);
  const query=useCallback((page:number)=>new URLSearchParams({page:String(page),pageSize:"20",q,sortBy:sort.split(":")[0],sortDirection:sort.split(":")[1],...(dates.dateFrom?{dateFrom:dates.dateFrom}:{}),...(dates.dateTo?{dateTo:dates.dateTo}:{})}).toString(),[q,dates,sort]);
  const run=useCallback(async(append:boolean,refresh:boolean)=>{
    if(latest.current!==key)return;
    const s=state.current;
    if(append&&(s.busy||s.key!==key||!s.hasMore))return;
    const sameKey=s.key===key && s.page>0;
    const version=s.version+1,page=append?s.page+1:1,depth=append?1:(sameKey?s.page:1);
    state.current={key,page:sameKey?s.page:0,hasMore:sameKey?s.hasMore:false,busy:true,version};
    const active=()=>latest.current===key&&state.current.version===version;
    if(append)setMoreLoading(true);
    else {
      setters.setLoading(!sameKey);setters.setRefreshing(refresh);setMoreLoading(false);
      if(!sameKey){setters.setItems([]);setMeta(null);}
    }
    setPageError("");setters.setError?.("");
    try{
      let rows:T[]=[];let data:AdminTripPage<T>|undefined;
      let loaded=page;
      for(let i=0;i<depth;i++){
        data=await transport.current(query(page+i));
        if(!active())return;
        rows.push(...(Array.isArray(data.items)?data.items:[]));loaded=page+i;
        if(!data.meta?.hasMore)break;
      }
      setters.setItems(old=>[...new Map([...(append?old:[]),...rows].map(item=>[item.id,item])).values()]);
      state.current={key,page:loaded,hasMore:!!data?.meta?.hasMore,busy:false,version};
      setMeta(data?.meta??null);
    }catch(error){
      if(!active())return;
      const message=error instanceof Error?error.message:"Không tải được danh sách chuyến.";
      failedAppend.current=append;setPageError(message);
      if(!append&&!sameKey){setters.setItems([]);setters.setError?.(message);}
    }finally{
      if(active()){state.current.busy=false;setters.setLoading(false);setters.setRefreshing(false);setMoreLoading(false);}
    }
  },[key,query]);
  const reload=useCallback((refresh=false)=>run(false,refresh),[run]);
  const loadMore=useCallback(()=>run(true,false),[run]);
  const retry=useCallback(()=>run(failedAppend.current,false),[run]);
  return {reload,loadMore,retry,moreLoading,pageError,meta,dates,setDates,sort,setSort,key};
}
