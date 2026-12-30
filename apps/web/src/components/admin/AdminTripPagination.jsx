import TripSortPicker from "../common/TripSortPicker.jsx";
import {useEffect,useMemo,useState} from "react";
import {Box,Button,MenuItem,TextField,Typography} from "@mui/material";

export function useAdminTripPaging(tab,search,sort) {
  const [q,setQ]=useState(search.trim());
  const [pageSize,setPageSize]=useState(20);
  const [dateFrom,setDateFrom]=useState("");
  const [dateTo,setDateTo]=useState("");
  const [position,setPosition]=useState({key:"",page:1});
  const [meta,setMeta]=useState(null);
  useEffect(()=>{const timer=setTimeout(()=>setQ(search.trim()),300);return()=>clearTimeout(timer);},[search]);
  const key=JSON.stringify([tab,q,sort.column,sort.direction,pageSize,dateFrom,dateTo]);
  const page=position.key===key?position.page:1;
  const query=useMemo(()=>new URLSearchParams({page:String(page),pageSize:String(pageSize),q,sortBy:sort.column,sortDirection:sort.direction,...(dateFrom?{dateFrom}:{}),...(dateTo?{dateTo}:{})}).toString(),[page,pageSize,q,sort.column,sort.direction,dateFrom,dateTo]);
  function setPage(next){setPosition({key,page:Math.max(1,next)});}
  function receive(value){setMeta(value);if(value&&page>value.totalPages)setPage(value.totalPages);}
  return {query,page,pageSize,setPageSize,dateFrom,setDateFrom,dateTo,setDateTo,setPage,meta,receive,key};
}
export default function AdminTripPagination({paging:p,loading,sortControls}) {
  const total=p.meta?.total??0, pages=p.meta?.totalPages??1;
  function filterToday() {
    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    p.setDateFrom(today);
    p.setDateTo(today);
    p.setPage(1);
  }
  return <Box sx={{display:"flex",gap:1,alignItems:"center",flexWrap:"wrap",my:2}}>
    {sortControls && <TripSortPicker value={sortControls.sort.column+":"+sortControls.sort.direction} onChange={value=>{const [column,direction]=value.split(":");sortControls.setSort({column,direction});}} extra={[["accepted:desc","Nhận chuyến gần nhất"],["cancelled:desc","Hủy gần nhất"],["verified:desc","Duyệt gần nhất"]]}/>}
    <TextField size="small" type="date" label="Giờ đón từ ngày" value={p.dateFrom} onChange={e=>{p.setDateFrom(e.target.value);if(p.dateTo&&e.target.value>p.dateTo)p.setDateTo(e.target.value);}} slotProps={{inputLabel:{shrink:true}}}/>
    <TextField size="small" type="date" label="Đến ngày" value={p.dateTo} onChange={e=>{p.setDateTo(e.target.value);if(p.dateFrom&&e.target.value&&e.target.value<p.dateFrom)p.setDateFrom(e.target.value);}} slotProps={{inputLabel:{shrink:true}}}/>
    <Button size="small" variant="outlined" onClick={filterToday}>Hôm nay</Button>
    <TextField select size="small" label="Chuyến/trang" value={p.pageSize} onChange={e=>p.setPageSize(Number(e.target.value))} sx={{minWidth:125}}>
      {[20,50,100].map(n=><MenuItem key={n} value={n}>{n}</MenuItem>)}
    </TextField>
    <Typography variant="body2" sx={{ml:"auto"}}>{loading?"Đang tải…":`Tổng: ${total.toLocaleString("vi-VN")} chuyến · Trang ${p.page}/${pages}`}</Typography>
    <Button size="small" variant="outlined" disabled={loading||p.page<=1} onClick={()=>p.setPage(p.page-1)}>Trước</Button>
    <Button size="small" variant="outlined" disabled={loading||p.page>=pages} onClick={()=>p.setPage(p.page+1)}>Tiếp</Button>
  </Box>;
}
