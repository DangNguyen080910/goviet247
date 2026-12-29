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
