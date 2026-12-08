import {useCallback,useEffect,useRef,useState} from "react";
export type CursorPage<T>={items:T[];nextCursor:string|null};
export function mergeCursorRows<T extends {id:string}>(a:T[],b:T[]):T[]{return [...new Map([...a,...b].map(x=>[x.id,x])).values()];}
export function useCursorList<T extends {id:string}>(fetchPage:(cursor:string|null)=>Promise<CursorPage<T>>){
 const [items,setItems]=useState<T[]>([]),[cursor,setCursor]=useState<string|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState("");
 const ref=useRef({generation:0,busy:false,cursor:null as string|null});
 const transport=useRef(fetchPage);transport.current=fetchPage;
 useEffect(()=>()=>{ref.current.generation++;},[]);
 const run=useCallback(async(more=false)=>{
  if(more&&(ref.current.busy||!ref.current.cursor))return;
  const generation=++ref.current.generation;const next=more?ref.current.cursor:null;
  ref.current.busy=true;setLoading(true);setError("");
  if(!more){ref.current.cursor=null;setCursor(null);setItems([]);}
  try{
   const page=await transport.current(next);
   if(ref.current.generation!==generation)return;
   if(next&&page.nextCursor===next)throw new Error("Danh sách đã thay đổi. Vui lòng làm mới.");
   setItems(old=>more?mergeCursorRows(old,page.items):page.items);
   ref.current.cursor=page.nextCursor;setCursor(page.nextCursor);
  }catch(e){if(ref.current.generation===generation)setError(e instanceof Error?e.message:"Không tải được dữ liệu.");}
  finally{if(ref.current.generation===generation){ref.current.busy=false;setLoading(false);}}
 },[]);
 return {items,loading,error,hasMore:!!cursor,refresh:useCallback(()=>run(false),[run]),loadMore:useCallback(()=>run(true),[run])};
}
