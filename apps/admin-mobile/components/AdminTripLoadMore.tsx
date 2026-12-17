import {useState} from "react";
import {ActivityIndicator,Pressable,Text,TextInput,View} from "react-native";
import {vietnamToday} from "../services/adminCommissionApi";
import type {AdminTripPageMeta} from "../services/adminTripPaging";
export function AdminTripDateFilter({onApply}:{onApply:(v:{dateFrom:string;dateTo:string})=>void}){
 const [from,setFrom]=useState(""),[to,setTo]=useState(""),[error,setError]=useState("");
 const valid=(v:string)=>!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString().slice(0,10)===v);
 const apply=()=>{if(!valid(from)||!valid(to)||(from&&to&&from>to)){setError("Nhập ngày YYYY-MM-DD hợp lệ.");return;}setError("");onApply({dateFrom:from,dateTo:to});};
 function filterToday() {
  const today = vietnamToday();
  setFrom(today);
  setTo(today);
  setError("");
  onApply({dateFrom: today, dateTo: today});
 }
 return <View style={{paddingHorizontal:12,paddingVertical:6,gap:5}}>
  <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:6}}>
   <Text style={{flex:1,fontSize:12,color:"#475569"}}>Lọc theo ngày đón (YYYY-MM-DD)</Text>
   <Pressable accessibilityRole="button" onPress={filterToday} style={{minHeight:44,justifyContent:"center",paddingHorizontal:10}}>
    <Text style={{color:"#1d4ed8",fontWeight:"700"}}>Hôm nay</Text>
   </Pressable>
  </View>
  <View style={{flexDirection:"row",gap:6,alignItems:"center"}}>
   <TextInput value={from} onChangeText={setFrom} placeholder="Từ ngày" placeholderTextColor="#64748b" style={{flex:1,borderWidth:1,borderColor:"#cbd5e1",padding:7,borderRadius:6,color:"#0f172a"}}/>
   <TextInput value={to} onChangeText={setTo} placeholder="Đến ngày" placeholderTextColor="#64748b" style={{flex:1,borderWidth:1,borderColor:"#cbd5e1",padding:7,borderRadius:6,color:"#0f172a"}}/>
   <Pressable onPress={apply}><Text style={{color:"#2563eb",padding:8,fontWeight:"600"}}>Lọc</Text></Pressable>
   <Pressable onPress={()=>{setFrom("");setTo("");setError("");onApply({dateFrom:"",dateTo:""});}}><Text style={{color:"#475569",padding:4}}>Xóa</Text></Pressable>
  </View>
  {!!error&&<Text style={{color:"#b91c1c"}}>{error}</Text>}
 </View>;
}
export default function AdminTripLoadMore({meta,loading,error,count,onMore,onRetry}:{meta:AdminTripPageMeta|null;loading:boolean;error:string;count:number;onMore:()=>void;onRetry:()=>void}){
 return <View style={{padding:14,alignItems:"center",gap:8}}>
  {meta&&<Text style={{color:"#64748b"}}>{count}/{meta.total} chuyến</Text>}
  {loading?<ActivityIndicator color="#2563eb"/>:error?<><Text style={{color:"#b91c1c"}}>{error}</Text><Pressable onPress={onRetry}><Text style={{color:"#2563eb",padding:8}}>Thử lại</Text></Pressable></>:meta?.hasMore?<Pressable onPress={onMore}><Text style={{color:"#2563eb",padding:8,fontWeight:"600"}}>Tải thêm chuyến</Text></Pressable>:null}
 </View>;
}
