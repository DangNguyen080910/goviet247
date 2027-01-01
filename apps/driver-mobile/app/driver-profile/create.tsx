import Modal from "../../../mobile-chat/SafeAreaModal";
import OperatingProvincePicker from "../../components/OperatingProvincePicker";
// Path: goviet247/apps/driver-mobile/app/driver-profile/create.tsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { logoutSession } from "../../services/authApi";
import { getDriverToken, driverSessionGeneration, completeLoginContractCheck } from "../../services/storage";
import { getDriverSupportPhone } from "../../services/systemConfigApi";
import {
  getDriverContract,
  type DriverContractDocument,
  createDriverProfile,
  type DriverDocumentType,
  uploadDriverDocument,
} from "../../services/driverProfileApi";

type DocumentItem = {
  type: DriverDocumentType;
  label: string;
  hint: string;
};

type UploadedDocState = {
  localUri: string;
  fileUrl: string;
};

const VEHICLE_TYPES = [
  { label: "Xe 5 chỗ", value: "CAR_5" },
  { label: "Xe 7 chỗ", value: "CAR_7" },
  { label: "Xe 16 chỗ", value: "CAR_16" },
] as const;

const DOCUMENT_ITEMS: DocumentItem[] = [
  { type: "CCCD_FRONT", label: "CCCD mặt trước", hint: "Chụp mặt có ảnh và thông tin cá nhân trên CCCD." },
  { type: "CCCD_BACK", label: "CCCD mặt sau", hint: "Chụp mặt sau của CCCD." },
  {
    type: "VEHICLE_REGISTRATION",
    label: "Cà vẹt xe (mặt có biển số) hoặc giấy tờ tương đương",
    hint: "Chụp rõ biển số và thông tin xe trên giấy đăng ký xe (cà vẹt) hoặc giấy tờ tương đương.",
  },
  { type: "PORTRAIT", label: "Ảnh chân dung", hint: "Chụp rõ khuôn mặt của tài xế." },
  { type: "DRIVER_LICENSE", label: "Bằng lái xe — mặt trước", hint: "Chỉ chụp mặt trước bằng lái, rõ ảnh và thông tin tài xế." },
];

const PENDING_DOCUMENT_KEY = "driver.pendingDocumentPicker";

function getPickerSession(token: string) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(payload));
    return claims.uid && claims.sid ? JSON.stringify([claims.uid, claims.sid]) : null;
  } catch {
    return null;
  }
}

export default function DriverProfileCreateScreen() {
  const insets = useSafeAreaInsets();
  const [operatingProvinceCode, setOperatingProvinceCode] = useState("");
  const [citizenId, setCitizenId] = useState("");
  const [residentialAddress, setResidentialAddress] = useState("");
  const [fullName, setFullName] = useState("");
  const [vehicleType, setVehicleType] = useState("");
  const [vehicleBrand, setVehicleBrand] = useState("");
  const [vehicleFuelType, setVehicleFuelType] = useState<"ELECTRIC" | "GASOLINE" | "">("");
  const [vehicleColor, setVehicleColor] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [vehicleYear, setVehicleYear] = useState("");
  const [plateNumber, setPlateNumber] = useState("");

  const [errorText, setErrorText] = useState("");
  const [supportPhone, setSupportPhone] = useState("0326184628");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingType, setUploadingType] = useState<DriverDocumentType | null>(
    null,
  );

  const [recoveringPicker, setRecoveringPicker] = useState(Platform.OS === "android");
  const pickerBusy = useRef(Platform.OS === "android");
  const recoveryStarted = useRef(false);

  const [uploadedDocs, setUploadedDocs] = useState<
    Partial<Record<DriverDocumentType, UploadedDocState>>
  >({});

  // Restore only the same authenticated session; never restore contract consent.
  const draftKey = useRef<string | null>(null);
  const draftReady = useRef(false);
  const draftWrites = useRef<Promise<unknown>>(Promise.resolve());
  const draft = {operatingProvinceCode,citizenId,residentialAddress,fullName,vehicleType,vehicleBrand,vehicleFuelType,vehicleColor,vehicleModel,vehicleYear,plateNumber,uploadedDocs};
  const latestDraft = useRef(draft); latestDraft.current = draft;
  const saveDraft = useCallback(async () => {
    if (Platform.OS === "web" || !draftKey.current || !draftReady.current) return;
    const key = draftKey.current, value = JSON.stringify(latestDraft.current);
    const next = draftWrites.current.then(()=>SecureStore.setItemAsync(key,value));
    draftWrites.current = next.catch(()=>undefined);
    await next;
  },[]);
  const clearDraft = async () => {
    const key = draftKey.current; draftReady.current=false;
    await draftWrites.current;
    if (key) await SecureStore.deleteItemAsync(key).catch(()=>undefined);
  };
  useEffect(()=>{
    if (Platform.OS === "web") return;
    let active=true;
    void (async()=>{
      try {
        const token=await getDriverToken();
        const session=token && getPickerSession(token);
        if (!session || !active) return;
        const sid=JSON.parse(session)[1];
        const key="driver_draft_"+String(sid).replace(/[^a-zA-Z0-9_.-]/g,"_");
        draftKey.current=key;
        const value=await SecureStore.getItemAsync(key);
        if (!active) return;
        if(value){
          const d=JSON.parse(value);
          setOperatingProvinceCode(d.operatingProvinceCode||""); setCitizenId(d.citizenId||"");
          setResidentialAddress(d.residentialAddress||""); setFullName(d.fullName||"");
          setVehicleType(d.vehicleType||""); setVehicleBrand(d.vehicleBrand||""); setVehicleFuelType(d.vehicleFuelType||"");
          setVehicleColor(d.vehicleColor||""); setVehicleModel(d.vehicleModel||""); setVehicleYear(d.vehicleYear||""); setPlateNumber(d.plateNumber||"");
          setUploadedDocs(prev=>({...d.uploadedDocs,...prev}));
        }
        draftReady.current=true;
      } catch { /* Registration remains usable if no saved draft is available. */ }
    })();
    return()=>{active=false;};
  },[]);
  useEffect(()=>{ if(draftReady.current) void saveDraft().catch(()=>undefined); },[operatingProvinceCode,citizenId,residentialAddress,fullName,vehicleType,vehicleBrand,vehicleFuelType,vehicleColor,vehicleModel,vehicleYear,plateNumber,uploadedDocs,saveDraft]);
  const [contractModalVisible, setContractModalVisible] = useState(false);
  const [contractCheckedInModal, setContractCheckedInModal] = useState(false);
  const [hasAcceptedContract, setHasAcceptedContract] = useState(false);
  const [contractDocument, setContractDocument] = useState<DriverContractDocument | null>(null);
  const [contractLoading, setContractLoading] = useState(false);
  const [contractError, setContractError] = useState("");
  const [acceptedIdentity, setAcceptedIdentity] = useState("");
  const identityKey = JSON.stringify([fullName.trim(), citizenId.trim(), residentialAddress.trim(), plateNumber.trim().toUpperCase()]);

  useEffect(() => {
    if (acceptedIdentity !== identityKey) {setHasAcceptedContract(false);setContractCheckedInModal(false);}
  }, [identityKey, acceptedIdentity]);

  useEffect(() => {
    let active = true;
    void getDriverSupportPhone().then((value) => {
      const phone = String(value || "").trim();
      if (active && /^\+?\d{8,15}$/.test(phone.replace(/[ .()-]/g, ""))) {
        setSupportPhone(phone);
      }
    });
    return () => { active = false; };
  }, []);

  const supportLink = (
    <Text
      accessibilityRole="link"
      style={styles.registrationSupport}
      onPress={() => {
        const dialNumber = supportPhone.replace(/[^+\d]/g, "");
        void Linking.openURL(`tel:${dialNumber}`).catch(() => {
          Alert.alert("Hỗ trợ đăng ký", `Vui lòng gọi GoViet247 theo số ${supportPhone}.`);
        });
      }}
    >
      Hỗ trợ đăng ký: {supportPhone}
    </Text>
  );

  const allDocsUploaded = useMemo(() => {
    return DOCUMENT_ITEMS.every((item) => !!uploadedDocs[item.type]?.fileUrl);
  }, [uploadedDocs]);

  const isFormValid = useMemo(() => {
    return (
      operatingProvinceCode.length > 0 &&
      fullName.trim().length >= 2 &&
      /^\d{12}$/.test(citizenId.trim()) &&
      residentialAddress.trim().length > 0 &&
      residentialAddress.trim().length <= 500 &&
      vehicleType.trim().length > 0 &&
      vehicleBrand.trim().length > 0 &&
      !!vehicleFuelType &&
      vehicleColor.trim().length > 0 &&
      vehicleModel.trim().length > 0 &&
      vehicleYear.trim().length > 0 &&
      plateNumber.trim().length > 0 &&
      allDocsUploaded
    );
  }, [
    operatingProvinceCode,
    fullName,
    citizenId,
    residentialAddress,
    vehicleType,
    vehicleBrand,
    vehicleFuelType,
    vehicleColor,
    vehicleModel,
    vehicleYear,
    plateNumber,
    allDocsUploaded,
  ]);

  const canSubmit = useMemo(() => {
    return isFormValid && hasAcceptedContract && !submitting && !uploadingType && !recoveringPicker;
  }, [isFormValid, hasAcceptedContract, submitting, uploadingType, recoveringPicker]);

  const chooseDocumentSource = (docType: DriverDocumentType) => {
    if (Platform.OS === "web") {
      pickFromLibrary(docType);
      return;
    }

    const document = DOCUMENT_ITEMS.find(item => item.type === docType);
    Alert.alert(document?.label || "Chọn ảnh", `${document?.hint || ""}\n\nBạn muốn lấy ảnh theo cách nào?`.trim(), [
      {
        text: "Chụp ảnh",
        onPress: () => pickFromCamera(docType),
      },
      {
        text: "Chọn từ thư viện",
        onPress: () => pickFromLibrary(docType),
      },
      {
        text: "Huỷ",
        style: "cancel",
      },
    ]);
  };

  const showDocumentError = useCallback((message: string) => {
    setErrorText(message);
    Alert.alert("Ảnh giấy tờ", message);
  }, []);

  const handleUploadDocument = useCallback(async (
    docType: DriverDocumentType,
    asset: ImagePicker.ImagePickerAsset,
    token: string,
  ) => {
    const data = await uploadDriverDocument(token, docType, asset);
    if (!data?.document?.fileUrl) {
      throw new Error("Chưa nhận được ảnh đã tải lên. Vui lòng thử lại.");
    }

    setUploadedDocs((prev) => ({
      ...prev,
      [docType]: {
        localUri: asset.uri,
        fileUrl: data.document.fileUrl,
      },
    }));
  }, []);

  const handlePickerResult = useCallback(async (
    docType: DriverDocumentType,
    result: ImagePicker.ImagePickerResult | ImagePicker.ImagePickerErrorResult,
    token: string,
  ) => {
    if ("code" in result) {
      throw new Error(result.message || "Không thể lấy ảnh đã chọn.");
    }
    if (result.canceled || !result.assets?.[0]?.uri) {
      if (Platform.OS === "android" || !result.canceled) {
        showDocumentError("Chưa nhận được ảnh. Vui lòng chụp hoặc chọn ảnh lại.");
      }
      return;
    }
    await handleUploadDocument(docType, result.assets[0], token);
  }, [handleUploadDocument, showDocumentError]);

  // Android có thể tạo lại Activity khi camera hoặc thư viện ảnh đang mở.
  useEffect(() => {
    if (Platform.OS !== "android" || recoveryStarted.current) return;
    recoveryStarted.current = true;

    async function recoverDocument() {
      try {
        const result = await ImagePicker.getPendingResultAsync();
        const saved = await AsyncStorage.getItem(PENDING_DOCUMENT_KEY);
        if (!result) return;

        const pending = saved ? JSON.parse(saved) : null;
        const docType = DOCUMENT_ITEMS.find((item) => item.type === pending?.type)?.type;
        const token = await getDriverToken();
        if (!docType || !token || !pending.session || pending.session !== getPickerSession(token)) {
          showDocumentError("Không xác định được giấy tờ đã chọn. Vui lòng chọn lại ảnh.");
          return;
        }

        setUploadingType(docType);
        setErrorText("");
        await handlePickerResult(docType, result, token);
      } catch (error: any) {
        showDocumentError(error?.message || "Không thể khôi phục ảnh. Vui lòng chọn lại.");
      } finally {
        await AsyncStorage.removeItem(PENDING_DOCUMENT_KEY).catch(() => {});
        pickerBusy.current = false;
        setUploadingType(null);
        setRecoveringPicker(false);
      }
    }

    void recoverDocument();
  }, [handlePickerResult, showDocumentError]);

  const pickDocument = async (docType: DriverDocumentType, source: "camera" | "library") => {
    if (pickerBusy.current || submitting) return;
    pickerBusy.current = true;
    setUploadingType(docType);
    setErrorText("");

    try {
      const permission = source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        showDocumentError(source === "camera"
          ? "Bạn chưa cấp quyền camera."
          : "Bạn chưa cấp quyền thư viện ảnh.");
        return;
      }

      const token = await getDriverToken();
      if (!token) throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");

      await saveDraft().catch(()=>undefined);
      if (Platform.OS === "android") {
        const session = getPickerSession(token);
        await AsyncStorage.setItem(PENDING_DOCUMENT_KEY, JSON.stringify({ type: docType, session }));
      }

      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ["images"],
        // On Android quality < 1 decodes the full bitmap in Expo's native
        // CompressionImageExporter. Raw export at quality 1 avoids that memory-
        // intensive step; the existing upload validator still enforces 5 MB.
        quality: Platform.OS === "android" ? 1 : 0.8,
        allowsEditing: Platform.OS !== "android",
      };
      const result = source === "camera"
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync({ ...options, selectionLimit: 1 });

      const currentToken = await getDriverToken();
      if (!currentToken || (currentToken !== token &&
        (!getPickerSession(token) || getPickerSession(currentToken) !== getPickerSession(token)))) {
        throw new Error("Phiên đăng nhập đã thay đổi. Vui lòng chọn lại ảnh.");
      }
      await handlePickerResult(docType, result, currentToken);
    } catch (error: any) {
      showDocumentError(error?.message || "Không thể chọn hoặc tải ảnh giấy tờ lên. Vui lòng thử lại.");
    } finally {
      if (Platform.OS === "android") {
        await AsyncStorage.removeItem(PENDING_DOCUMENT_KEY).catch(() => {});
      }
      pickerBusy.current = false;
      setUploadingType(null);
    }
  };

  const pickFromCamera = (docType: DriverDocumentType) => pickDocument(docType, "camera");
  const pickFromLibrary = (docType: DriverDocumentType) => pickDocument(docType, "library");

  const openContractModal = async () => {
    setHasAcceptedContract(false); setContractCheckedInModal(false); setContractDocument(null);
    setContractError(""); setContractModalVisible(true); setContractLoading(true);
    try {
      const token = await getDriverToken();
      if (!token) throw new Error("Phiên đăng nhập đã hết hạn.");
      const data = await getDriverContract(token);
      setContractDocument(data.contract);
    } catch (error: any) { setContractError(error?.message || "Không tải được hợp đồng."); }
    finally { setContractLoading(false); }
  };

  const closeContractModal = () => {
    setContractModalVisible(false);
  };

  const confirmContractAcceptance = () => {
    if (!contractCheckedInModal || !contractDocument || contractLoading) {
      setErrorText("Vui lòng xác nhận bạn đã đọc và đồng ý hợp đồng.");
      return;
    }

    setHasAcceptedContract(true);
    setAcceptedIdentity(identityKey);
    setErrorText("");
    setContractModalVisible(false);
  };

  const handleBackToLogin = async () => {
    try {
      setErrorText("");
      await logoutSession();
      await clearDraft();
      router.replace("/");
    } catch (error) {
      console.warn("handleBackToLogin logout error:", error);
      setErrorText("Chưa thể đăng xuất. Vui lòng kiểm tra kết nối và thử lại.");
    }
  };

  const handleSubmit = async () => {
    const yearNumber = Number(vehicleYear.trim());
    if (!contractDocument || acceptedIdentity !== identityKey) {
      setHasAcceptedContract(false);
      setErrorText("Vui lòng kiểm tra thông tin và mở hợp đồng để xác nhận trước khi gửi."); return;
    }

    if (!fullName.trim()) {
      setErrorText("Vui lòng nhập họ và tên.");
      return;
    }

    if (!/^\d{12}$/.test(citizenId.trim())) {
      setErrorText("Vui lòng nhập số CCCD gồm đúng 12 chữ số.");
      return;
    }

    if (!residentialAddress.trim() || residentialAddress.trim().length > 500) {
      setErrorText("Vui lòng nhập địa chỉ cư trú (tối đa 500 ký tự).");
      return;
    }

    if (!vehicleType.trim()) {
      setErrorText("Vui lòng chọn loại xe.");
      return;
    }

    if (!vehicleBrand.trim()) {
      setErrorText("Vui lòng nhập hãng xe.");
      return;
    }

    if (!vehicleFuelType) { setErrorText("Vui lòng chọn xe điện hoặc xe xăng."); return; }
    if (!vehicleColor.trim() || vehicleColor.trim().length > 100) {
      setErrorText("Vui lòng nhập màu xe (tối đa 100 ký tự).");
      return;
    }

    if (!vehicleModel.trim()) {
      setErrorText("Vui lòng nhập dòng xe.");
      return;
    }

    if (!vehicleYear.trim() || Number.isNaN(yearNumber)) {
      setErrorText("Vui lòng nhập năm xe hợp lệ.");
      return;
    }

    if (!plateNumber.trim()) {
      setErrorText("Vui lòng nhập biển số xe.");
      return;
    }

    if (!allDocsUploaded) {
      setErrorText("Vui lòng tải lên đầy đủ 5 ảnh giấy tờ.");
      return;
    }

    if (!hasAcceptedContract) {
      setErrorText("Vui lòng đọc và đồng ý hợp đồng trước khi gửi hồ sơ.");
      return;
    }

    try {
      setSubmitting(true);
      setErrorText("");

      const token = await getDriverToken();

      if (!token) {
        throw new Error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      }

      if (!operatingProvinceCode) throw new Error("Vui lòng chọn tỉnh/thành nhận chuyến.");
      const loginGeneration=driverSessionGeneration();
      await createDriverProfile(token, {
        operatingProvinceCode,
        fullName: fullName.trim(),
        citizenId: citizenId.trim(),
        residentialAddress: residentialAddress.trim(),
        vehicleType: vehicleType,
        vehicleBrand: vehicleBrand.trim(),
        vehicleFuelType,
        vehicleColor: vehicleColor.trim(),
        vehicleModel: vehicleModel.trim(),
        vehicleYear: yearNumber,
        plateNumber: plateNumber.trim().toUpperCase(),

        documents: {
          CCCD_FRONT: uploadedDocs.CCCD_FRONT!.fileUrl,
          CCCD_BACK: uploadedDocs.CCCD_BACK!.fileUrl,
          PORTRAIT: uploadedDocs.PORTRAIT!.fileUrl,
          DRIVER_LICENSE: uploadedDocs.DRIVER_LICENSE!.fileUrl,
          VEHICLE_REGISTRATION: uploadedDocs.VEHICLE_REGISTRATION!.fileUrl,
        },

        contractAccepted: true,
        contractCode: contractDocument.code,
        contractTitle: contractDocument.title,
        contractVersion: contractDocument.version,
        contractFileHash: contractDocument.contentHash,
        contractAppVersion: "driver-mobile-web-dev",
      });

      if(!await completeLoginContractCheck(loginGeneration))return;
      await clearDraft();
      router.replace("/driver-profile/pending");
    } catch (error: any) {
      setErrorText(error?.message || "Gửi hồ sơ tài xế thất bại.");
      if (error?.code === "DRIVER_CONTRACT_CHANGED") {
        await openContractModal();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <StatusBar barStyle="dark-content" />

      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: Math.max(insets.bottom + 120, 140),
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.topBackButton}
                onPress={handleBackToLogin}
                activeOpacity={0.85}
              >
                <Text style={styles.topBackButtonText}>←</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.title}>Hoàn thiện hồ sơ tài xế</Text>
            <Text style={styles.subtitle}>
              Vui lòng nhập thông tin xe và tải đầy đủ giấy tờ để gửi admin
              duyệt.
            </Text>
            {supportLink}

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Thông tin cá nhân & xe</Text>

              <Text style={styles.label}>Họ và tên</Text>
              <TextInput
                value={fullName}
                onChangeText={(text) => {
                  setFullName(text);
                  if (errorText) setErrorText("");
                }}
                placeholder="Ví dụ: Nguyễn Văn A"
                style={styles.input}
                placeholderTextColor="#9CA3AF"
              />

              <Text style={styles.label}>Số CCCD (bắt buộc)</Text>
              <TextInput
                value={citizenId}
                onChangeText={(text) => { setCitizenId(text); if (errorText) setErrorText(""); }}
                placeholder="Nhập 12 chữ số trên CCCD"
                keyboardType="number-pad"
                maxLength={12}
                editable={!submitting}
                style={styles.input}
                placeholderTextColor="#9CA3AF"
              />

              <Text style={styles.label}>Địa chỉ cư trú (bắt buộc)</Text>
              <TextInput value={residentialAddress} onChangeText={setResidentialAddress}
                placeholder="Số nhà, đường / ấp, thôn, phường / xã, tỉnh / thành phố"
                multiline maxLength={500} editable={!submitting}
                style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]}
                placeholderTextColor="#9CA3AF" />
              <Text style={{ color: '#6B7280', marginBottom: 16 }}>Dùng để đối chiếu hồ sơ và lập hoá đơn.</Text>

              <OperatingProvincePicker value={operatingProvinceCode} onChange={setOperatingProvinceCode} />

              <Text style={styles.label}>Loại xe</Text>
              <View style={styles.vehicleTypeRow}>
                {VEHICLE_TYPES.map((item, index) => {
                  const isActive = vehicleType === item.value;

                  return (
                    <TouchableOpacity
                      key={item.value}
                      style={[
                        styles.vehicleTypeButton,
                        isActive && styles.vehicleTypeButtonActive,
                        index !== VEHICLE_TYPES.length - 1 &&
                          styles.vehicleTypeGap,
                      ]}
                      onPress={() => {
                        setVehicleType(item.value);
                        if (errorText) setErrorText("");
                      }}
                      activeOpacity={0.85}
                    >
                      <Text
                        style={[
                          styles.vehicleTypeButtonText,
                          isActive && styles.vehicleTypeButtonTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Hãng xe</Text>
              <TextInput
                value={vehicleBrand}
                onChangeText={(text) => {
                  setVehicleBrand(text);
                  if (errorText) setErrorText("");
                }}
                placeholder="Ví dụ: Toyota"
                style={styles.input}
                placeholderTextColor="#9CA3AF"
              />

              <Text style={styles.label}>Loại nhiên liệu</Text>
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
                {([['ELECTRIC','Xe điện'],['GASOLINE','Xe xăng']] as const).map(([value,label]) => <TouchableOpacity key={value} accessibilityRole="radio" accessibilityState={{checked:vehicleFuelType===value}} onPress={() => {setVehicleFuelType(value);setErrorText("");}} style={{padding:12,borderRadius:8,borderWidth:1,borderColor:vehicleFuelType===value?'#F97316':'#cbd5e1',backgroundColor:vehicleFuelType===value?'#fff7ed':'white'}}><Text style={{fontWeight:'700'}}>{vehicleFuelType===value?'● ':'○ '}{label}</Text></TouchableOpacity>)}
              </View>
              <Text style={styles.label}>Màu xe</Text>
              <TextInput value={vehicleColor} onChangeText={text => { setVehicleColor(text); if (errorText) setErrorText(""); }} maxLength={100} placeholder="Ví dụ: Trắng, Đen, Đỏ…" style={styles.input} placeholderTextColor="#9CA3AF" />

              <Text style={styles.label}>Dòng xe</Text>
              <TextInput
                value={vehicleModel}
                onChangeText={(text) => {
                  setVehicleModel(text);
                  if (errorText) setErrorText("");
                }}
                placeholder="Ví dụ: Innova"
                style={styles.input}
                placeholderTextColor="#9CA3AF"
              />

              <Text style={styles.label}>Năm đăng ký xe</Text>
              <TextInput
                value={vehicleYear}
                onChangeText={(text) => {
                  const onlyDigits = text.replace(/\D/g, "").slice(0, 4);
                  setVehicleYear(onlyDigits);
                  if (errorText) setErrorText("");
                }}
                placeholder="Ví dụ: 2020"
                keyboardType="number-pad"
                style={styles.input}
                placeholderTextColor="#9CA3AF"
              />

              <Text style={styles.label}>Biển số xe</Text>
              <TextInput
                value={plateNumber}
                onChangeText={(text) => {
                  setPlateNumber(text);
                  if (errorText) setErrorText("");
                }}
                placeholder="Ví dụ: 51H12345"
                style={styles.input}
                placeholderTextColor="#9CA3AF"
                autoCapitalize="characters"
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Giấy tờ bắt buộc</Text>
              <Text style={styles.sectionHint}>
                Hỗ trợ ảnh JPG, JPEG, PNG, WEBP. Dung lượng tối đa 5MB/ảnh.
              </Text>

              {!!errorText && <Text accessibilityLiveRegion="polite" style={styles.errorText}>{errorText}</Text>}

              {DOCUMENT_ITEMS.map((item, index) => {
                const uploaded = uploadedDocs[item.type];
                const isUploading = uploadingType === item.type;

                return (
                  <View key={item.type} style={styles.docItem}>
                    <Text style={styles.docLabel}>{index + 1}. {item.label}</Text>
                    <Text style={styles.docHint}>{item.hint}</Text>

                    {uploaded?.localUri ? (
                      <Image
                        accessibilityLabel={`Ảnh đã chọn: ${item.label}`}
                        source={{ uri: uploaded.localUri }}
                        style={styles.previewImage}
                      />
                    ) : (
                      <View style={styles.previewPlaceholder}>
                        <Text style={styles.previewPlaceholderText}>
                          Chưa có ảnh
                        </Text>
                      </View>
                    )}

                    <TouchableOpacity
                      style={[
                        styles.docButton,
                        isUploading && styles.docButtonDisabled,
                      ]}
                      onPress={() => chooseDocumentSource(item.type)}
                      disabled={!!uploadingType || recoveringPicker || submitting}
                      activeOpacity={0.85}
                    >
                      {isUploading ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <Text style={styles.docButtonText}>
                          {uploaded?.fileUrl
                            ? "Chụp / chọn lại ảnh"
                            : "Chụp / chọn ảnh"}
                        </Text>
                      )}
                    </TouchableOpacity>

                    {uploaded?.fileUrl ? (
                      <Text style={styles.uploadedText}>
                        Đã tải lên thành công
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <View style={styles.contractCard}>
              <Text style={styles.sectionTitle}>Hợp đồng hợp tác tài xế</Text>

              <Text style={styles.contractDescription}>
                Vui lòng đọc kỹ hợp đồng hợp tác tài xế trước khi gửi hồ sơ. Bạn
                chỉ có thể gửi hồ sơ khi đã xác nhận đồng ý với các điều khoản.
              </Text>

              <View style={styles.contractStatusRow}>
                <View
                  style={[
                    styles.contractStatusBadge,
                    hasAcceptedContract
                      ? styles.contractStatusBadgeAccepted
                      : styles.contractStatusBadgePending,
                  ]}
                >
                  <Text
                    style={[
                      styles.contractStatusText,
                      hasAcceptedContract
                        ? styles.contractStatusTextAccepted
                        : styles.contractStatusTextPending,
                    ]}
                  >
                    {hasAcceptedContract
                      ? "Đã đồng ý hợp đồng"
                      : "Chưa đồng ý hợp đồng"}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.contractButton}
                onPress={openContractModal}
                activeOpacity={0.85}
              >
                <Text style={styles.contractButtonText}>
                  {hasAcceptedContract ? "Xem lại hợp đồng" : "Xem hợp đồng"}
                </Text>
              </TouchableOpacity>
            </View>

            {!!errorText && (
              <View>
                <Text accessibilityLiveRegion="polite" style={styles.errorText}>{errorText}</Text>
                {supportLink}
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.submitButton,
                !canSubmit && styles.submitButtonDisabled,
              ]}
              onPress={handleSubmit}
              disabled={!canSubmit}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitButtonText}>Gửi hồ sơ tài xế</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={contractModalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeContractModal}
      >
        <View style={styles.modalOverlay}>
          <SafeAreaView style={styles.modalCard} edges={["top", "bottom", "left", "right"]}>
            <View style={styles.modalHeader}>
              <TouchableOpacity
                style={styles.modalHeaderSide}
                onPress={closeContractModal}
                activeOpacity={0.85}
              >
                <Text style={styles.modalBackText}>←</Text>
              </TouchableOpacity>

              <Text style={styles.modalHeaderTitle}>
                Hợp đồng hợp tác tài xế
              </Text>

              <View style={styles.modalHeaderSide} />
            </View>

            <ScrollView
              style={styles.modalContent}
              contentContainerStyle={styles.modalContentInner}
              showsVerticalScrollIndicator={false}
            >
              {contractLoading && <ActivityIndicator />}
              {!!contractError && (
                <View>
                  <Text accessibilityLiveRegion="polite" style={styles.contractParagraph}>{contractError}</Text>
                  {supportLink}
                </View>
              )}
              {!!contractError && <TouchableOpacity onPress={openContractModal}><Text style={styles.contractParagraph}>Thử tải lại hợp đồng</Text></TouchableOpacity>}
              {contractDocument && <>
                <Text style={styles.contractParagraph}>{contractDocument.title} · {contractDocument.version}</Text>
                <Text style={styles.contractParagraph}>Tài xế: {fullName.trim()} · CCCD: {citizenId.trim()} · Địa chỉ: {residentialAddress.trim()} · Biển số: {plateNumber.trim().toUpperCase()}</Text>
                {contractDocument.company && <Text style={styles.contractParagraph}>{contractDocument.company.name} · MST {contractDocument.company.taxCode} · {contractDocument.company.address} · Đại diện {contractDocument.company.representative}, {contractDocument.company.position}</Text>}
                {contractDocument.sections.map(section => <View key={section.heading}>
                  <Text style={[styles.contractParagraph, {fontWeight: "700"}]}>{section.heading}</Text>
                  {section.paragraphs.map((text, index) => <Text key={index} style={styles.contractParagraph}>{text}</Text>)}
                </View>)}
              </>}

              <TouchableOpacity
                style={styles.checkboxRow}
                disabled={!contractDocument || contractLoading}
                onPress={() => setContractCheckedInModal((prev) => !prev)}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    styles.checkboxBox,
                    contractCheckedInModal && styles.checkboxBoxChecked,
                  ]}
                >
                  {contractCheckedInModal ? (
                    <Text style={styles.checkboxTick}>✓</Text>
                  ) : null}
                </View>

                <Text style={styles.checkboxText}>
                  {contractDocument?.confirmation || "Vui lòng tải đầy đủ hợp đồng trước khi xác nhận."}
                </Text>
              </TouchableOpacity>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.modalSecondaryButton}
                onPress={closeContractModal}
                activeOpacity={0.85}
              >
                <Text style={styles.modalSecondaryButtonText}>Đóng</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalPrimaryButton,
                  !contractCheckedInModal && styles.modalPrimaryButtonDisabled,
                ]}
                onPress={confirmContractAcceptance}
                activeOpacity={0.85}
                disabled={!contractCheckedInModal}
              >
                <Text style={styles.modalPrimaryButtonText}>Xác nhận</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F4F7FB",
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  container: {
    flex: 1,
  },
  topBar: {
    marginBottom: 8,
    alignItems: "flex-start",
  },
  topBackButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  topBackButtonText: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
    lineHeight: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: "#6B7280",
    marginBottom: 24,
    textAlign: "center",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    marginBottom: 18,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 8,
  },
  sectionHint: {
    fontSize: 13,
    lineHeight: 20,
    color: "#6B7280",
    marginBottom: 16,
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
    fontSize: 16,
    color: "#111827",
    backgroundColor: "#F9FAFB",
    marginBottom: 14,
  },
  vehicleTypeRow: {
    flexDirection: "row",
    marginBottom: 14,
  },
  vehicleTypeButton: {
    flex: 1,
    minHeight: 42,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    backgroundColor: "#F9FAFB",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  vehicleTypeGap: {
    marginRight: 8,
  },
  vehicleTypeButtonActive: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  vehicleTypeButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#374151",
    textAlign: "center",
  },
  vehicleTypeButtonTextActive: {
    color: "#FFFFFF",
  },
  docItem: {
    marginBottom: 18,
  },
  docLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 4,
  },
  docHint: {
    fontSize: 13,
    lineHeight: 20,
    color: "#4B5563",
    marginBottom: 10,
  },
  previewImage: {
    width: "100%",
    height: 180,
    borderRadius: 14,
    marginBottom: 10,
    backgroundColor: "#E5E7EB",
  },
  previewPlaceholder: {
    width: "100%",
    height: 180,
    borderRadius: 14,
    marginBottom: 10,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
  },
  previewPlaceholderText: {
    color: "#6B7280",
    fontSize: 14,
    fontWeight: "600",
  },
  docButton: {
    height: 48,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  docButtonDisabled: {
    opacity: 0.7,
  },
  docButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  uploadedText: {
    marginTop: 8,
    color: "#059669",
    fontSize: 13,
    fontWeight: "600",
  },
  contractCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "#DBEAFE",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  contractDescription: {
    fontSize: 14,
    lineHeight: 22,
    color: "#4B5563",
    marginBottom: 14,
  },
  contractStatusRow: {
    marginBottom: 14,
  },
  contractStatusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  contractStatusBadgeAccepted: {
    backgroundColor: "#DCFCE7",
  },
  contractStatusBadgePending: {
    backgroundColor: "#FEF3C7",
  },
  contractStatusText: {
    fontSize: 13,
    fontWeight: "700",
  },
  contractStatusTextAccepted: {
    color: "#166534",
  },
  contractStatusTextPending: {
    color: "#92400E",
  },
  contractButton: {
    height: 48,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    alignItems: "center",
    justifyContent: "center",
  },
  contractButtonText: {
    color: "#1D4ED8",
    fontSize: 15,
    fontWeight: "800",
  },
  registrationSupport: {
    color: "#1D4ED8",
    textDecorationLine: "underline",
    paddingVertical: 12,
    fontWeight: "600",
  },
  errorText: {
    color: "#DC2626",
    fontSize: 13,
    marginBottom: 14,
    textAlign: "center",
  },
  submitButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: "#111827",
    alignItems: "center",
    justifyContent: "center",
  },
  submitButtonDisabled: {
    opacity: 0.55,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(17, 24, 39, 0.35)",
  },
  modalCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  modalHeader: {
    height: 64,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E7EB",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  modalHeaderSide: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  modalBackText: {
    fontSize: 24,
    fontWeight: "700",
    color: "#111827",
  },

  modalHeaderTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
  },

  modalContent: {
    flex: 1,
  },

  modalContentInner: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },

  modalFooter: {
    flexDirection: "row",
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#E5E7EB",
    backgroundColor: "#FFFFFF",
  },

  modalSecondaryButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },

  modalSecondaryButtonText: {
    color: "#374151",
    fontSize: 15,
    fontWeight: "700",
  },

  modalPrimaryButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },

  modalPrimaryButtonDisabled: {
    opacity: 0.55,
  },

  modalPrimaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    textAlign: "center",
    marginBottom: 14,
  },
  contractParagraph: {
    fontSize: 14,
    lineHeight: 22,
    color: "#374151",
    marginBottom: 14,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginTop: 8,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: "#9CA3AF",
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    marginTop: 1,
  },
  checkboxBoxChecked: {
    backgroundColor: "#2563EB",
    borderColor: "#2563EB",
  },
  checkboxTick: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  checkboxText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: "#111827",
    fontWeight: "600",
  },
});
