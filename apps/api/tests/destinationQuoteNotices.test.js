import test from "node:test";
import assert from "node:assert/strict";
import { destinationQuoteSummary, destinationConfig } from "../src/shared/destinationService.js";
import { buildDestinationSnapshot, validateDestinationConfig } from "../src/services/destinationService.js";
test("one-way and disabled destination service still show both configured quote notices", () => {
  const config = { enabled:false, allInclusiveNotice:"Giá trọn gói đã cấu hình", paymentNotice:"Thanh toán đã cấu hình" };
  for (const snapshot of [null, {eligible:false}]) {
    assert.deepEqual(destinationQuoteSummary(snapshot,config), [config.allInclusiveNotice, config.paymentNotice]);
  }
});
test("quote snapshot preserves the notice text agreed for that quote", () => {
  assert.deepEqual(destinationQuoteSummary({ eligible:false, allInclusiveNotice:"Giá đã báo", paymentNotice:"Thanh toán đã báo" },{allInclusiveNotice:"Mới"}), ["Giá đã báo","Thanh toán đã báo"]);
});
test("destination package quotes keep descriptions and include each notice only once", () => {
  const config = destinationConfig();
  const snapshot = buildDestinationSnapshot(config, {direction:"ROUND_TRIP", pickupTime:"2026-11-01T07:00:00+07:00", returnTime:"2026-11-03T12:00:00+07:00", outboundDriveMinutes:240, destinationServiceDates:[], dropoffAddress:"Khách sạn"});
  const lines = destinationQuoteSummary(snapshot,config);
  assert.equal(lines[0], snapshot.standardName);
  assert.ok(!lines.includes(snapshot.title));
  assert.equal(destinationQuoteSummary(snapshot, config, { showTitle: true })[0], snapshot.title);
  assert(lines.includes(snapshot.standardDescription));
  assert.equal(lines.filter(line => line === config.allInclusiveNotice).length,1);
  assert.equal(lines.filter(line => line === config.paymentNotice).length,1);
});

test("customer quote introduces only applicable charges as included in the total", () => {
  const charter = "Phí Bao xe tại điểm đến: 1.533.571đ";
  const overnight = "Phí Ăn nghỉ tài xế · 1 đêm: 200.000đ";
  const label = "Giá trên đã bao gồm";
  const outsideNotice = "Chỉ áp dụng cho gói Bao xe tại điểm đến.";
  for (const [mode, nights, expected] of [
    ["CHARTER", 1, [charter, overnight]],
    ["CHARTER", 0, [charter]],
    ["STANDARD", 1, [overnight]],
    ["STANDARD", 0, []],
  ]) {
    const lines = destinationQuoteSummary({
      version: 5, eligible: true, selectionMode: mode, fee: 1533571, outsideNotice,
      tourDisplay: { overnightCount: nights, overnightCost: nights * 200000 },
    });
    assert.equal(lines.includes(outsideNotice), mode === "CHARTER");
    if (expected.length) assert.deepEqual(lines.slice(-(expected.length + 1)), [label, ...expected]);
    else assert.ok(!lines.includes(label));
  }
});

test("overnight charge stays in the quote while the comparison tip belongs to the selector", () => {
  const quote = { version: 5, eligible: true, selectionMode: "STANDARD", fee: 0,
    tourDisplay: { overnightCount: 1, overnightCost: 300000, returnTime: "2026-12-01T09:00:00Z" } };
  const lines = destinationQuoteSummary(quote);
  assert.deepEqual(lines.slice(-2), ["Giá trên đã bao gồm", "Phí Ăn nghỉ tài xế · 1 đêm: 300.000đ"]);
  assert.ok(!lines.includes(destinationConfig().standardOvernightNotice));
  assert.ok(!lines.some(line => line.includes("hai chuyến một chiều")));
});

test("the editable overnight guidance has a default for existing configs and validates custom text", () => {
  const saved = { standardDescription: "Mô tả đang dùng" };
  assert.equal(validateDestinationConfig(saved), "");
  assert.match(destinationConfig(saved).standardOvernightNotice, /phí ăn nghỉ tài xế/);
  const standardOvernightNotice = "Hướng dẫn của điều hành.\nCó thể so giá trước khi đặt.";
  const updated = { ...saved, standardOvernightNotice };
  assert.equal(validateDestinationConfig(updated), "");
  assert.deepEqual(
    [destinationConfig(updated).standardDescription, destinationConfig(updated).standardOvernightNotice],
    [saved.standardDescription, standardOvernightNotice],
  );
  assert.match(validateDestinationConfig({ ...updated, standardOvernightNotice: "  " }), /standardOvernightNotice/);
});
