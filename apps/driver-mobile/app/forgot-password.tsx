import { useState } from "react";
import { router } from "expo-router";
import { ActivityIndicator, KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { recoverDriverPassword } from "../services/authApi";

export default function ForgotPasswordScreen() {
  const [phone,setPhone]=useState(""); const [code,setCode]=useState(""); const [password,setPassword]=useState(""); const [confirm,setConfirm]=useState(""); const [loading,setLoading]=useState(false); const [error,setError]=useState("");
  async function submit(){
    if(password!==confirm){setError("Mật khẩu nhập lại chưa khớp.");return;}
    try { setLoading(true); setError(""); await recoverDriverPassword(phone.trim(),code.trim(),password); router.replace("/bootstrap"); }
    catch(e:any){setError(e?.message||"Không khôi phục được mật khẩu.");} finally{setLoading(false);}
  }
  return <SafeAreaView style={s.safe}><KeyboardAvoidingView style={s.keyboard} behavior={Platform.OS === "ios" ? "padding" : "height"}><ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><View style={s.card}>
    <Text style={s.title}>Khôi phục mật khẩu</Text>
    <Text style={s.hint}>Liên hệ Support để xác minh danh tính và nhận mã dùng một lần. Mã chỉ dùng trong 30 phút.</Text>
    <Text style={s.label}>Số điện thoại tài khoản</Text><TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={s.input} placeholder="0901234567"/>
    <Text style={s.label}>Mã khôi phục</Text><TextInput value={code} onChangeText={setCode} autoCapitalize="characters" style={s.input} placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"/>
    <Text style={s.label}>Mật khẩu mới (ít nhất 15 ký tự)</Text><TextInput value={password} onChangeText={setPassword} secureTextEntry style={s.input}/>
    <Text style={s.label}>Nhập lại mật khẩu mới</Text><TextInput value={confirm} onChangeText={setConfirm} secureTextEntry style={s.input} onSubmitEditing={submit}/>
    {!!error&&<Text style={s.error}>{error}</Text>}
    <TouchableOpacity style={s.button} disabled={loading} onPress={submit}>{loading?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>Đặt lại mật khẩu</Text>}</TouchableOpacity>
    <TouchableOpacity onPress={()=>router.back()} style={s.back}><Text style={s.link}>Quay lại đăng nhập</Text></TouchableOpacity>
  </View></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:"#F4F7FB"},keyboard:{flex:1},scroll:{flexGrow:1,justifyContent:"center",padding:20},card:{backgroundColor:"#fff",padding:22,borderRadius:18,gap:8},title:{fontSize:22,fontWeight:"800",color:"#111827"},hint:{color:"#64748B",lineHeight:20,marginBottom:10},label:{fontWeight:"700",color:"#374151",marginTop:6},input:{borderWidth:1,borderColor:"#CBD5E1",borderRadius:10,padding:13,fontSize:16},button:{marginTop:8,height:48,borderRadius:10,backgroundColor:"#2563EB",alignItems:"center",justifyContent:"center"},buttonText:{color:"#fff",fontWeight:"800"},error:{color:"#DC2626"},back:{alignItems:"center",padding:8},link:{color:"#2563EB",fontWeight:"700"}});
