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
    const version=s.version+1,page=append?s.page+1:1;
    state.current={key,page:append?s.page:0,hasMore:append?s.hasMore:false,busy:true,version};
    const active=()=>latest.current===key&&state.current.version===version;
    if(append)setMoreLoading(true);
    else {setters.setLoading(!refresh);setters.setRefreshing(refresh);setMoreLoading(false);setMeta(null);}
    setPageError("");setters.setError?.("");
    try{
      const data=await transport.current(query(page));
      if(!active())return;
      const rows=Array.isArray(data.items)?data.items:[];
      setters.setItems(old=>append?[...new Map([...old,...rows].map(item=>[item.id,item])).values()]:rows);
      state.current={key,page,hasMore:!!data.meta?.hasMore,busy:false,version};
      setMeta(data.meta??null);
    }catch(error){
      if(!active())return;
      const message=error instanceof Error?error.message:"Không tải được danh sách chuyến.";
      setPageError(message);
      if(!append){setters.setItems([]);setters.setError?.(message);}
    }finally{
      if(active()){state.current.busy=false;setters.setLoading(false);setters.setRefreshing(false);setMoreLoading(false);}
    }
  },[key,query]);
  const reload=useCallback((refresh=false)=>run(false,refresh),[run]);
  const loadMore=useCallback(()=>run(true,false),[run]);
  return {reload,loadMore,moreLoading,pageError,meta,dates,setDates,sort,setSort,key};
}
