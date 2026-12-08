import React,{useState} from "react";
import {View,Text,TextInput,Pressable,StyleSheet,Alert} from "react-native";
export type HistoryDates={dateFrom:string;dateTo:string};
export default function HistoryDateFilter({onChange}:{onChange:(dates:HistoryDates)=>void}){
 const [from,setFrom]=useState(""),[to,setTo]=useState("");
 const apply=()=>{if((from&&!/^\d{4}-\d{2}-\d{2}$/.test(from))||(to&&!/^\d{4}-\d{2}-\d{2}$/.test(to))||(from&&to&&from>to)){Alert.alert("Ngày không hợp lệ","Nhập YYYY-MM-DD (năm-tháng-ngày).");return;}onChange({dateFrom:from,dateTo:to});};
 return <View style={styles.wrap}><Text style={styles.label}>Lọc ngày đón khách (lịch sử)</Text><View style={styles.row}><TextInput value={from} onChangeText={setFrom} placeholder="Từ YYYY-MM-DD" autoCorrect={false} style={styles.input}/><TextInput value={to} onChangeText={setTo} placeholder="Đến YYYY-MM-DD" autoCorrect={false} style={styles.input}/></View><View style={styles.row}><Pressable onPress={apply}><Text style={styles.action}>Lọc</Text></Pressable><Pressable onPress={()=>{setFrom("");setTo("");onChange({dateFrom:"",dateTo:""});}}><Text style={styles.action}>Xoá lọc</Text></Pressable></View></View>;
}
const styles=StyleSheet.create({wrap:{padding:12,backgroundColor:"#fff",borderRadius:12,marginBottom:10},label:{fontWeight:"600",color:"#334155"},row:{flexDirection:"row",gap:10,alignItems:"center",marginTop:8},input:{flex:1,borderWidth:1,borderColor:"#cbd5e1",borderRadius:8,padding:8,minHeight:44},action:{color:"#2563eb",fontWeight:"600",padding:8}});
