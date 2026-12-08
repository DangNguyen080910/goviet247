import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { changeDriverPassword, getDriverSecurity, setupDriverPasswordWithSession } from "../services/authApi";
import { getDriverToken } from "../services/storage";

export default function DriverSecurityScreen() {
  const [showPassword,setShowPassword] = useState(false);
  const busy = useRef(false);
  const [security,setSecurity]=useState<any>(null); const [current,setCurrent]=useState(""); const [next,setNext]=useState(""); const [confirm,setConfirm]=useState(""); const [loading,setLoading]=useState(false); const [error,setError]=useState("");
  const [retry,setRetry] = useState(0);
  useEffect(()=>{let active=true; void (async()=>{try{const token=await getDriverToken();if(!token)throw new Error("Phiên đăng nhập đã hết hạn.");const result=await getDriverSecurity(token);if(active)setSecurity(result);}catch(e:any){if(active)setError(e?.message||"Không tải được bảo mật tài khoản.");}})();return()=>{active=false;};},[retry]);
  async function submit(){
    if(Array.from(next).length<6){setError("Mật khẩu mới cần ít nhất 6 ký tự.");return;}
    if(next!==confirm){setError("Mật khẩu nhập lại chưa khớp.");return;}
    if (busy.current || !security) return;
    busy.current=true;
    try{
      setLoading(true);setError("");
      if(!security?.hasPassword){
        await setupDriverPasswordWithSession(next);
        Alert.alert("Thành công","Mật khẩu đã được cập nhật."); router.back();
        return;
      }
      const token=await getDriverToken();if(!token)throw new Error("Phiên đăng nhập đã hết hạn.");
      await changeDriverPassword(token,current,next);Alert.alert("Thành công","Mật khẩu đã được cập nhật."); router.back();
    }catch(e:any){setError(e?.message||"Không cập nhật được mật khẩu.");}finally{busy.current=false;setLoading(false);}
  }
  return <SafeAreaView style={s.safe}><KeyboardAvoidingView style={s.keyboard} behavior={Platform.OS === "ios" ? "padding" : "height"}><ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><View style={s.card}>
    <Text style={s.title}>Bảo mật tài khoản</Text>
    {security===null&&!error?<ActivityIndicator/>:null}
    {!security && !!error && <TouchableOpacity onPress={()=>{setError("");setRetry(v=>v+1);}}><Text style={s.link}>Thử lại</Text></TouchableOpacity>}
    {security?<Text style={s.hint}>{security.hasPassword?"Mật khẩu đã được thiết lập.":"Bạn chưa có mật khẩu. Vì bạn đang đăng nhập, có thể thiết lập ngay mà không cần OTP."}</Text>:null}
    {security?.hasPassword?<><Text style={s.label}>Mật khẩu hiện tại</Text><TextInput value={current} onChangeText={setCurrent} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} placeholderTextColor="#64748B" style={s.input}/></>:null}
    {security?<><Text style={s.label}>Mật khẩu mới (ít nhất 6 ký tự)</Text><TextInput value={next} onChangeText={setNext} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} placeholderTextColor="#64748B" autoComplete="new-password" style={s.input}/><Text style={s.label}>Nhập lại mật khẩu mới</Text><TextInput value={confirm} onChangeText={setConfirm} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} placeholderTextColor="#64748B" style={s.input}/></>:null}
    <TouchableOpacity onPress={()=>setShowPassword(v=>!v)}><Text style={{color:"#2563EB",paddingVertical:8}}>{showPassword?"Ẩn mật khẩu":"Hiện mật khẩu"}</Text></TouchableOpacity>
    {!!error&&<Text style={s.error}>{error}</Text>}
    {security?<TouchableOpacity style={s.button} disabled={loading} onPress={submit}>{loading?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>{security.hasPassword?"Đổi mật khẩu":"Thiết lập mật khẩu"}</Text>}</TouchableOpacity>:null}
    <TouchableOpacity style={s.back} onPress={()=>router.back()}><Text style={s.link}>Quay lại</Text></TouchableOpacity>
  </View></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:"#F4F7FB"},keyboard:{flex:1},scroll:{flexGrow:1,justifyContent:"center",padding:20},card:{backgroundColor:"#fff",padding:22,borderRadius:18,gap:8},title:{fontSize:22,fontWeight:"800",color:"#111827"},hint:{color:"#64748B",lineHeight:20},label:{fontWeight:"700",color:"#374151",marginTop:8},input:{borderWidth:1,borderColor:"#CBD5E1",borderRadius:10,padding:13,fontSize:16,color:"#111827",backgroundColor:"#FFFFFF"},button:{marginTop:10,height:48,borderRadius:10,backgroundColor:"#2563EB",alignItems:"center",justifyContent:"center"},buttonText:{color:"#fff",fontWeight:"800"},error:{color:"#DC2626"},back:{alignItems:"center",padding:10},link:{color:"#2563EB",fontWeight:"700"}});
