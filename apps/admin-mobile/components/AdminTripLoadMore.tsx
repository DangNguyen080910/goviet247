import {ActivityIndicator,Pressable,Text,View} from "react-native";
import type {AdminTripPageMeta} from "../services/adminTripPaging";
export default function AdminTripLoadMore({meta,loading,error,count,onMore,onRetry}:{meta:AdminTripPageMeta|null;loading:boolean;error:string;count:number;onMore:()=>void;onRetry:()=>void}){
 return <View style={{padding:14,alignItems:"center",gap:8}}>
  {meta&&<Text style={{color:"#64748b"}}>{count}/{meta.total} chuyến</Text>}
  {loading?<ActivityIndicator color="#2563eb"/>:error?<><Text style={{color:"#b91c1c"}}>{error}</Text><Pressable onPress={onRetry}><Text style={{color:"#2563eb",padding:8}}>Thử lại</Text></Pressable></>:meta?.hasMore?<Pressable onPress={onMore}><Text style={{color:"#2563eb",padding:8,fontWeight:"600"}}>Tải thêm chuyến</Text></Pressable>:null}
 </View>;
}
