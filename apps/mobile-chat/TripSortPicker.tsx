import {useState} from "react";
import {Modal,Pressable,ScrollView,Text,View} from "react-native";
import {TRIP_SORT_OPTIONS} from "../api/src/shared/tripListSort.js";
export default function TripSortPicker({value,onChange,extra=[],exclude=[],disabled=false,compact=false}:{value:string;onChange:(v:string)=>void;extra?:[string,string][];exclude?:string[];disabled?:boolean;compact?:boolean}){
 const [open,setOpen]=useState(false);
 const choices=[...TRIP_SORT_OPTIONS,...extra].filter(([key])=>!exclude.includes(key));
 const label=choices.find(([key])=>key===value)?.[1] || choices[0]?.[1];
 return <View style={compact ? {flex:1} : {marginVertical:8}}>
  <Pressable accessibilityRole="button" accessibilityLabel="Sắp xếp chuyến" disabled={disabled} onPress={()=>setOpen(true)} style={{padding:compact?4:12,...(compact?{minHeight:44,justifyContent:"center" as const,backgroundColor:"#fff"}:{}),borderWidth:1,borderColor:"#cbd5e1",borderRadius:10,opacity:disabled?0.5:1}}>
    <Text style={{color:"#1d4ed8",fontWeight:"600",textAlign:compact?"center":"auto"}}>{compact ? "⇅ Sắp xếp" : "⇅ Sắp xếp: "+label}</Text>
  </Pressable>
  <Modal transparent visible={open} onRequestClose={()=>setOpen(false)} animationType="fade">
   <View style={{flex:1,backgroundColor:"#0006",justifyContent:"center",padding:20}}>
    <View style={{backgroundColor:"#fff",borderRadius:16,padding:16,maxHeight:"85%"}}>
     <Text style={{fontSize:18,fontWeight:"700",color:"#111827"}}>Sắp xếp chuyến</Text>
     <ScrollView>{choices.map(([key,title])=><Pressable key={key} accessibilityRole="button" accessibilityState={{selected:key===value}} onPress={()=>{setOpen(false);onChange(key);}} style={{paddingVertical:14,borderBottomWidth:1,borderBottomColor:"#e5e7eb"}}><Text style={{color:key===value?"#2563eb":"#111827",fontWeight:key===value?"700":"400"}}>{key===value?"✓ ":""}{title}</Text></Pressable>)}</ScrollView>
     <Pressable accessibilityRole="button" onPress={()=>setOpen(false)} style={{padding:14}}><Text style={{color:"#2563eb",textAlign:"center"}}>Đóng</Text></Pressable>
    </View>
   </View>
  </Modal>
 </View>;
}
