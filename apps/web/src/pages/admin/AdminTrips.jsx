import TripSortHeader, { useTripSort } from "../../components/common/TripSortHeader.jsx";
import { sortTripRows, tripSortDate, tripSortNumber } from "../../../../api/src/shared/tripTableSort.js";
import TripCode from "../../components/common/TripCode.jsx";
import TripHistoryButton from "../../components/admin/TripHistoryButton";
import { tripDestinationPoints } from '../../../../api/src/shared/tripRoute.js';
import ClearableSearchField from "../../components/common/ClearableSearchField.jsx";
import TripMoney from "../../components/admin/TripMoney";
import TripAudienceDialog from '../../components/admin/TripAudienceDialog';
// Path: goviet247/apps/web/src/pages/admin/AdminTrips.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Typography,
  CircularProgress,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Button,
  Stack,
  Snackbar,
  Alert,
  Tabs,
  Tab,
  } from "@mui/material";

import TripDetailModal from "../../components/admin/TripDetailModal";
import CancelTripDialog from "../../components/admin/CancelTripDialog";

import {
  fetchUnverifiedTrips,
  normalizeDisplayAddress,
} from "../../api/adminTrips";
import { getAdminToken } from "../../utils/adminAuth";
import { formatCarType } from "../../utils/formatCarType";
import AdminTableScroll, { tripActionCellStyle } from "../../components/admin/AdminTableScroll";

function formatNgayGio(input) {
  if (!input) return "-";
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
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

// GET /api/admin/trips/unverified-cancelled
async function fetchUnverifiedCancelledTrips() {
  const token = getAdminToken();
  if (!token) throw new Error("Thiếu token admin");

  const res = await fetch("/api/admin/trips/unverified-cancelled", {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message || `HTTP ${res.status}`);

  return Array.isArray(data?.items) ? data.items : [];
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .trim();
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
  creator: t => t.creatorName,
  rider: t => t.riderName,
  kind: t => t.verifiedNote === "Driver huỷ chuyến" || t.cancelReason === "Driver huỷ chuyến" ? "Tài xế huỷ" : "Mới",
};

export default function AdminTrips() {
  const [audienceTripId, setAudienceTripId] = useState("");
  const [tab, setTab] = useState(0);

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);

  const [selectedTripId, setSelectedTripId] = useState("");
  const [cancelTripId, setCancelTripId] = useState("");
  const [searchText, setSearchText] = useState("");
  const tripSort = useTripSort();

  const [toast, setToast] = useState({
    open: false,
    severity: "success",
    message: "",
  });

  const loadRef = useRef(null);

  async function load() {
    setLoading(true);

    try {
      if (tab === 0) {
        const data = await fetchUnverifiedTrips();
        setItems(Array.isArray(data) ? data : []);
      } else {
        const data = await fetchUnverifiedCancelledTrips();
        setItems(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      setToast({
        open: true,
        severity: "error",
        message: e.message || "Không tải được danh sách chuyến.",
      });
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRef.current = load;
  }, [tab]);

  useEffect(() => {
    load();
  }, [tab]);

  // realtime: new trip + driver cancel + status change
  useEffect(() => {
    const reloadIfPendingTab = () => {
      // chỉ reload khi đang ở tab "Chờ duyệt"
      if (tab === 0) {
        console.log("[AdminTrips] Realtime reload triggered");
        loadRef.current?.();
      }
    };

    window.addEventListener("admin:new_trip", reloadIfPendingTab);
    window.addEventListener("admin:trip_status_changed", reloadIfPendingTab);
    window.addEventListener("admin:dashboard_changed", reloadIfPendingTab);

    return () => {
      window.removeEventListener("admin:new_trip", reloadIfPendingTab);
      window.removeEventListener(
        "admin:trip_status_changed",
        reloadIfPendingTab,
      );
      window.removeEventListener("admin:dashboard_changed", reloadIfPendingTab);
    };
  }, [tab]);

  const filteredRows = useMemo(() => {
    const q = normalizeText(searchText);
    const baseRows = Array.isArray(items) ? items : [];

    if (!q) return baseRows;

    return baseRows.filter((t) => {
      const riderName = normalizeText(t?.riderName);
      const riderPhone = normalizeText(t?.riderPhone);
      const tripId = normalizeText(t?.id);

      return (
        tripId.includes(q) || riderName.includes(q) || riderPhone.includes(q)
      );
    });
  }, [items, searchText]);
  const rows = sortTripRows(filteredRows, sortValues[tripSort.sort.column], tripSort.sort.direction);

  return (
    <Box>
      {audienceTripId && <TripAudienceDialog tripId={audienceTripId} onClose={() => setAudienceTripId("")} onDone={() => { setAudienceTripId(""); load(); }} />}
      <Typography variant="h5" sx={{ fontWeight: 800, mb: 1 }}>
        Chuyến (Chờ Duyệt)
      </Typography>

      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
        {tab === 0
          ? "Các chuyến PENDING chưa duyệt. Duyệt xong thì chuyến sẽ sang “Chuyến Chưa Có Tài Xế”."
          : "Danh sách chuyến chờ duyệt đã huỷ."}
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Chờ duyệt" />
        <Tab label="Đã huỷ" />
      </Tabs>

      <ClearableSearchField onClear={() => setSearchText("")}
        fullWidth
        size="small"
        label="Tìm kiếm"
        placeholder="Nhập mã chuyến, tên khách, số điện thoại..."
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        sx={{ mb: 2, maxWidth: 520 }}
      />

      {loading ? (
        <Stack direction="row" alignItems="center" gap={2} sx={{ py: 3 }}>
          <CircularProgress size={22} />
          <Typography>Đang tải...</Typography>
        </Stack>
      ) : (
        <AdminTableScroll label="Chuyến chờ duyệt">
        <Table size="small" sx={{ minWidth: 2100 }}>
          <TableHead>
            <TableRow>
              <TripSortHeader column="id" controls={tripSort} sx={{ fontWeight: 700 }}>Mã chuyến</TripSortHeader>
              <TripSortHeader column="creator" controls={tripSort} sx={{ fontWeight: 700 }}>Người đặt</TripSortHeader>
              <TripSortHeader column="rider" controls={tripSort} sx={{ fontWeight: 700 }}>Khách hàng</TripSortHeader>
              <TripSortHeader column="pickup" controls={tripSort} sx={{ fontWeight: 700, minWidth: 240 }}>Điểm đón</TripSortHeader>
              <TripSortHeader column="dropoff" controls={tripSort} sx={{ fontWeight: 700, minWidth: 240 }}>Điểm đến</TripSortHeader>
              <TripSortHeader column="car" controls={tripSort} sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>Loại xe</TripSortHeader>
              <TripSortHeader column="pickupTime" controls={tripSort} sx={{ fontWeight: 700 }}>Giờ đón</TripSortHeader>
              <TripSortHeader column="returnTime" controls={tripSort} sx={{ fontWeight: 700 }}>Giờ về</TripSortHeader>
              <TripSortHeader column="price" controls={tripSort} align="right" sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>Giá chuyến / Tài xế thực nhận (đ)</TripSortHeader>
              <TripSortHeader column="fuel" controls={tripSort} sx={{ fontWeight: 700 }}>Nhiên liệu</TripSortHeader>
              <TripSortHeader column="kind" controls={tripSort} sx={{ fontWeight: 700 }}>Loại</TripSortHeader>

              {tab === 1 && (
                <>
                  <TripSortHeader column="cancelReason" controls={tripSort} sx={{ fontWeight: 700 }}>Lý do huỷ</TripSortHeader>
                  <TripSortHeader column="cancelledAt" controls={tripSort} sx={{ fontWeight: 700 }}>Thời gian huỷ</TripSortHeader>
                </>
              )}

              <TableCell align="right" sx={{ ...tripActionCellStyle, fontWeight: 700, zIndex: 3 }}>
                Hành động
              </TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={tab === 0 ? 12 : 14}
                  sx={{ py: 4, color: "text.secondary" }}
                >
                  {searchText.trim()
                    ? "Không tìm thấy chuyến phù hợp."
                    : tab === 0
                      ? "Hiện chưa có chuyến nào chờ duyệt."
                      : "Hiện chưa có chuyến nào đã huỷ."}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((t) => {
                const isDriverCancelled =
                  t?.verifiedNote === "Driver huỷ chuyến" ||
                  t?.cancelReason === "Driver huỷ chuyến";
                const stops = tripDestinationPoints(t);

                return (
                  <TableRow
                    key={t.id}
                    hover
                    onClick={() => setSelectedTripId(t.id)}
                    sx={{ cursor: "pointer" }}
                  >
                    <TableCell
                      sx={{
                        fontFamily:
                          "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <TripCode tripId={t.id}/><div><TripHistoryButton tripId={t.id}/></div></TableCell>

                    <TableCell>
                      <div style={{ fontWeight: 700 }}>
                        {t.creatorName || "-"}
                      </div>

                      <div
                        style={{
                          fontSize: 12,
                          color: "#666",
                        }}
                      >
                        {t.creatorPhone || "-"}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div style={{ fontWeight: 600 }}>
                        {t.riderName || "-"}
                      </div>
                      <div style={{ fontSize: 12, color: "#666" }}>
                        {t.riderPhone || "-"}
                      </div>
                    </TableCell>

                    <TableCell>
                      {normalizeDisplayAddress(t.pickupAddress) || "-"}
                      {t.autoApprovalReviewReason && <div style={{marginTop:6,color:"#b45309",fontSize:12}}>Cần duyệt tay: {t.autoApprovalReviewReason}</div>}
                    </TableCell>

                    <TableCell>
                      {stops.length ? (
                        <div style={{ display: "grid", gap: 4 }}>
                          {stops.map((point, idx) => (
                            <div key={`${t.id}-stop-${idx}`}>
                              {point.label}: {normalizeDisplayAddress(point.address)}
                            </div>
                          ))}
                        </div>
                      ) : "-"}
                    </TableCell>

                    <TableCell sx={{ whiteSpace: "nowrap" }}>{formatCarType(t.carType)}</TableCell>
                    <TableCell>
                      {t.pickupTime ? formatNgayGio(t.pickupTime) : "—"}
                    </TableCell>

                    <TableCell>
                      {t.returnTime ? formatNgayGio(t.returnTime) : "—"}
                    </TableCell>

                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}><TripMoney trip={t} /></TableCell>

                    <TableCell sx={{ fontWeight: 700 }}>
                      {formatFuelPreference(t.fuelPreference)}
                    </TableCell>

                    <TableCell>
                      {isDriverCancelled ? (
                        <span
                          style={{
                            background: "#fff3cd",
                            color: "#856404",
                            padding: "2px 8px",
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          Tài xế huỷ
                        </span>
                      ) : (
                        <span
                          style={{
                            background: "#e6f4ea",
                            color: "#1e7e34",
                            padding: "2px 8px",
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          Mới
                        </span>
                      )}
                    </TableCell>

                    {tab === 1 && (
                      <>
                        <TableCell>{t.cancelReason || "-"}</TableCell>
                        <TableCell>{formatNgayGio(t.cancelledAt)}</TableCell>
                      </>
                    )}

                    <TableCell align="right" sx={tripActionCellStyle}>
                      {tab === 0 ? (
                        <Stack
                          direction="column"
                          alignItems="flex-end"
                          gap={1}
                          sx={{ "& .MuiButton-root": { flexShrink: 0, whiteSpace: "normal" } }}
                        >
                          <Button
                            size="small"
                            variant="outlined"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTripId(t.id);
                            }}
                          >
                            Chi tiết
                          </Button>

                          <Button size="small" variant="contained" onClick={e => { e.stopPropagation(); setAudienceTripId(t.id); }}>Duyệt cho tài xế chỉ định</Button>

                          <Button
                            size="small"
                            color="error"
                            variant="outlined"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCancelTripId(t.id);
                            }}
                          >
                            Huỷ
                          </Button>
                        </Stack>
                      ) : (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTripId(t.id);
                          }}
                        >
                          Chi tiết
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        </AdminTableScroll>
      )}

      <TripDetailModal
        open={!!selectedTripId}
        tripId={selectedTripId}
        onClose={() => setSelectedTripId("")}
      />

      <CancelTripDialog
        open={!!cancelTripId}
        tripId={cancelTripId}
        onClose={() => setCancelTripId("")}
        onSuccess={() => {
          setCancelTripId("");
          load();
        }}
      />

      <Snackbar
        open={toast.open}
        autoHideDuration={2200}
        onClose={() => setToast({ ...toast, open: false })}
      >
        <Alert
          severity={toast.severity}
          onClose={() => setToast({ ...toast, open: false })}
          sx={{ width: "100%" }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
