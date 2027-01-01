// Path: goviet247/apps/driver-mobile/app/otp.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ScrollView,
  TouchableWithoutFeedback,
  Keyboard,
} from "react-native";
import { requestOtp, verifyOtp, logoutSession, requestDriverSetupOtp, completeDriverPasswordSetup } from "../services/authApi";
import { setDriverToken } from "../services/storage";
import { formatDriverFooterCopyright, getPublicSystemConfig } from "../services/systemConfigApi";
import { API_BASE_URL } from "../constants/api";

function formatMmSs(totalSeconds: number) {
  const safe = Math.max(0, totalSeconds);
  const mm = Math.floor(safe / 60);
  const ss = safe % 60;

  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

export default function OtpScreen() {
  const params = useLocalSearchParams<{
    phone?: string;
    session_id?: string;
    setup?: string;
    resend_after?: string;
    expires_at?: string;
  }>();

  const initialPhone = useMemo(
    () => String(params.phone || ""),
    [params.phone],
  );
  const initialSessionId = useMemo(
    () => String(params.session_id || ""),
    [params.session_id],
  );

  const [phone, setPhone] = useState(initialPhone);
  const [sessionId, setSessionId] = useState(initialSessionId);
  const [code, setCode] = useState("");
  const [errorText, setErrorText] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const initialResend = Date.parse(String(params.resend_after || "")) || Date.now() + 30000;
  const [resendAt, setResendAt] = useState(initialResend);
  const [expiresAt, setExpiresAt] = useState(Date.parse(String(params.expires_at || "")) || initialResend + 150000);
  const [now, setNow] = useState(Date.now());
  const expireSecondsLeft = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const resendSecondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const busyRef = useRef(false);
  const [footerCopyright, setFooterCopyright] = useState("");
  const [brandName, setBrandName] = useState("GoViet247");
  const [supportPhone, setSupportPhone] = useState("");
  const [showPassword,setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const isSetupFlow = String(params.setup || "") === "true";

  useEffect(() => {
    if (initialPhone) {
      setPhone(initialPhone);
    }
  }, [initialPhone]);

  useEffect(() => {
    if (initialSessionId) {
      setSessionId(initialSessionId);
    }
  }, [initialSessionId]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    async function loadSupport() {
      try {
        const config = await getPublicSystemConfig();
        setSupportPhone(String(config?.supportPhoneDriver || "").trim());
        setFooterCopyright(String(config?.footerCopyright || ""));
        setBrandName(String(config?.brandName || "GoViet247"));
      } catch (err) {
        console.warn("loadSupport error:", err);
      }
    }

    loadSupport();
  }, []);

  const getDriverSupportPhoneForBlockedAlert = async () => {
    try {
      const base = String(API_BASE_URL || "").replace(/\/+$/, "");
      const url = base.endsWith("/api")
        ? `${base}/public/system-config`
        : `${base}/api/public/system-config`;

      const res = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      const data = await res.json().catch(() => ({}));

      const phone =
        data?.data?.supportPhoneDriver || data?.supportPhoneDriver || "";

      return String(phone || "").trim();
    } catch (error) {
      console.warn("getDriverSupportPhoneForBlockedAlert error:", error);
      return "";
    }
  };

  const goBackToPhoneInput = async () => {
    if (isSetupFlow) {
      router.back();
      return;
    }
    try {
      await logoutSession();
      setCode("");
      setErrorText("");
      setSessionId("");
      router.replace("/");
    } catch (error) {
      console.warn("goBackToPhoneInput error:", error);
      setErrorText("Chưa thể đăng xuất. Vui lòng kiểm tra kết nối và thử lại.");
    }
  };

  const handleVerify = async () => {
    const cleanCode = code.trim();

    if (!sessionId) {
      setErrorText("Thiếu session OTP. Vui lòng quay lại nhập số điện thoại.");
      return;
    }

    if (expireSecondsLeft <= 0) {
      setErrorText("Mã OTP đã hết hạn. Vui lòng gửi lại mã OTP.");
      return;
    }

    if (cleanCode.length !== 6) {
      setErrorText("Vui lòng nhập đủ 6 số OTP.");
      return;
    }

    if (busyRef.current) return;
    busyRef.current = true;
    try {
      setLoading(true);
      setErrorText("");

      if (isSetupFlow) {
        if (Array.from(password).length < 6 || password !== confirmPassword) {
          setErrorText(password !== confirmPassword ? "Mật khẩu nhập lại chưa khớp." : "Mật khẩu cần ít nhất 6 ký tự.");
          return;
        }
        await completeDriverPasswordSetup(sessionId, cleanCode, password);
      } else {
        const verifyData = await verifyOtp(sessionId, cleanCode);
        const token = verifyData.access_token;
        if (!token) throw new Error("Không nhận được access token.");
        await setDriverToken(token, true);
      }
      router.replace("/bootstrap");
    } catch (error: any) {
      console.error("Verify OTP error:", error);

      const code = String(error?.code || "").toUpperCase();
      const rawMessage = error?.message || "Xác minh OTP thất bại.";

      if (code === "DRIVER_REJECTED" || code === "DRIVER_SUSPENDED") {
        const supportPhone = await getDriverSupportPhoneForBlockedAlert();

        const title =
          code === "DRIVER_REJECTED"
            ? "Hồ sơ bị từ chối"
            : "Tài khoản bị tạm khóa";

        const finalMessage = supportPhone
          ? `${rawMessage}\n\nHotline hỗ trợ tài xế: ${supportPhone}`
          : rawMessage;

        setErrorText(
          code === "DRIVER_REJECTED"
            ? "Hồ sơ tài xế của bạn đã bị từ chối."
            : "Tài khoản tài xế của bạn đang bị tạm khóa.",
        );

        if (Platform.OS === "web") {
          window.alert(`${title}\n\n${finalMessage}`);
          router.replace("/");
          return;
        }

        Alert.alert(title, finalMessage, [
          {
            text: "OK",
            onPress: () => {
              router.replace("/");
            },
          },
        ]);
        return;
      }

      setErrorText(rawMessage);
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!phone) {
      setErrorText("Không tìm thấy số điện thoại để gửi lại OTP.");
      return;
    }

    if (resending || loading || busyRef.current || resendSecondsLeft > 0) {
      return;
    }

    busyRef.current = true;
    try {
      setResending(true);
      setErrorText("");

      const data = isSetupFlow ? await requestDriverSetupOtp(phone) : await requestOtp(phone);
      setSessionId(data.session_id);
      setCode("");
      const nextResend = Date.parse(data.resend_after) || Date.now() + 30000;
      setResendAt(nextResend); setExpiresAt(Date.parse(data.expires_at || "") || nextResend + 150000); setNow(Date.now());
    } catch (error: any) {
      setErrorText(error?.message || "Không gửi lại được OTP.");
    } finally {
      busyRef.current = false;
      setResending(false);
    }
  };

  const isOtpExpired = expireSecondsLeft <= 0;
  const verifyDisabled = loading || resending || isOtpExpired;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        style={styles.keyboardWrap}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 24 : 12}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.container}>
              <View style={styles.heroBox}>
                <Text style={styles.brand}>Xác minh OTP</Text>
                <Text style={styles.brandSub}>{brandName} Driver</Text>
              </View>

              <View style={styles.card}>
                <Text style={styles.title}>{isSetupFlow ? "Xác minh và tạo mật khẩu" : "Nhập mã OTP"}</Text>
                <Text style={styles.subtitle}>
                  Mã xác minh đã được gửi tới số{" "}
                  <Text style={styles.bold}>{phone}</Text>
                </Text>

                <View
                  style={[
                    styles.infoBox,
                    isOtpExpired ? styles.infoBoxExpired : styles.infoBoxActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.infoText,
                      isOtpExpired
                        ? styles.infoTextExpired
                        : styles.infoTextActive,
                    ]}
                  >
                    {isOtpExpired
                      ? "Mã OTP đã hết hạn. Vui lòng gửi lại mã OTP."
                      : `Mã OTP còn hiệu lực trong ${formatMmSs(expireSecondsLeft)}`}
                  </Text>
                </View>

                <Text style={styles.label}>Mã OTP (6 số)</Text>
                <TextInput
                  value={code}
                  onChangeText={(text) => {
                    const onlyDigits = text.replace(/\D/g, "").slice(0, 6);
                    setCode(onlyDigits);
                    if (errorText) setErrorText("");
                  }}
                  placeholder="Nhập 6 số OTP"
                  keyboardType="number-pad"
                  style={[styles.input, isOtpExpired && styles.inputDisabled]}
                  placeholderTextColor="#9CA3AF"
                  editable={!loading && !isOtpExpired}
                  maxLength={6}
                />

                {isSetupFlow ? (
                  <>
                    <Text style={styles.label}>Mật khẩu mới (ít nhất 6 ký tự)</Text>
                    <TextInput value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} placeholderTextColor="#64748B" autoComplete="new-password" style={[styles.input, styles.passwordInput]} editable={!loading} />
                    <Text style={styles.label}>Nhập lại mật khẩu</Text>
                    <TextInput value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} placeholderTextColor="#64748B" autoComplete="new-password" style={[styles.input, styles.passwordInput]} editable={!loading} />
                  </>
                ) : null}

    <TouchableOpacity onPress={()=>setShowPassword(v=>!v)}><Text style={{color:"#2563EB",paddingVertical:8}}>{showPassword?"Ẩn mật khẩu":"Hiện mật khẩu"}</Text></TouchableOpacity>
                {!!errorText && (
                  <Text style={styles.errorText}>{errorText}</Text>
                )}

                <TouchableOpacity
                  style={[
                    styles.button,
                    verifyDisabled && styles.buttonDisabled,
                  ]}
                  onPress={handleVerify}
                  disabled={verifyDisabled}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text style={styles.buttonText}>{isSetupFlow ? "Xác minh và tạo mật khẩu" : "Xác nhận OTP"}</Text>
                  )}
                </TouchableOpacity>

                {resendSecondsLeft === 0 ? (
                  <TouchableOpacity
                    style={[
                      styles.secondaryButton,
                      (loading || resending) && styles.secondaryButtonDisabled,
                    ]}
                    onPress={handleResend}
                    disabled={loading || resending}
                  >
                    <Text
                      style={[
                        styles.secondaryButtonText,
                        (loading || resending) &&
                          styles.secondaryButtonTextDisabled,
                      ]}
                    >
                      {resending ? "Đang gửi..." : "Gửi lại mã"}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  style={styles.backButton}
                  onPress={goBackToPhoneInput}
                  disabled={loading || resending}
                >
                  <Text style={styles.backButtonText}>
                    Quay lại nhập số điện thoại
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.footer}>
                <Text style={styles.footerText}>
                  {formatDriverFooterCopyright(footerCopyright, brandName)}
                </Text>

                {supportPhone ? (
                  <Text style={styles.footerHotline}>
                    Hotline hỗ trợ tài xế: {supportPhone}
                  </Text>
                ) : null}
              </View>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F4F7FB",
  },
  keyboardWrap: {
    flex: 1,
  },

  scrollContent: {
    flexGrow: 1,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    justifyContent: "center",
    paddingVertical: 24,
  },
  heroBox: {
    marginBottom: 24,
    alignItems: "center",
  },
  brand: {
    fontSize: 30,
    fontWeight: "800",
    color: "#0F172A",
  },
  brandSub: {
    marginTop: 6,
    fontSize: 18,
    fontWeight: "600",
    color: "#2563EB",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 22,
    color: "#6B7280",
    marginBottom: 16,
  },
  bold: {
    fontWeight: "700",
    color: "#111827",
  },
  infoBox: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  infoBoxActive: {
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
  },
  infoBoxExpired: {
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  infoText: {
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
  },
  infoTextActive: {
    color: "#166534",
  },
  infoTextExpired: {
    color: "#9A3412",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    height: 52,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 18,
    color: "#111827",
    backgroundColor: "#F9FAFB",
    marginBottom: 10,
    letterSpacing: 6,
  },
  passwordInput: { letterSpacing: 0 },
  inputDisabled: {
    opacity: 0.65,
  },
  errorText: {
    color: "#DC2626",
    fontSize: 13,
    marginBottom: 12,
  },
  button: {
    height: 52,
    borderRadius: 14,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#93C5FD",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    marginTop: 16,
  },
  secondaryButtonDisabled: {
    borderColor: "#D1D5DB",
    backgroundColor: "#F9FAFB",
  },
  secondaryButtonText: {
    color: "#2563EB",
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
  },
  secondaryButtonTextDisabled: {
    color: "#9CA3AF",
  },
  backButton: {
    marginTop: 12,
    alignItems: "center",
  },
  backButtonText: {
    color: "#6B7280",
    fontSize: 13,
    fontWeight: "600",
  },
  footer: {
    marginTop: 20,
    alignItems: "center",
  },
  footerText: {
    fontSize: 12,
    color: "#9CA3AF",
    textAlign: "center",
    lineHeight: 18,
  },
  footerHotline: {
    marginTop: 6,
    fontSize: 12,
    color: "#2563EB",
    fontWeight: "600",
    textAlign: "center",
  },
});
