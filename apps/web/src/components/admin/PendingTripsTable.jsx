import TripSortHeader, { useTripSort } from "../../components/common/TripSortHeader.jsx";
import { sortTripRows, tripSortDate, tripSortNumber } from "../../../../api/src/shared/tripTableSort.js";
import TripCode from "../common/TripCode.jsx";
import TripHistoryButton from "./TripHistoryButton";
import { tripDestinationPoints } from '../../../../api/src/shared/tripRoute.js';
import TripMoney from "./TripMoney";
// Path: goviet247/apps/web/src/components/admin/PendingTripsTable.jsx
import { useEffect, useMemo, useState } from "react";
import { Button } from "@mui/material";
import CancelTripDialog from "./CancelTripDialog";
import { getAdminToken } from "../../utils/adminAuth";
import { normalizeDisplayAddress } from "../../api/adminTrips";
import { formatCarType } from "../../utils/formatCarType";
import AdminTableScroll, { tripActionCellStyle } from "./AdminTableScroll";

// Bật debug nếu cần (mặc định tắt)
const DEBUG_PENDING_TIME = false;

// Parse date an toàn (hỗ trợ cả Date object lẫn string)
function parseDate(input) {
  if (!input) return null;
  if (input instanceof Date) return input;

  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

// Format thời gian cho dễ đọc (giờ VN)
function formatNgayGio(input) {
  const d = parseDate(input);
  if (!d) return input ? String(input) : "-";
  return d.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false });
}

function formatGia(v) {
  if (v == null) return "-";
  const num = Number(v);
  if (!Number.isFinite(num)) return String(v);
  return num.toLocaleString("vi-VN");
}

function formatFuelPreference(value) {
  const map = {
    ANY: "Không yêu cầu",
    ELECTRIC: "Xe điện",
    GASOLINE: "Xe xăng",
  };

  return map[value] || value || "Không yêu cầu";
}

// Tính phút chờ từ createdAt (fallback khi BE chưa trả pendingMinutes)
function tinhPhutChoFallback(createdAt) {
  const d = parseDate(createdAt);
  if (!d) return 0;

  const diffMs = Date.now() - d.getTime();
  const minutes = Math.floor(diffMs / 60000);

  // Clamp để tránh âm (nếu data bị "tương lai")
  return Math.max(0, minutes);
}

// Ưu tiên pendingMinutes từ BE, fallback mới tự tính
function layPhutCho(trip) {
  const pm = Number(trip?.pendingMinutes);
  if (Number.isFinite(pm) && pm >= 0) return pm;
  return tinhPhutChoFallback(trip?.createdAt);
}

// Ưu tiên alertCount từ BE mới, fallback về pendingAlertCount nếu cần
function laySoLanCanhBao(trip) {
  const count = Number(trip?.alertCount ?? trip?.pendingAlertCount ?? 0);
  if (Number.isFinite(count) && count >= 0) return count;
  return 0;
}

// Ưu tiên lastAlertAt từ BE mới, fallback về pendingAlertAt nếu cần
function layLanCuoiCanhBao(trip) {
  return trip?.lastAlertAt || trip?.pendingAlertAt || null;
}

function pickPhone(user) {
  return user?.phones?.[0]?.e164 || "";
}

function renderStopsCell(trip) {
  const destinations = tripDestinationPoints(trip);
  if (!destinations.length) return "-";
  return (
    <div style={{ display: "grid", gap: 4 }}>
      {destinations.map((point, index) => (
        <div key={index} style={{ lineHeight: 1.35 }}>
          {point.label}: {normalizeDisplayAddress(point.address)}
        </div>
      ))}
    </div>
  );
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .trim();
}

function getPendingTripRiderName(trip) {
  return (
    trip?.riderName ||
    trip?.rider?.riderProfile?.fullName ||
    trip?.rider?.displayName ||
    pickPhone(trip?.rider) ||
    "-"
  );
}

function getPendingTripBookerName(trip) {
  return (
    trip?.customer?.displayName ||
    trip?.riderName ||
    pickPhone(trip?.customer) ||
    "-"
  );
}

function getPendingTripBookerPhone(trip) {
  return trip?.customer?.phones?.[0]?.e164 || trip?.riderPhone || "-";
}

const sortValues = {
  id: t => t.tripId || t.id,
  pickup: t => normalizeDisplayAddress(t.pickupAddress),
  dropoff: t => tripDestinationPoints(t).map(point => normalizeDisplayAddress(point.address)).join(" → "),
  car: t => formatCarType(t.carType),
  fuel: t => formatFuelPreference(t.fuelPreference),
  pickupTime: t => tripSortDate(t.pickupTime),
  returnTime: t => tripSortDate(t.returnTime),
  price: t => tripSortNumber(t.totalPrice),
  cancelReason: t => t.cancelReason,
  cancelledAt: t => tripSortDate(t.cancelledAt),
  creator: t => t.creatorName || t.rider?.displayName || pickPhone(t.rider),
  rider: getPendingTripBookerName,
  created: t => tripSortDate(t.createdAt),
  waiting: layPhutCho,
  alerts: laySoLanCanhBao,
  status: t => t.status,
};

/**
 * mode (tương thích 2 kiểu):
 * - "PENDING" / "active"      => /api/admin/pending-trips
 * - "CANCELLED" / "cancelled" => /api/admin/pending-trips/cancelled
 */
export default function PendingTripsTable({
  onSelectTrip,
  mode = "PENDING",
  showCustomer = false,
  searchText = "",
}) {
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState("");
  const [trips, setTrips] = useState([]);
  const tripSort = useTripSort();
  const [hoveredTripId, setHoveredTripId] = useState("");

  const [openCancel, setOpenCancel] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);

  // ✅ normalize mode để support cả "active/cancelled" và "PENDING/CANCELLED"
  const normalizedMode = String(mode || "").toUpperCase();
  const isCancelledTab =
    normalizedMode === "CANCELLED" ||
    normalizedMode === "CANCELLED_TRIPS" ||
    normalizedMode === "CANCEL" ||
    String(mode) === "cancelled";
  const isActiveTab = !isCancelledTab;

  const showCustomerCol = isCancelledTab || showCustomer;

  async function taiDuLieu() {
    try {
      setDangTai(true);
      setLoi("");

      const token = getAdminToken();
      if (!token) {
        setLoi("Thiếu token admin");
        return;
      }

      const url = isCancelledTab
        ? "/api/admin/pending-trips/cancelled"
        : "/api/admin/pending-trips";

      const res = await fetch(url, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);

      // active: { success, trips: [...] }
      // cancelled: { success, items: [...] } hoặc { success, trips: [...] }
      const list = Array.isArray(data?.trips)
        ? data.trips
        : Array.isArray(data?.items)
          ? data.items
          : [];

      setTrips(list);

      if (DEBUG_PENDING_TIME && list?.length && isActiveTab) {
        const first = list[0];
        const d = parseDate(first?.createdAt);
        console.log("[PendingTripsTable][debug]", {
          createdAt_raw: first?.createdAt,
          createdAt_local: d ? d.toString() : null,
          createdAt_iso: d ? d.toISOString() : null,
          now_local: new Date().toString(),
          now_iso: new Date().toISOString(),
          pendingMinutes_from_api: first?.pendingMinutes,
          alertCount_from_api: first?.alertCount,
          lastAlertAt_from_api: first?.lastAlertAt,
          diffMs: d ? Date.now() - d.getTime() : null,
        });
      }
    } catch (e) {
      setLoi(e?.message || "Tải danh sách chuyến thất bại");
    } finally {
      setDangTai(false);
    }
  }

  async function resendTrip(id) {
    try {
      const confirmed = window.confirm(
        "Gửi lại chuyến này cho toàn bộ tài xế?",
      );

      if (!confirmed) return;

      const token = getAdminToken();

      if (!token) {
        throw new Error("Thiếu token admin.");
      }

      const res = await fetch(`/api/trips/admin/trips/${id}/resend`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.message || `HTTP ${res.status}`);
      }

      window.alert(data?.message || "Đã đẩy lại chuyến.");

      await taiDuLieu();
    } catch (error) {
      window.alert(error?.message || "Không thể đẩy lại chuyến.");
    }
  }

  async function returnTripToReview(id) {
    try {
      const confirmed = window.confirm(
        "Chuyển chuyến này về Chờ duyệt? Chuyến sẽ ngừng hiển thị cho tài xế. Sau đó Admin có thể cập nhật giá và duyệt lại.",
      );
      if (!confirmed) return;

      const token = getAdminToken();
      if (!token) throw new Error("Thiếu token admin.");

      const res = await fetch(`/api/admin/trips/${id}/return-to-review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);

      window.alert(data?.message || "Đã chuyển chuyến về Chờ duyệt.");
      await taiDuLieu();
    } catch (error) {
      window.alert(error?.message || "Không thể chuyển chuyến về Chờ duyệt.");
    }
  }

  useEffect(() => {
    let conSong = true;
    (async () => {
      if (!conSong) return;
      await taiDuLieu();
    })();
    return () => {
      conSong = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCancelledTab]);

  const filteredRows = useMemo(() => {
    const baseRows = Array.isArray(trips) ? trips : [];
    const q = normalizeText(searchText);

    if (!q) return baseRows;

    return baseRows.filter((t) => {
      const tripId = normalizeText(t?.tripId || t?.id);
      const riderName = normalizeText(getPendingTripRiderName(t));
      const riderPhone = normalizeText(t?.riderPhone || pickPhone(t?.rider));

      return (
        tripId.includes(q) || riderName.includes(q) || riderPhone.includes(q)
      );
    });
  }, [trips, searchText]);
  const rows = sortTripRows(filteredRows, sortValues[tripSort.sort.column], tripSort.sort.direction);

  if (dangTai) return <div>Đang tải danh sách chuyến…</div>;
  if (loi) return <div style={{ color: "crimson" }}>Lỗi: {loi}</div>;
  if (!rows.length)
    return (
      <div>
        {searchText.trim()
          ? "Không tìm thấy chuyến phù hợp."
          : isActiveTab
            ? "Hiện không có chuyến nào đang chờ ⏳"
            : "Hiện không có chuyến nào đã huỷ."}
      </div>
    );

  return (
    <>
      <AdminTableScroll label="Chuyến chưa có tài xế">
        <table
          style={{ width: "100%", minWidth: 2100, borderCollapse: "separate", borderSpacing: 0, fontSize: 14 }}
        >
          <thead>
            <tr style={{ textAlign: "left" }}>
              <TripSortHeader component="th" column="id" controls={tripSort} style={th}>Mã chuyến</TripSortHeader>

              {/* ✅ show cho tab đã huỷ hoặc khi page cần */}
              {showCustomerCol && (
                <>
                  <TripSortHeader component="th" column="creator" controls={tripSort} style={th}>Người đặt</TripSortHeader>
                  <TripSortHeader component="th" column="rider" controls={tripSort} style={th}>Hành khách</TripSortHeader>
                </>
              )}

              <TripSortHeader component="th" column="pickup" controls={tripSort} style={{ ...th, minWidth: 240 }}>Điểm đón</TripSortHeader>
              <TripSortHeader component="th" column="dropoff" controls={tripSort} style={{ ...th, minWidth: 240 }}>Điểm đến</TripSortHeader>
              <TripSortHeader component="th" column="fuel" controls={tripSort} style={th}>Loại nhiên liệu</TripSortHeader>
              <TripSortHeader component="th" column="car" controls={tripSort} style={th}>Loại xe</TripSortHeader>
              <TripSortHeader component="th" column="pickupTime" controls={tripSort} style={th}>Giờ đón</TripSortHeader>
              <TripSortHeader component="th" column="returnTime" controls={tripSort} style={th}>Giờ về</TripSortHeader>
              <TripSortHeader component="th" column="price" controls={tripSort} style={{ ...th, textAlign: "right" }}>Giá chuyến / Tài xế thực nhận (đ)</TripSortHeader>

              {isCancelledTab ? (
                <>
                  <TripSortHeader component="th" column="cancelReason" controls={tripSort} style={th}>Lý do huỷ</TripSortHeader>
                  <TripSortHeader component="th" column="cancelledAt" controls={tripSort} style={th}>Thời gian huỷ</TripSortHeader>
                  <th style={{ ...th, ...tripActionCellStyle, zIndex: 3 }}>Hành động</th>
                </>
              ) : (
                <>
                  <TripSortHeader component="th" column="created" controls={tripSort} style={th}>Thời gian tạo</TripSortHeader>
                  <TripSortHeader component="th" column="waiting" controls={tripSort} style={th}>Chờ (phút)</TripSortHeader>
                  <TripSortHeader component="th" column="alerts" controls={tripSort} style={th}>Cảnh báo</TripSortHeader>
                  <TripSortHeader component="th" column="status" controls={tripSort} style={th}>Trạng thái</TripSortHeader>
                  <th style={{ ...th, ...tripActionCellStyle, zIndex: 3 }}>Hành động</th>
                </>
              )}
            </tr>
          </thead>

          <tbody>
            {rows.map((t) => {
              const tripId = t?.tripId || t?.id;

              const creatorName =
                t?.creatorName ||
                t?.rider?.displayName ||
                t?.rider?.phones?.[0]?.e164 ||
                "-";

              const creatorPhone =
                t?.creatorPhone || t?.rider?.phones?.[0]?.e164 || "-";

              // active tab fields
              const phutCho = layPhutCho(t);
              const choLau = phutCho >= 30;
              const alertCount = laySoLanCanhBao(t);
              const lastAlertAt = layLanCuoiCanhBao(t);
              const isHovered = hoveredTripId === tripId;

              return (
                <tr
                  key={tripId}
                  onClick={() => onSelectTrip?.(tripId)}
                  onMouseEnter={() => setHoveredTripId(tripId)}
                  onMouseLeave={() => setHoveredTripId("")}
                  style={{
                    cursor: "pointer",
                    borderTop: "1px solid #d9dee7",
                    background: isHovered ? "rgba(25, 118, 210, 0.08)" : "#fff",
                    transition: "background 0.16s ease",
                  }}
                  title="Bấm để xem chi tiết chuyến"
                >
                  <td style={tdMono}><TripCode tripId={tripId}/><div><TripHistoryButton tripId={tripId}/></div></td>

                  {showCustomerCol && (
                    <>
                      <td style={td}>
                        <div style={{ fontWeight: 700 }}>{creatorName}</div>
                        <div style={{ fontSize: 12, color: "#666" }}>
                          {creatorPhone}
                        </div>
                      </td>

                      <td style={td}>
                        <div style={{ fontWeight: 700 }}>
                          {getPendingTripBookerName(t)}
                        </div>
                        <div style={{ fontSize: 12, color: "#666" }}>
                          {getPendingTripBookerPhone(t)}
                        </div>
                      </td>
                    </>
                  )}

                  <td style={td}>
                    {normalizeDisplayAddress(t.pickupAddress) || "-"}
                  </td>
                  <td style={td}>{renderStopsCell(t)}</td>
                  <td style={{ ...td, fontWeight: 700 }}>
                    {formatFuelPreference(t.fuelPreference)}
                  </td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>{formatCarType(t.carType)}</td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>
                    {t.pickupTime ? formatNgayGio(t.pickupTime) : "—"}
                  </td>
                  <td style={{ ...td, whiteSpace: "nowrap" }}>
                    {t.returnTime ? formatNgayGio(t.returnTime) : "—"}
                  </td>
                  <td style={{ ...tdMono, textAlign: "right", whiteSpace: "nowrap" }}>
                    <TripMoney trip={t} />
                  </td>

                  {isCancelledTab ? (
                    <>
                      <td style={td}>{t.cancelReason || "-"}</td>
                      <td style={td}>{formatNgayGio(t.cancelledAt)}</td>

                      <td style={{ ...td, ...tripActionCellStyle }}>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectTrip?.(tripId);
                          }}
                        >
                          Chi tiết
                        </Button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td style={td}>{formatNgayGio(t.createdAt)}</td>

                      <td style={{ ...tdMono, color: choLau ? "crimson" : "" }}>
                        {Number.isFinite(phutCho) ? phutCho : "-"}
                      </td>

                      <td style={td}>
                        {alertCount > 0 ? (
                          <div style={{ display: "grid", gap: 4 }}>
                            <AlertCountBadge count={alertCount} />
                            <div style={{ fontSize: 12, color: "#666" }}>
                              Lần cuối: {formatNgayGio(lastAlertAt)}
                            </div>
                          </div>
                        ) : (
                          <div style={{ display: "grid", gap: 4 }}>
                            <AlertCountBadge count={0} />
                            <div style={{ fontSize: 12, color: "#999" }}>
                              Chưa có cảnh báo
                            </div>
                          </div>
                        )}
                      </td>

                      <td style={td}>{t.status || "-"}</td>

                      <td style={{ ...td, ...tripActionCellStyle }}>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <Button
                            size="small"
                            variant="contained"
                            sx={{ flexShrink: 0, whiteSpace: "nowrap" }}
                            onClick={(e) => {
                              e.stopPropagation();
                              resendTrip(tripId);
                            }}
                          >
                            Gửi lại
                          </Button>

                          <Button
                            size="small"
                            variant="outlined"
                            color="warning"
                            sx={{ flexShrink: 0, whiteSpace: "nowrap" }}
                            onClick={(e) => {
                              e.stopPropagation();
                              returnTripToReview(tripId);
                            }}
                          >
                            Về Chờ duyệt
                          </Button>

                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            sx={{ flexShrink: 0, whiteSpace: "nowrap" }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTrip(t);
                              setOpenCancel(true);
                            }}
                          >
                            Huỷ
                          </Button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </AdminTableScroll>

      {/* ✅ chỉ active tab mới có cancel dialog */}
      <CancelTripDialog
        open={openCancel}
        trip={selectedTrip}
        onClose={() => {
          setOpenCancel(false);
          setSelectedTrip(null);
        }}
        onCancelled={async () => {
          setOpenCancel(false);
          setSelectedTrip(null);
          await taiDuLieu();
        }}
      />
    </>
  );
}

function AlertCountBadge({ count }) {
  const hasAlert = count > 0;

  return (
    <span
      style={{
        display: "inline-block",
        width: "fit-content",
        padding: "2px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 700,
        border: `1px solid ${hasAlert ? "#00a86b" : "#bbb"}`,
        background: hasAlert ? "rgba(0, 200, 120, 0.12)" : "#f5f5f5",
        color: hasAlert ? "#008f5d" : "#777",
      }}
    >
      {hasAlert ? `${count} lần` : "0 lần"}
    </span>
  );
}

const th = {
  padding: "10px 8px",
  borderBottom: "1px solid #333",
  whiteSpace: "nowrap",
};

const td = {
  padding: "10px 8px",
  verticalAlign: "top",
  maxWidth: 420,
};

const tdMono = {
  ...td,
  fontFamily:
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  whiteSpace: "nowrap",
};
