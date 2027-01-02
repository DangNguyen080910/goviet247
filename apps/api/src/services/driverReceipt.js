// One append-only device report per assignment and stage, independent of wallet writes.
export function driverReceipt(db) {
  return async (req,res,next)=>{
    const driverId=req.user?.id || req.user?.uid;
    const {tripId,acceptedAt,stage}=req.body || {};
    if(!driverId || typeof tripId!=="string" || !tripId || typeof acceptedAt!=="string" ||
        !Number.isFinite(Date.parse(acceptedAt)) || !["APP_RECEIVED","APP_RENDERED","APP_RECOVERED"].includes(stage))
      return res.sendStatus(400);
    try{
      const trip=await db.trip.findFirst({where:{id:tripId,driverId,acceptedAt:new Date(acceptedAt),
        status:{in:["ACCEPTED","CONTACTED","IN_PROGRESS"]}},select:{walletHoldId:true,status:true}});
      if(!trip?.walletHoldId)return res.sendStatus(409);
      const accepted=await db.adminTripActionLog.findFirst({where:{tripId,actorRole:"DRIVER",AND:[
        {eventData:{path:["kind"],equals:"ACCEPTED"}},
        {eventData:{path:["assignmentId"],equals:trip.walletHoldId}},
        {eventData:{path:["driverId"],equals:driverId}},
      ]}});
      if(!accepted || accepted.eventData.acceptedAt!==new Date(acceptedAt).toISOString())return res.sendStatus(409);
      await db.adminTripActionLog.create({data:{
        id:stage+"_"+accepted.id,tripId,actorRole:"DRIVER",actorUsername:accepted.actorUsername,
        fromStatus:trip.status,toStatus:trip.status,
        eventData:{version:1,kind:stage,driverId,driverName:accepted.eventData.driverName || null,
          assignmentId:trip.walletHoldId,acceptedAt:new Date(acceptedAt).toISOString()}
      }});
      return res.sendStatus(204);
    }catch(error){
      if(error.code==="P2002")return res.sendStatus(204);
      next(error);
    }
  };
}
