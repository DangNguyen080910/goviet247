import {TextField,MenuItem} from "@mui/material";
import {TRIP_SORT_OPTIONS} from "../../../../api/src/shared/tripListSort.js";
export default function TripSortPicker({value,onChange,extra=[],exclude=[]}){
 const choices=[...TRIP_SORT_OPTIONS,...extra].filter(([key])=>!exclude.includes(key));
 if(!choices.some(([key])=>key===value))choices.push([value,"Theo cột đang chọn"]);
 return <TextField select size="small" label="Sắp xếp" value={value} onChange={e=>onChange(e.target.value)} sx={{minWidth:190}}>{choices.map(([key,label])=><MenuItem key={key} value={key}>{label}</MenuItem>)}</TextField>;
}
