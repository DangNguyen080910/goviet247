import { useEffect, useRef, useState } from "react";
import { router, type Href } from "expo-router";
import { SafeAreaView, View, Text, TextInput, TouchableOpacity, StyleSheet, StatusBar, ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { loginDriver, requestDriverSetupOtp } from "../services/authApi";
import { getDriverToken } from "../services/storage";
import { formatDriverFooterCopyright, getPublicSystemConfig } from "../services/systemConfigApi";

export default function LoginScreen() {
  const [mode, setMode] = useState<"login" | "register" | "setup">("login");
  const [footerCopyright, setFooterCopyright] = useState("");
  const [phone, setPhone] = useState("");
  const [showPassword,setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [errorText, setErrorText] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingToken, setCheckingToken] = useState(true);
  const [checkError,setCheckError] = useState(false);
  const [checkAttempt,setCheckAttempt] = useState(0);
  const [supportPhone, setSupportPhone] = useState("");
  const [brandName, setBrandName] = useState("GoViet247");
  const [brandLogoUrl, setBrandLogoUrl] = useState<string | null>(null);
  const busy = useRef(false);
  const phoneInputRef = useRef<TextInput | null>(null);

  useEffect(() => {
    let active = true;
    void getDriverToken().then((token) => { if (active && token) router.replace("/bootstrap"); })
      .catch(() => {if(active)setCheckError(true);})
      .finally(() => { if (active) setCheckingToken(false); });
    return () => { active = false; };
  }, [checkAttempt]);
  useEffect(() => {
    void getPublicSystemConfig().then((data: any) => {
      if (typeof data?.footerCopyright === "string") setFooterCopyright(data.footerCopyright);
      if (data?.supportPhoneDriver) setSupportPhone(String(data.supportPhoneDriver).trim());
      if (data?.brandName) setBrandName(String(data.brandName).trim());
      if (data?.brandLogoUrl) setBrandLogoUrl(String(data.brandLogoUrl).trim());
    }).catch(() => undefined);
  }, []);

  const switchMode = (next: typeof mode) => {
    if (busy.current) return;
    setMode(next); setErrorText(""); setPassword(""); setShowPassword(false);
  };

  const handleLogin = async () => {
    if (!phone.trim() || !password) { setErrorText("Vui lòng nhập số điện thoại và mật khẩu."); return; }
    if (busy.current) return;
    busy.current = true;
    try { setLoading(true); setErrorText(""); await loginDriver(phone.trim(), password); router.replace("/bootstrap"); }
    catch (error: any) { setErrorText(error?.message || "Số điện thoại hoặc mật khẩu chưa đúng."); }
    finally { busy.current = false; setLoading(false); }
  };
  const handleFirstTime = async () => {
    if (!phone.trim()) { setErrorText("Vui lòng nhập số điện thoại trước."); phoneInputRef.current?.focus(); return; }
    if (busy.current) return;
    busy.current = true;
    try {
      setLoading(true); setErrorText("");
      const data = await requestDriverSetupOtp(phone.trim());
      router.push({ pathname: "/otp", params: { phone: phone.trim(), session_id: data.session_id, resend_after: data.resend_after, expires_at: data.expires_at, setup: "true" } });
    } catch (error: any) { setErrorText(error?.message || "Không gửi được mã xác minh."); }
    finally { busy.current = false; setLoading(false); }
  };

  if (checkError) return <SafeAreaView style={styles.safe}><View style={styles.center}><Text>Chưa thể khôi phục phiên. Kiểm tra mạng và thử lại.</Text><TouchableOpacity onPress={()=>{setCheckError(false);setCheckingToken(true);setCheckAttempt(v=>v+1);}}><Text style={styles.link}>Thử lại</Text></TouchableOpacity></View></SafeAreaView>;
  if (checkingToken) return <SafeAreaView style={styles.safe}><View style={styles.center}><ActivityIndicator size="large" color="#2563EB"/><Text style={styles.muted}>Đang kiểm tra đăng nhập...</Text></View></SafeAreaView>;
  return <SafeAreaView style={styles.safe}><StatusBar barStyle="dark-content"/><KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === "ios" ? "padding" : "height"}><ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}><View style={styles.container}>
    <View style={styles.brandRow}>{brandLogoUrl ? <Image source={{uri:brandLogoUrl}} style={styles.logo} resizeMode="contain"/> : <View style={styles.mark}/>}<Text style={styles.brand}>{brandName || "GoViet247"}</Text></View>
    <Text style={styles.subtitle}>Driver App</Text>
    <View style={styles.card}>
      <Text style={styles.title}>{mode === "login" ? "Đăng nhập tài xế" : mode === "register" ? "Đăng ký tài xế mới" : "Thiết lập mật khẩu lần đầu"}</Text>
      {mode !== "login" && <Text style={styles.hint}>{mode === "register" ? "Nhập số điện thoại để xác minh và tạo tài khoản tài xế." : "Dành cho tài xế đã có tài khoản nhưng chưa thiết lập mật khẩu."}</Text>}
      <Text style={styles.label}>Số điện thoại</Text>
      <TextInput ref={phoneInputRef} value={phone} onChangeText={setPhone} placeholder="Ví dụ: 0901234567" placeholderTextColor="#64748B" keyboardType="phone-pad" autoComplete="tel" style={styles.input} editable={!loading}/>
      {mode === "login" && <>
        <Text style={styles.label}>Mật khẩu</Text>
        <TextInput value={password} onChangeText={setPassword} placeholder="Nhập mật khẩu" placeholderTextColor="#64748B" secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} autoComplete="current-password" style={styles.input} editable={!loading} onSubmitEditing={handleLogin}/>
        <View style={styles.passwordActions}>
          <TouchableOpacity style={styles.actionLink} onPress={()=>setShowPassword(v=>!v)} accessibilityRole="button"><Text style={styles.link}>{showPassword?"Ẩn mật khẩu":"Hiện mật khẩu"}</Text></TouchableOpacity>
          <TouchableOpacity style={styles.actionLink} onPress={()=>router.push({ pathname: "/forgot-password", params: { phone: phone.trim() } })} disabled={loading} accessibilityRole="button"><Text style={styles.link}>Quên mật khẩu?</Text></TouchableOpacity>
        </View>
      </>}
      {!!errorText && <Text style={styles.error}>{errorText}</Text>}
      <TouchableOpacity style={[styles.button, loading && styles.disabled]} onPress={mode === "login" ? handleLogin : handleFirstTime} disabled={loading} accessibilityRole="button">{loading?<ActivityIndicator color="#fff"/>:<Text style={styles.buttonText}>{mode === "login" ? "ĐĂNG NHẬP" : "Gửi mã OTP"}</Text>}</TouchableOpacity>
      {mode === "login" ? <>
        <View style={styles.separator}><View style={styles.line}/><Text style={styles.muted}>Chưa có tài khoản?</Text><View style={styles.line}/></View>
        <TouchableOpacity style={[styles.button, styles.registerButton]} onPress={()=>switchMode("register")} disabled={loading} accessibilityRole="button"><Text style={styles.buttonText}>ĐĂNG KÝ TÀI XẾ MỚI</Text></TouchableOpacity>
        <Text style={[styles.hint, {textAlign:"center"}]}>Đã có tài khoản nhưng chưa tạo mật khẩu?</Text>
        <TouchableOpacity style={styles.linkButton} onPress={()=>switchMode("setup")} disabled={loading} accessibilityRole="button"><Text style={styles.link}>Thiết lập mật khẩu lần đầu</Text></TouchableOpacity>
      </> : <TouchableOpacity style={styles.linkButton} onPress={()=>switchMode("login")} disabled={loading} accessibilityRole="button"><Text style={styles.link}>Quay lại đăng nhập</Text></TouchableOpacity>}
    </View>
    <View style={styles.footer}><Text style={styles.footerText}>{formatDriverFooterCopyright(footerCopyright, brandName || "GoViet247")}</Text>{supportPhone ? <Text style={styles.link}>Hotline hỗ trợ tài xế: {supportPhone}</Text> : null}</View>
  </View></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:"#F4F7FB"},keyboard:{flex:1},scroll:{flexGrow:1,justifyContent:"center"},container:{flex:1,padding:22,justifyContent:"center"},center:{flex:1,justifyContent:"center",alignItems:"center"},
  brandRow:{alignItems:"center",justifyContent:"center",flexDirection:"row",gap:10},brand:{fontSize:24,fontWeight:"800",color:"#111827"},mark:{width:24,height:24,borderRadius:8,backgroundColor:"#2563EB"},logo:{width:34,height:34},subtitle:{textAlign:"center",color:"#64748B",marginTop:8,marginBottom:24},
  passwordActions:{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",alignItems:"center"},actionLink:{minHeight:44,justifyContent:"center"},separator:{flexDirection:"row",alignItems:"center",gap:10,marginTop:12},line:{flex:1,height:1,backgroundColor:"#E5E7EB"},registerButton:{backgroundColor:"#15803D"},footerText:{color:"#64748B",textAlign:"center",lineHeight:19},
  card:{padding:22,backgroundColor:"#fff",borderRadius:20,borderWidth:1,borderColor:"#E5E7EB",gap:8},title:{fontSize:22,fontWeight:"800",color:"#111827",marginBottom:10},label:{fontSize:14,fontWeight:"700",color:"#374151",marginTop:6},input:{height:50,borderWidth:1,borderColor:"#CBD5E1",borderRadius:12,paddingHorizontal:14,fontSize:16,color:"#111827",backgroundColor:"#F8FAFC"},button:{height:50,borderRadius:12,backgroundColor:"#2563EB",alignItems:"center",justifyContent:"center",marginTop:6},disabled:{opacity:.55},buttonText:{color:"#fff",fontWeight:"800",fontSize:16},linkButton:{paddingVertical:8,alignItems:"center"},link:{color:"#2563EB",fontWeight:"700",textAlign:"center"},hint:{fontSize:13,color:"#64748B",lineHeight:19,marginTop:4},error:{color:"#DC2626",fontSize:13},footer:{marginTop:20,alignItems:"center",gap:6},muted:{color:"#64748B"},
});
