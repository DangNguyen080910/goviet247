import {useCallback,useEffect,useRef,useState} from "react";
export type CursorPage<T>={items:T[];nextCursor:string|null};
export function mergeCursorRows<T extends {id:string}>(a:T[],b:T[]):T[]{return [...new Map([...a,...b].map(x=>[x.id,x])).values()];}
export function useCursorList<T extends {id:string}>(fetchPage:(cursor:string|null)=>Promise<CursorPage<T>>, preserveKey?:string){
 const [items,setItems]=useState<T[]>([]),[cursor,setCursor]=useState<string|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState("");
 const ref=useRef({generation:0,busy:false,cursor:null as string|null,key:undefined as string|undefined,depth:0});
 const transport=useRef(fetchPage);transport.current=fetchPage;const key=useRef(preserveKey);key.current=preserveKey;
 useEffect(()=>()=>{ref.current.generation++;},[]);
 const run=useCallback(async(more=false)=>{
  if(more&&(ref.current.busy||!ref.current.cursor))return;
  const generation=++ref.current.generation;const next=more?ref.current.cursor:null;
  ref.current.busy=true;setLoading(true);setError("");
  const sameKey=key.current!==undefined&&ref.current.key===key.current&&ref.current.depth>0;
  const depth=more?1:(sameKey?ref.current.depth:1);
  if(!more&&!sameKey){ref.current.cursor=null;ref.current.depth=0;setCursor(null);setItems([]);}
  ref.current.key=key.current;
  try{
   let cursor=next;let rows:T[]=[];let count=0;
   for(let i=0;i<depth;i++){
    const page=await transport.current(cursor);
    if(ref.current.generation!==generation)return;
    if(cursor&&page.nextCursor===cursor)throw new Error("Danh sách đã thay đổi. Vui lòng làm mới.");
    rows=mergeCursorRows(rows,page.items);cursor=page.nextCursor;count++;if(!cursor)break;
   }
   setItems(old=>more?mergeCursorRows(old,rows):rows);
   ref.current.depth=more?ref.current.depth+count:count;ref.current.cursor=cursor;setCursor(cursor);
  }catch(e){if(ref.current.generation===generation)setError(e instanceof Error?e.message:"Không tải được dữ liệu.");}
  finally{if(ref.current.generation===generation){ref.current.busy=false;setLoading(false);}}
 },[]);
 return {items,loading,error,hasMore:!!cursor,refresh:useCallback(()=>run(false),[run]),loadMore:useCallback(()=>run(true),[run])};
}
