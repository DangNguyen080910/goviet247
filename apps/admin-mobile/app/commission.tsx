import TripVehicleButton from "../components/TripVehicleButton";
import TripCode from "../components/TripCode";
import TripHistoryButton from "../components/TripHistoryButton";
import {useCallback,useEffect,useRef,useState} from 'react';
import {router,useFocusEffect,useLocalSearchParams} from 'expo-router';
import {ActivityIndicator,Alert,KeyboardAvoidingView,Modal,Platform,Pressable,RefreshControl,ScrollView,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {confirmCommissionInvoice,downloadCommissionDay,fetchCommissionDay,fetchCommissionSummary,vietnamToday} from '../services/adminCommissionApi';
const money=(v:unknown)=>`${Number(v||0).toLocaleString('vi-VN')} đ`;
const button={padding:12,borderRadius:10,backgroundColor:'#1976d2',alignItems:'center' as const};
export default function CommissionScreen(){
  const params=useLocalSearchParams<{day?:string}>();
  const initial=typeof params.day==='string'?params.day:vietnamToday();
  const [day,setDay]=useState(initial),[draftDay,setDraftDay]=useState(initial),[pendingOnly,setPendingOnly]=useState(true);
  const [data,setData]=useState<any>(null),[summary,setSummary]=useState<any>(null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [selected,setSelected]=useState<any>(null),[number,setNumber]=useState(''),[issuedDay,setIssuedDay]=useState(vietnamToday()),[saveError,setSaveError]=useState('');
  const version=useRef(0);
  useEffect(()=>{if(typeof params.day==='string'){setDay(params.day);setDraftDay(params.day);}},[params.day]);
  const load=useCallback(async()=>{const id=++version.current;setLoading(true);setError('');setData(null);setSummary(null);try{const [d,s]=await Promise.all([fetchCommissionDay(day,pendingOnly),fetchCommissionSummary()]);if(id===version.current){setData(d);setSummary(s.summary);}}catch(e:any){if(id===version.current)setError(e.message);}finally{if(id===version.current)setLoading(false);}},[day,pendingOnly]);
  useFocusEffect(useCallback(()=>{void load();const timer=setInterval(()=>void load(),60000);return()=>{version.current++;clearInterval(timer);};},[load]));
  async function download(format:'invoice-xlsx'|'xlsx'|'pdf'){if(busy)return;setBusy(true);try{await downloadCommissionDay(day,format,pendingOnly);}catch(e:any){Alert.alert('Chưa xuất được',e.message);}finally{setBusy(false);}}
  async function confirm(){if(busy)return;setBusy(true);setSaveError('');try{await confirmCommissionInvoice(selected.tripId,number.trim(),issuedDay);setSelected(null);await load();}catch(e:any){setSaveError(e.message);}finally{setBusy(false);}}
  return <SafeAreaView style={{flex:1,backgroundColor:'#f1f5f9'}}><ScrollView contentContainerStyle={{padding:16,gap:14,paddingBottom:50}} refreshControl={<RefreshControl refreshing={loading} onRefresh={load}/>}>
    <Pressable onPress={()=>router.back()}><Text style={{color:'#1976d2'}}>‹ Quay lại</Text></Pressable><Text style={{fontSize:25,fontWeight:'800'}}>Hoa Hồng · Hóa đơn theo ngày</Text>
    {summary&&<View style={{padding:14,backgroundColor:'#fff3cd',borderRadius:12,gap:5}}><Text style={{fontWeight:'800'}}>Hôm nay {summary.day} · Giờ Việt Nam</Text><Text>{summary.todayTotal} chuyến cần kiểm tra · Chưa xác nhận: {summary.pendingToday} · Đã xác nhận: {summary.confirmedToday}</Text><Text>Kỳ trước chưa xác nhận: {summary.earlierPending}. Nhắc 21:00; chuyến sau giờ nhắc vẫn được theo dõi.</Text></View>}
    <Text>Ngày cần xem (YYYY-MM-DD)</Text><TextInput accessibilityLabel="Ngày xem hoa hồng" value={draftDay} onChangeText={setDraftDay} autoCapitalize="none" placeholder="2026-11-08" style={{padding:12,backgroundColor:'white',borderRadius:8}}/>
    <View style={{flexDirection:'row',gap:8}}><Pressable style={[button,{flex:1}]} onPress={()=>{setDay(draftDay);setSelected(null);}}><Text style={{color:'white'}}>Xem ngày</Text></Pressable><Pressable style={[button,{flex:1}]} onPress={()=>{setDay(vietnamToday());setDraftDay(vietnamToday());}}><Text style={{color:'white'}}>Hôm nay</Text></Pressable></View>
    <Pressable onPress={()=>setPendingOnly(!pendingOnly)}><Text style={{color:'#1976d2'}}>Đang xem: {pendingOnly?'Chưa xác nhận phát hành':'Tất cả'} · Bấm đổi</Text></Pressable>
    <Pressable disabled={busy||loading||!data?.items?.some((i:any)=>!i.invoice&&(i.commissionGross>0||i.note))} onPress={()=>download('invoice-xlsx')} style={[button,{opacity:busy||loading?0.5:1}]}><Text style={{color:'white',fontWeight:'800'}}>{busy?'Đang xử lý…':'Xuất mẫu VIN-HOADON (chưa xác nhận)'}</Text></Pressable>
    <View style={{flexDirection:'row',gap:8}}>{(['xlsx','pdf'] as const).map(format=><Pressable key={format} style={[button,{flex:1}]} disabled={busy||loading||!data} onPress={()=>download(format)}><Text style={{color:'white'}}>Bảng hoa hồng {format.toUpperCase()}</Text></Pressable>)}</View>
    <Text style={{color:'#92400e'}}>Tải file không phải phát hành hóa đơn. Mẫu điền MST/CCCD, tên tài xế, địa chỉ; dịch vụ 1, thanh toán TM/CK/Bù trừ. Kiểm tra thông tin thuế, VAT và ngày lập trên VIN-HOADON trước khi ký. Dữ liệu cũ dùng mốc cập nhật lúc nâng cấp, cần đối chiếu.</Text>
    {!!error&&<Text style={{color:'#b91c1c'}}>{error}</Text>}{loading&&<ActivityIndicator/>}
    {data&&<Text style={{fontWeight:'800'}}>{data.items.length} chuyến · Phí gồm VAT {money(data.totals.gross)} · VAT {money(data.totals.vat)}</Text>}
    {data?.items?.map((i:any)=><View key={i.tripId} style={{backgroundColor:'white',padding:14,borderRadius:12,gap:6}}><Text style={{fontWeight:'800'}}>{i.driverName}</Text><TripCode tripId={i.tripId}/><TripHistoryButton tripId={i.tripId}/><TripVehicleButton tripId={i.tripId}/><Text>{new Date(i.eventAt).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh', hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}{i.recognitionEstimated?' · Mốc dữ liệu cũ':''}</Text><Text selectable>MST/CCCD: {i.citizenId||'Chưa cập nhật'}</Text><Text>{i.residentialAddress||'Thiếu địa chỉ'}</Text><Text>Phí gồm VAT: {money(i.commissionGross)} · Trước VAT: {money(i.commissionNet)} · VAT: {money(i.commissionVat)}</Text>
      {i.invoice?<Text style={{color:'#15803d'}}>Đã xác nhận: {i.invoice.invoiceNumber} · {new Date(i.invoice.issuedAt).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh', day: "2-digit", month: "2-digit", year: "numeric" })}</Text>:i.commissionGross>0?<Pressable style={button} onPress={()=>{setSelected(i);setNumber('');setIssuedDay(vietnamToday());setSaveError('');}}><Text style={{color:'white'}}>Xác nhận đã phát hành</Text></Pressable>:<Text>{i.note||'Không phát sinh phí'}</Text>}
    </View>)}
    {data&&!data.items.length&&<Text>Không có chuyến phù hợp bộ lọc.</Text>}
  </ScrollView><Modal visible={!!selected} transparent animationType="slide" onRequestClose={()=>!busy&&setSelected(null)}>
    <KeyboardAvoidingView style={{flex:1,justifyContent:'center',backgroundColor:'#0008',padding:20}} behavior={Platform.OS==='ios'?'padding':'height'}>
      <ScrollView contentContainerStyle={{flexGrow:1,justifyContent:'center'}} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <View style={{padding:20,backgroundColor:'white',borderRadius:14,gap:14}}><Text style={{fontWeight:'800',fontSize:19}}>Xác nhận hóa đơn đã phát hành</Text><Text>{selected?.driverName}: {money(selected?.commissionGross)}. Chỉ lưu sau khi đã phát hành hóa đơn thực tế cho chuyến này; đây không phải thao tác ký hóa đơn.</Text><TextInput accessibilityLabel="Ký hiệu và số hóa đơn" placeholder="Ký hiệu / số hóa đơn" value={number} onChangeText={setNumber} maxLength={100} style={{borderWidth:1,borderColor:'#cbd5e1',padding:12}}/><TextInput accessibilityLabel="Ngày lập trên hóa đơn" placeholder="Ngày lập YYYY-MM-DD" value={issuedDay} onChangeText={setIssuedDay} style={{borderWidth:1,borderColor:'#cbd5e1',padding:12}}/>{!!saveError&&<Text style={{color:'#b91c1c'}}>{saveError}</Text>}<Pressable disabled={busy||!number.trim()} onPress={()=>Alert.alert('Đã phát hành trên VIN-HOADON?',`Lưu xác nhận ${number} cho chuyến này?`,[{text:'Hủy',style:'cancel'},{text:'Lưu xác nhận',onPress:()=>void confirm()}])} style={button}><Text style={{color:'white'}}>Lưu xác nhận</Text></Pressable><Pressable disabled={busy} onPress={()=>setSelected(null)}><Text>Hủy</Text></Pressable></View>
      </ScrollView>
    </KeyboardAvoidingView>
  </Modal></SafeAreaView>;
}
