import {useCallback,useRef,useState} from 'react';
import {router,useFocusEffect} from 'expo-router';
import {ActivityIndicator,Pressable,ScrollView,Switch,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {getAdminUser} from '../services/storage';
import {AutoApprovalConfig,AutoApprovalField,DispatchConfig,getAutoApprovalConfig,setAutoApprovalConfig} from '../services/tripAutoApprovalApi';

const controls:[AutoApprovalField,string,string][]=[
  ['autoApproveNewTrips','Tự duyệt chuyến mới','Sau khi khách xác thực và đặt chuyến thành công.'],
  ['autoApproveRequeuedTrips','Tự duyệt lại chuyến tài xế huỷ','Khi tài xế huỷ hoặc điều hành đưa chuyến tài xế huỷ về chờ duyệt để tìm tài xế khác.'],
];
export default function ConfigScreen() {
  const [config,setConfig]=useState<AutoApprovalConfig|null>(null),[busy,setBusy]=useState(true),[allowed,setAllowed]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState('');
  const active=useRef(false),mutation=useRef(false),generation=useRef(0);
  const load=useCallback(async()=>{
    if(mutation.current)return;
    const current=++generation.current;setBusy(true);
    try {
      const user=await getAdminUser();const admin=user?.role === 'ADMIN';
      if(!active.current || current !== generation.current)return;setAllowed(admin);
      if(!admin){setConfig(null);return;}
      const latest=await getAutoApprovalConfig();if(active.current && current === generation.current){setConfig(latest);setError('');}
    }catch(e:any){if(active.current && current === generation.current){setConfig(null);setError(e.message || 'Không tải được cấu hình.');}}
    finally{if(active.current && current === generation.current)setBusy(false);}
  },[]);
  useFocusEffect(useCallback(()=>{active.current=true;void load();return()=>{active.current=false;};},[load]));
  async function toggle(field:AutoApprovalField|"dispatchConfig",value:boolean|DispatchConfig) {
    if(!allowed || !config || mutation.current)return;
    const current=++generation.current;mutation.current=true;setBusy(true);setError('');setSaved('');
    try{const latest=await setAutoApprovalConfig(field,value,config.updatedAt);if(active.current && current === generation.current){setConfig(latest);setSaved('Đã lưu. Áp dụng cho yêu cầu phát sinh từ bây giờ.');}}
    catch(e:any){if(active.current && current === generation.current)setError(e.message || 'Chưa xác nhận được thay đổi. Hãy tải lại để kiểm tra.');try{const latest=await getAutoApprovalConfig();if(active.current && current === generation.current)setConfig(latest);}catch{if(active.current && current === generation.current)setConfig(null);}}
    finally{mutation.current=false;if(active.current && current === generation.current)setBusy(false);}
  }
  const dispatch=config?.dispatchConfig;
  function changeDispatch<K extends keyof DispatchConfig>(key:K,value:DispatchConfig[K]){if(dispatch)void toggle('dispatchConfig',{...dispatch,[key]:value});}
  function choice(label:string,selected:boolean,onPress:()=>void,disabled=false){return <Pressable key={label} accessibilityRole="button" accessibilityState={{selected,disabled:busy||disabled}} disabled={busy||disabled} onPress={onPress} style={{padding:10,borderRadius:8,backgroundColor:selected?'#dbeafe':'#f1f5f9',opacity:busy||disabled?0.5:1}}><Text style={{color:'#1e40af'}}>{selected?'✓ ':''}{label}</Text></Pressable>;}
  return <SafeAreaView style={{flex:1,backgroundColor:'#f8fafc'}}><ScrollView contentContainerStyle={{padding:16,gap:16}}>
    <Pressable accessibilityRole="button" onPress={()=>router.back()}><Text style={{color:'#2563eb'}}>‹ Trở về</Text></Pressable>
    <Text style={{fontSize:24,fontWeight:'800'}}>Cấu Hình · Chuyến Đi</Text>
    {busy && <ActivityIndicator/>}
    {!busy && !allowed ? <Text>Chỉ Admin được xem và thay đổi cấu hình này.</Text> : allowed ? <>
      <Text>Chọn phạm vi phát chuyến và điều kiện số chỗ. Cấu hình lưu ngay; hai công tắc hoạt động độc lập. Không tự xử lý chuyến cũ đang chờ.</Text>
      {!!error && <Text accessibilityRole="alert" style={{padding:12,color:'#b91c1c',backgroundColor:'#fef2f2',borderRadius:10}}>{error}</Text>}
      {!!saved && <Text style={{padding:12,color:'#166534',backgroundColor:'#f0fdf4',borderRadius:10}}>{saved}</Text>}
      {controls.map(([field,label,description])=><View key={field} style={{padding:16,backgroundColor:'#fff',borderRadius:14,borderWidth:1,borderColor:'#e2e8f0',gap:10}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:12}}><Text style={{fontWeight:'700',fontSize:17,flex:1}}>{label}</Text><Switch accessibilityLabel={label} disabled={busy || !config} value={config?.[field] === true} onValueChange={value=>toggle(field,value)}/></View>
        <Text style={{color:config?.[field] ? '#15803d' : '#64748b'}}>{!config ? 'Chưa tải' : config[field] ? 'Đang bật' : 'Đang tắt'}</Text><Text>{description}</Text>
      </View>)}
      {dispatch&&<View style={{padding:16,backgroundColor:'#fff',borderRadius:14,gap:10}}>
        <Text style={{fontWeight:'700',fontSize:18}}>Phạm vi phát chuyến</Text>
        {([['LOCAL','Theo vùng điểm đón'],['ALL','Toàn quốc'],['EXPAND','Theo vùng, sau đó mở rộng'],['CUSTOM','Theo vùng Admin chỉ định']] as const).map(([id,label])=>choice(label,dispatch.mode===id,()=>changeDispatch('mode',id)))}
        {dispatch.mode==='EXPAND'&&<><Text>Mở rộng sau</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[...new Set([5,10,15,30,60,dispatch.expandAfterMinutes])].sort((a,b)=>a-b).map(n=>choice(n+' phút',dispatch.expandAfterMinutes===n,()=>changeDispatch('expandAfterMinutes',n)))}</View></>}
        <Text>Chuyến nối miền Nam với Lâm Đồng/Khánh Hòa ưu tiên cả hai vùng trong chế độ theo vùng hoặc mở rộng, vẫn lọc xe và nhiên liệu.</Text>
        {dispatch.mode==='CUSTOM'&&([['NORTH','Miền Bắc'],['CENTRAL','Miền Trung (trừ Lâm Đồng, Khánh Hòa)'],['SOUTH_LINK','Nam Trung Bộ kết nối miền Nam'],['SOUTH','Miền Nam']] as const).map(([id,label])=>choice(label,dispatch.regions.includes(id),()=>changeDispatch('regions',dispatch.regions.includes(id)?dispatch.regions.filter(r=>r!==id):[...dispatch.regions,id]),dispatch.regions.length===1&&dispatch.regions.includes(id)))}
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{flex:1}}>Bao gồm tài xế chưa xác nhận khu vực khi phát rộng</Text><Switch disabled={busy||(dispatch.mode==='LOCAL'&&!dispatch.fallbackAll)} value={dispatch.includeUnconfirmed} onValueChange={v=>changeDispatch('includeUnconfirmed',v)}/></View>
        <Text style={{fontWeight:'700'}}>Điều kiện số chỗ</Text>
        {choice('Bằng hoặc lớn hơn yêu cầu khách',dispatch.seatMode==='MINIMUM',()=>changeDispatch('seatMode','MINIMUM'))}
        {choice('Đúng số chỗ khách yêu cầu',dispatch.seatMode==='EXACT',()=>changeDispatch('seatMode','EXACT'))}
        <Text>✓ Đúng nhiên liệu khách yêu cầu (bắt buộc)</Text>
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Text style={{flex:1}}>Mở rộng toàn quốc ngay khi không có tài xế phù hợp</Text><Switch disabled={busy||dispatch.mode==='ALL'} value={dispatch.fallbackAll} onValueChange={v=>changeDispatch('fallbackAll',v)}/></View>
        {dispatch.mode==='ALL'&&<Text>Đã phát toàn quốc ngay, không cần chờ mở rộng.</Text>}
      </View>}
      <Text style={{padding:14,backgroundColor:'#eff6ff',color:'#1e3a5f',borderRadius:12}}>Chỉ tự duyệt khi xác minh được mọi điểm đón/đến: số nhà, địa điểm cụ thể, hoặc ấp/thôn kèm xã và tỉnh. Địa chỉ quá chung, chưa rõ miền hoặc không có tài xế phù hợp trong phạm vi đã cấu hình sẽ giữ chờ duyệt và báo điều hành. Bước sàng lọc không bảo đảm địa chỉ thực tế chính xác.</Text>
      <Text>Mỗi lần tự duyệt thành công đều có thông báo cập nhật chuyến và lưu lịch sử. Hoàn ví/ghi phạt khi huỷ giữ theo lựa chọn hiện tại.</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void load()} style={{padding:14,backgroundColor:'#2563eb',borderRadius:10,opacity:busy?0.5:1}}><Text style={{textAlign:'center',color:'white',fontWeight:'700'}}>Tải lại trạng thái</Text></Pressable>
    </> : null}
  </ScrollView></SafeAreaView>;
}
