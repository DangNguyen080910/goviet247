import { useEffect, useState } from "react";
import { Pressable, View, Text, ScrollView, Button } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Modal from "../../mobile-chat/SafeAreaModal";
import {adminRequest} from "../services/adminRequest";
import {historyTime} from "../../api/src/shared/adminHistory.js";
import TripHistoryButton from "./TripHistoryButton";

export default function CancelReasons({id,kind,count}:{id?:string|null;kind:"RIDER"|"CUSTOMER"|"DRIVER";count?:number|null}){
  const [page,setPage]=useState(0),[retry,setRetry]=useState(0),[result,setResult]=useState<any>(null);
  const title={DRIVER:"Tài xế huỷ",CUSTOMER:"Khách huỷ",RIDER:"Chuyến đã huỷ"}[kind];
  useEffect(()=>{
    if(!page || !id)return;
    let live=true;
    setResult(null);
    adminRequest("/api/admin/cancellations/"+kind+"/"+encodeURIComponent(id)+"?page="+page,{cache:"no-store"})
      .then(data=>{if(live)setResult(data);}).catch(()=>{if(live)setResult({});});
    return ()=>{live=false;};
  },[page,id,kind,retry]);
  if(!id)return null;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={"Lý do · "+title} disabled={count===0}
      onPress={e=>{e.stopPropagation();setPage(1);}}
      style={{backgroundColor:"#fff3e0",alignSelf:"center",paddingVertical:8,paddingHorizontal:10,borderRadius:8,opacity:count===0 ? 0.45 : 1}}>
      <Text style={{fontWeight:"700",color:"#92400e"}}>Lý do</Text>
    </Pressable>
    <Modal visible={!!page} animationType="slide" presentationStyle="pageSheet" onRequestClose={()=>setPage(0)}>
      <SafeAreaView style={{flex:1,padding:16,backgroundColor:"#fff"}}>
        <Text style={{fontSize:19,fontWeight:"700"}}>{title} · {result?.total ?? count} · Trang {page}</Text>
        {kind==="RIDER" && <Text>Gồm cả chuyến do bên khác huỷ.</Text>}
        <ScrollView key={page} style={{flex:1,marginVertical:12}}>
          {!result ? <Text>Đang tải…</Text> : !result.success ? <Button title="Không tải được · Thử lại" onPress={()=>setRetry(x=>x+1)}/> :
            !result.items.length ? <Text>Không có dữ liệu.</Text> : result.items.map((row:any,i:number)=>
            <View key={i} style={{padding:12,borderWidth:1,borderColor:"#cbd5e1",borderRadius:12,marginBottom:12,gap:8}}>
              <Text selectable>{historyTime(row.createdAt)} · {row.tripId}</Text>
              <Text style={{fontSize:16}}>{row.pickupAddress} → {row.dropoffAddress}</Text>
              <Text selectable style={{color:"#92400e",fontWeight:"700"}}>{row.reason}</Text>
              <TripHistoryButton tripId={row.tripId}/>
            </View>)}
        </ScrollView>
        <View style={{flexDirection:"row",justifyContent:"space-between"}}>
          <Button title="Trước" disabled={page<=1} onPress={()=>setPage(page-1)}/>
          <Button title="Tiếp" disabled={!result?.hasNext} onPress={()=>setPage(page+1)}/>
          <Button title="Đóng" onPress={()=>setPage(0)}/>
        </View>
      </SafeAreaView>
    </Modal>
  </>;
}
