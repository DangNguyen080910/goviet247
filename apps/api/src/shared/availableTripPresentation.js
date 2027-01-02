// Keep the old card positions during a realtime list change, then protect
// the new positions briefly. This is display-only; server availability is immediate.
export class AvailableTripPresentation {
  constructor(onChange, schedule = setTimeout, cancel = clearTimeout) {
    this.onChange = onChange;
    this.schedule = schedule;
    this.cancel = cancel;
    this.visible = [];
    this.latest = [];
    this.phase = "idle";
    this.timer = null;
  }

  samePositions(a, b) {
    return a.length === b.length && a.every((item, index) => item.id === b[index].id);
  }

  emit() {
    this.onChange(this.visible, this.phase !== "idle", this.latest.length);
  }

  publish(items) {
    this.latest = items;
    if (this.phase !== "idle") {
      this.emit();
      return;
    }
    if (this.visible.length && !this.samePositions(this.visible, items)) {
      this.hold();
      return;
    }
    this.visible = items;
    this.emit();
  }

  remove(id) {
    this.publish(this.latest.filter(item => item.id !== id));
  }

  hold() {
    this.phase = "hold";
    this.emit();
    this.timer = this.schedule(() => {
      this.visible = this.latest;
      this.phase = "settle";
      this.emit();
      this.timer = this.schedule(() => {
        this.timer = null;
        if (!this.samePositions(this.visible, this.latest)) {
          this.hold();
          return;
        }
        this.visible = this.latest;
        this.phase = "idle";
        this.emit();
      }, 600);
    }, 1200);
  }

  canAccept(id) {
    return this.phase === "idle" && this.latest.some(item => item.id === id);
  }

  dispose() {
    if (this.timer !== null) this.cancel(this.timer);
    this.timer = null;
    this.phase = "idle";
  }
}

// Swipe mode pins the exact rendered snapshot, while latest continues to change.
export class SwipePresentation extends AvailableTripPresentation {
  pending = new Map();
  /** @type {{id:string,price:number,pickup:string,updatedAt:string,startedAt:string,invalid?:boolean}|null} */
  gesture = null;
  publish(items) {
    this.latest=items;
    const ids=new Set(items.map(t=>t.id));
    for(const item of this.visible){
      if(ids.has(item.id) || this.pending.has(item.id))continue;
      const timer=this.schedule(()=>{
        if(this.gesture)this.pending.set(item.id,null);
        else this.pending.delete(item.id);
        this.reconcile();
      },5000);
      this.pending.set(item.id,timer);
    }
    if(this.gesture && !items.some(t=>matchesSwipe(this.gesture,t)))this.gesture.invalid=true;
    this.reconcile();
  }
  reconcile(){
    if(!this.gesture){
      for(const [id,timer] of this.pending)if(timer===null)this.pending.delete(id);
      // Preserve all card positions while any expired offer is still on screen.
      const byId=new Map(this.latest.map(item=>[item.id,item]));
      const old=new Set(this.visible.map(item=>item.id));
      this.visible=this.pending.size ? [
        ...this.visible.filter(t=>this.pending.has(t.id)||byId.has(t.id)).map(t=>this.pending.has(t.id)?t:byId.get(t.id)),
        ...this.latest.filter(t=>!old.has(t.id))
      ] : this.latest;
    }
    this.onChange([...this.visible],false,this.latest.length);
  }
  canAccept(id){
    return !this.pending.has(id) && super.canAccept(id);
  }
  begin(item){
    if(this.gesture || !this.canAccept(item.id) || !item.updatedAt)return false;
    const snapshot={id:item.id,price:item.totalPrice,pickup:item.pickupTime,updatedAt:item.updatedAt,
      startedAt:new Date().toISOString()};
    if(!this.latest.some(t=>matchesSwipe(snapshot,t)))return false;
    this.gesture=snapshot;
    return true;
  }
  finish(id){
    const snapshot=this.gesture;
    if(!snapshot || snapshot.id!==id)return null;
    this.gesture=null;
    this.reconcile();
    return !snapshot.invalid && this.canAccept(id) && this.latest.some(t=>matchesSwipe(snapshot,t)) ? snapshot : null;
  }
  dispose(){
    for(const timer of this.pending.values())this.cancel(timer);
    this.pending.clear();
    this.gesture=null;
    super.dispose();
  }
}
function matchesSwipe(snapshot,item){
  return snapshot.id===item.id && snapshot.updatedAt===item.updatedAt &&
    snapshot.price===item.totalPrice && snapshot.pickup===item.pickupTime;
}
export function completedSwipe(dx,dy,travel){
  return travel>=80 && dx>=travel*.8 && Math.abs(dy)<48;
}
