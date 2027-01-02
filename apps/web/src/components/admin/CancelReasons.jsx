import {useState,useEffect} from "react";
import {Button,Dialog,DialogTitle,DialogContent,DialogActions,Stack,Paper,Typography} from "@mui/material";
import {getAdminToken} from "../../utils/adminAuth";
import {historyTime} from "../../../../api/src/shared/adminHistory.js";
import TripHistoryButton from "./TripHistoryButton";

export default function CancelReasons({id,kind,count}) {
  const [page,setPage]=useState(0), [result,setResult]=useState(null), [retry,setRetry]=useState(0);
  const title={DRIVER:"Tài xế huỷ",CUSTOMER:"Khách huỷ",RIDER:"Chuyến đã huỷ"}[kind];
  useEffect(()=>{
    if(!page || !id)return;
    const controller=new AbortController();
    setResult(null);
    fetch((import.meta.env.VITE_API_BASE || "http://localhost:5050")+"/api/admin/cancellations/"+kind+"/"+encodeURIComponent(id)+"?page="+page,
      {headers:{Authorization:"Bearer "+getAdminToken()},cache:"no-store",signal:controller.signal})
      .then(r=>r.json()).then(data=>{if(!controller.signal.aborted)setResult(data || {});})
      .catch(()=>{if(!controller.signal.aborted)setResult({});});
    return ()=>controller.abort();
  },[id,kind,page,retry]);
  if(!id)return null;
  return <span onClick={e=>e.stopPropagation()}>
    <Button aria-label={"Lý do · "+title} size="small" disabled={count===0} sx={{ml:.5,minWidth:44,bgcolor:"#fff3e0",color:"#92400e",textTransform:"none"}} onClick={()=>setPage(1)}>Lý do</Button>
    <Dialog open={!!page} onClose={()=>setPage(0)} fullWidth maxWidth="sm" sx={{zIndex:19000}}>
      <DialogTitle>{title} · {result?.total ?? count} · Trang {page}</DialogTitle>
      <DialogContent dividers><Stack spacing={1}>
        {kind==="RIDER" && <Typography>Gồm cả chuyến do bên khác huỷ.</Typography>}
        {!result ? "Đang tải…" : !result.success ? <Button onClick={()=>setRetry(x=>x+1)}>Không tải được · Thử lại</Button> :
          !result.items.length ? "Không có dữ liệu." : result.items.map((row,i)=>
          <Paper key={i} variant="outlined" sx={{p:1.5,overflowWrap:"anywhere"}}>
            <Typography variant="body2">{historyTime(row.createdAt)} · {row.tripId}</Typography>
            <Typography>{row.pickupAddress} → {row.dropoffAddress}</Typography>
            <Typography sx={{my:1,color:"#92400e",whiteSpace:"pre-wrap",fontWeight:600}}>{row.reason}</Typography>
            <TripHistoryButton tripId={row.tripId}/>
          </Paper>)}
      </Stack></DialogContent>
      <DialogActions>
        <Button disabled={page<=1} onClick={()=>setPage(page-1)}>Trước</Button>
        <Button disabled={!result?.hasNext} onClick={()=>setPage(page+1)}>Tiếp</Button>
        <Button onClick={()=>setPage(0)}>Đóng</Button>
      </DialogActions>
    </Dialog>
  </span>;
}
