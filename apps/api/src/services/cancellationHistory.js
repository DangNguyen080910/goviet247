import { getDriverCancellationStats } from "./driverCancellationStats.js";

const route = {id:true,pickupAddress:true,dropoffAddress:true};
export const cancellationHistory = db => async (req,res) => {
  const {kind,id}=req.params;
  const page=Number(req.query.page || 1);
  if(!["DRIVER","CUSTOMER","RIDER"].includes(kind) || !id || id.length>100 ||
      !Number.isInteger(page) || page<1 || page>100000)
    return res.status(400).json({success:false,message:"Bộ lọc không hợp lệ."});
  const take=20, skip=(page-1)*take;
  try {
    res.set("Cache-Control","private, no-store");
    let items,total;
    if(kind==="RIDER"){
      const where={riderId:id,status:"CANCELLED"};
      const [count,trips]=await Promise.all([
        db.trip.count({where}),
        db.trip.findMany({where,select:{...route,cancelledAt:true,cancelReason:true},
          orderBy:[{cancelledAt:"desc"},{id:"desc"}],skip,take})
      ]);
      total=count;
      items=trips.map(t=>({tripId:t.id,createdAt:t.cancelledAt,reason:t.cancelReason,
        pickupAddress:t.pickupAddress,dropoffAddress:t.dropoffAddress}));
    }else{
      const events=[];
      await getDriverCancellationStats(db,[id],e=>{
        if(e.kind===kind+"_CANCELLED")events.push(e);
      });
      total=events.length;
      const rows=events.sort((a,b)=>b.createdAt-a.createdAt || a.tripId.localeCompare(b.tripId)).slice(skip,skip+take);
      const trips=await db.trip.findMany({where:{id:{in:rows.map(e=>e.tripId)}},select:route});
      const byId=new Map(trips.map(t=>[t.id,t]));
      items=rows.map(({tripId,createdAt,reason})=>({tripId,createdAt,reason,...byId.get(tripId)}));
    }
    for(const row of items){
      if(!row.reason?.trim() || /^(Tài xế huỷ chuyến|Driver huỷ chuyến|Đã hủy chuyến)$/i.test(row.reason))
        row.reason="Chưa ghi nhận lý do cụ thể";
    }
    return res.json({success:true,items,total,page,hasNext:skip+take<total});
  } catch(error) {
    console.error("[cancellationHistory]",error?.code);
    return res.status(500).json({success:false,message:"Không tải được lịch sử huỷ."});
  }
};
