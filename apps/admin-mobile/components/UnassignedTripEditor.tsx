import { AddressRow } from "./CopyAddress";
import {useRef,useState} from "react";
import {Alert,Pressable,StyleSheet,Text,TextInput,View} from "react-native";
import MoneyInput from "../../mobile-chat/MoneyInput";
import {formatScheduleInput,scheduleInputToIso} from "../utils/tripTime";
import {manualAdjustPendingTrip} from "../services/pendingTripsApi";
import type {UnassignedTripDetail} from "../services/unassignedTripsApi";

export default function UnassignedTripEditor({trip,onSaved,onCancel,onBusy}:{trip:UnassignedTripDetail;onSaved:()=>void;onCancel:()=>void;onBusy:(busy:boolean)=>void}){
 const multiPickup=trip.stops.some(stop=>Number(stop.seq)<0);
 const [form,setForm]=useState(()=>({
  pickupAddress:trip.pickupAddress,stops:trip.stops.filter(stop=>Number(stop.seq)>=0).map(stop=>stop.address||""),
  direction:trip.direction||(trip.returnTime?"ROUND_TRIP":"ONE_WAY"),carType:trip.carType||"CAR_5",
  pickupTime:formatScheduleInput(trip.pickupTime),returnTime:formatScheduleInput(trip.returnTime),
  distanceKm:String(trip.distanceKm??""),fareEstimate:String(trip.fareEstimate??""),totalPrice:String(trip.totalPrice??""),
  estimatedDurationMinutes:String(trip.estimatedDurationMinutes??""),outboundDriveMinutes:String(trip.outboundDriveMinutes??""),
  returnDriveMinutes:String(trip.returnDriveMinutes??(trip.direction==="ROUND_TRIP"?"":"0")),totalDriveMinutes:String(trip.totalDriveMinutes??""),
  note:trip.note||"",verifiedNote:"Admin đã xác nhận cập nhật thông tin chuyến với khách."
 }));
 const [busy,setBusy]=useState(false);const locked=useRef(false);
 const field=(key:Exclude<keyof typeof form,"stops">,value:string)=>setForm(old=>({...old,[key]:value,...(key==="direction"&&value==="ONE_WAY"?{returnTime:"",returnDriveMinutes:"0"}:{})}));
 const input=(key:Exclude<keyof typeof form,"stops">,label:string,numeric=false,money=false,editable=true)=> <View key={key} style={styles.field}><Text style={styles.label}>{label}</Text>{money?<MoneyInput accessibilityLabel={label} value={form[key]} onChangeText={value=>field(key,value)} style={styles.input} keyboardType="numeric" editable={!busy&&editable}/>:<TextInput accessibilityLabel={label} value={form[key]} onChangeText={value=>field(key,value)} style={styles.input} keyboardType={numeric?"numeric":"default"} editable={!busy&&editable} />}</View>;
 async function save(){
  if(locked.current)return;
  const stops=(form.stops.length?form.stops:[trip.dropoffAddress]).map((address,index)=>({address:address.trim(),seq:index+1})).filter(stop=>stop.address);
  const pickupTime=scheduleInputToIso(form.pickupTime,trip.pickupTime);
  const returnTime=form.direction==="ROUND_TRIP"?scheduleInputToIso(form.returnTime,trip.returnTime):null;
  const numbers=["distanceKm","fareEstimate","totalPrice","estimatedDurationMinutes","outboundDriveMinutes","returnDriveMinutes","totalDriveMinutes"] as const;
  if(!form.pickupAddress.trim()||!stops.length||!pickupTime||(form.direction==="ROUND_TRIP"&&(!returnTime||Date.parse(returnTime)<=Date.parse(pickupTime)))||!form.verifiedNote.trim()||numbers.some(k=>!form[k].trim()||!Number.isFinite(Number(form[k]))||Number(form[k])<0)||Number(form.distanceKm)<=0){
   Alert.alert("Kiểm tra thông tin","Nhập đầy đủ địa chỉ, ngày giờ (DD/MM/YYYY HH:mm), giá, km, thời gian và ghi chú xác nhận.");return;
  }
  if(!trip.updatedAt){Alert.alert("Thiếu thông tin","Vui lòng đóng và tải lại chi tiết chuyến.");return;}
  locked.current=true;setBusy(true);onBusy(true);
  try{
   await manualAdjustPendingTrip(trip.id,{pickupAddress:form.pickupAddress.trim(),dropoffAddress:stops[stops.length-1].address,stops,carType:form.carType,direction:form.direction,pickupTime,returnTime,expectedUpdatedAt:trip.updatedAt, note:form.note.trim(),verifiedNote:form.verifiedNote.trim(),distanceKm:Number(form.distanceKm),fareEstimate:Number(form.fareEstimate),totalPrice:Number(form.totalPrice),estimatedDurationMinutes:Number(form.estimatedDurationMinutes),outboundDriveMinutes:Number(form.outboundDriveMinutes),returnDriveMinutes:Number(form.returnDriveMinutes),totalDriveMinutes:Number(form.totalDriveMinutes)});
   onSaved();
  }catch(error:any){Alert.alert("Chưa cập nhật được",error?.message||"Vui lòng kiểm tra và tải lại chuyến.");}
  finally{locked.current=false;setBusy(false);onBusy(false);}
 }
 return <View style={styles.card}>
  <Text style={styles.heading}>Cập nhật chuyến #{trip.id.slice(-8)}</Text>
  <Text>Kiểm tra lại giá và lộ trình trước khi lưu. Chuyến vẫn được mở cho tài xế nếu chưa có người nhận.</Text>
  <Text style={styles.label}>Loại xe</Text><View style={styles.row}>{["CAR_5","CAR_7","CAR_16"].map(v=><Pressable key={v} disabled={busy} onPress={()=>field("carType",v)} style={[styles.choice,form.carType===v&&styles.selected]}><Text>{v.slice(4)} chỗ</Text></Pressable>)}</View>
  <Text style={styles.label}>Loại chuyến</Text><View style={styles.row}>{["ONE_WAY","ROUND_TRIP"].map(v=><Pressable key={v} disabled={busy||multiPickup} onPress={()=>field("direction",v)} style={[styles.choice,form.direction===v&&styles.selected]}><Text>{v==="ONE_WAY"?"Một chiều":"Khứ hồi"}</Text></Pressable>)}</View>
  {multiPickup&&<Text>Chuyến có nhiều điểm đón: không sửa lộ trình tại đây.</Text>}
  <AddressRow address={form.pickupAddress}>{input("pickupAddress","Điểm đón",false,false,!multiPickup)}</AddressRow>
  {(form.stops.length?form.stops:[trip.dropoffAddress]).map((value,i)=><View key={i} style={styles.field}><AddressRow address={value}><Text style={styles.label}>Điểm đến {i+1}</Text></AddressRow><TextInput value={value} editable={!busy&&!multiPickup} style={styles.input} onChangeText={address=>setForm(old=>({...old,stops:(old.stops.length?old.stops:[trip.dropoffAddress]).map((s,index)=>index===i?address:s)}))}/>{!multiPickup&&form.stops.length>1&&<Pressable disabled={busy} onPress={()=>setForm(old=>({...old,stops:old.stops.filter((_,j)=>i!==j)}))}><Text style={{color:"#b91c1c"}}>Xoá điểm đến</Text></Pressable>}</View>)}
  {!multiPickup&&<Pressable disabled={busy} onPress={()=>setForm(old=>({...old,stops:[...(old.stops.length?old.stops:[trip.dropoffAddress]),""]}))}><Text style={{color:"#1d4ed8"}}>+ Thêm điểm đến</Text></Pressable>}
  {input("pickupTime","Giờ đón DD/MM/YYYY HH:mm")}{form.direction==="ROUND_TRIP"&&input("returnTime","Giờ về DD/MM/YYYY HH:mm")}
  {input("distanceKm","Quãng đường (km)",true)}{input("fareEstimate","Giá ước tính",true,true)}{input("totalPrice","Giá cuối",true,true)}
  {input("estimatedDurationMinutes","Tổng thời gian chuyến (phút)",true)}{input("outboundDriveMinutes","Lái chiều đi (phút)",true)}{form.direction==="ROUND_TRIP"&&input("returnDriveMinutes","Lái chiều về (phút)",true)}{input("totalDriveMinutes","Tổng thời gian lái (phút)",true)}
  {input("note","Ghi chú khách")}{input("verifiedNote","Ghi chú xác nhận nội bộ")}
  <View style={styles.row}><Pressable disabled={busy} style={styles.choice} onPress={onCancel}><Text>Huỷ chỉnh</Text></Pressable><Pressable disabled={busy} style={styles.save} onPress={()=>Alert.alert("Lưu chuyến #"+trip.id.slice(-8)+"?","Xác nhận đã kiểm tra thông tin và giá.",[{text:"Không",style:"cancel"},{text:"Lưu",onPress:()=>void save()}])}><Text style={{color:"white",fontWeight:"700"}}>{busy?"Đang lưu...":"Lưu cập nhật"}</Text></Pressable></View>
 </View>
}
const styles=StyleSheet.create({card:{padding:14,backgroundColor:"white",borderRadius:12,borderWidth:1,borderColor:"#93c5fd",gap:10},heading:{fontSize:17,fontWeight:"700",color:"#1e40af"},field:{gap:5},label:{fontWeight:"600",color:"#334155"},input:{borderWidth:1,borderColor:"#cbd5e1",borderRadius:8,padding:10,color:"#0f172a",backgroundColor:"white"},row:{flexDirection:"row",flexWrap:"wrap",gap:8},choice:{padding:10,borderRadius:8,borderWidth:1,borderColor:"#cbd5e1"},selected:{backgroundColor:"#dbeafe",borderColor:"#2563eb"},save:{padding:12,borderRadius:8,backgroundColor:"#2563eb"}});
