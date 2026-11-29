import TripSortHeader, { useTripSort } from "../../components/common/TripSortHeader.jsx";
import { sortTripRows, tripSortDate, tripSortNumber } from "../../../../api/src/shared/tripTableSort.js";
import { canAdminCompleteTrip, isAwaitingPartnerCompletion, PARTNER_COMPLETION_LABEL } from "../../../../api/src/shared/partnerTripCompletion.js";
import { driverVehicleSummary } from "../../../../api/src/shared/driverVehicleSummary.js";
import TripCode from "../../components/common/TripCode.jsx";
import TripHistoryButton from "../../components/admin/TripHistoryButton";
import { tripDestinationPoints } from '../../../../api/src/shared/tripRoute.js';
import ClearableSearchField from "../../components/common/ClearableSearchField.jsx";
import { getAdminUser } from "../../utils/adminAuth";
import TripMoney from "../../components/admin/TripMoney";
// Path: goviet247/apps/web/src/pages/admin/AdminTripsAssigned.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { formatCarType } from "../../utils/formatCarType";
import AdminTableScroll, { tripActionCellStyle } from "../../components/admin/AdminTableScroll";
import {
  Box,
  Paper,
  Tabs,
  Tab,
  Typography,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  Chip,
  Button,
  Stack,
  Divider,
  CircularProgress,
  Alert,
  Snackbar,
  } from "@mui/material";

import {
  fetchAssignedTrips,
  changeAssignedTripStatus,
  normalizeDisplayAddress,
} from "../../api/adminTrips";
import ChangeTripStatusDialog from "../../components/admin/ChangeTripStatusDialog";
import CancelTripDialog from "../../components/admin/CancelTripDialog";
import TripDetailModal from "../../components/admin/TripDetailModal";

const TABS = [
  { label: "Chưa liên hệ khách", value: "ACCEPTED" },
  { label: "Chưa đón khách", value: "CONTACTED" },
  { label: "Đang trên hành trình", value: "IN_PROGRESS" },
  { label: "Đã hoàn thành", value: "COMPLETED" },
  { label: "Đã huỷ", value: "CANCELLED" },
];

function statusChip(status) {
  if (status === "ACCEPTED") {
    return <Chip label="ACCEPTED" size="small" />;
  }

  if (status === "CONTACTED") {
    return <Chip label="CONTACTED" size="small" color="info" />;
  }

  if (status === "IN_PROGRESS") {
    return <Chip label="IN_PROGRESS" size="small" />;
  }

  if (status === "CANCELLED") {
    return <Chip label="CANCELLED" size="small" color="error" />;
  }

  return <Chip label="COMPLETED" size="small" />;
}

function formatFuelPreference(value) {
  const map = {
    ANY: "Không yêu cầu",
    ELECTRIC: "Xe điện",
    GASOLINE: "Xe xăng",
  };

  return map[value] || value || "Không yêu cầu";
}

function pickPhone(user) {
  const p = user?.phones?.[0]?.e164;
  return p || "";
}


function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .trim();
}

function formatNgayGio(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatGia(value) {
  if (value == null || !Number.isFinite(Number(value))) return "—";
  return Number(value).toLocaleString("vi-VN");
}

function getAssignedTripRiderName(trip) {
  return (
    trip?.riderName ||
    trip?.rider?.riderProfile?.fullName ||
    trip?.rider?.displayName ||
    pickPhone(trip?.rider) ||
    "Khách"
  );
}

function getAssignedTripDriverName(trip) {
  return (
    trip?.driverName ||
    trip?.driver?.driverProfile?.fullName ||
    trip?.driver?.displayName ||
    trip?.driverPhone ||
    pickPhone(trip?.driver) ||
    "Tài xế"
  );
}

const sortValues = {
  id: t => t.tripId || t.id,
  car: t => formatCarType(t.carType),
  fuel: t => formatFuelPreference(t.fuelPreference),
  pickupTime: t => tripSortDate(t.pickupTime),
  returnTime: t => tripSortDate(t.returnTime),
  price: t => tripSortNumber(t.totalPrice),
  rider: getAssignedTripRiderName,
  driver: getAssignedTripDriverName,
  route: t => [normalizeDisplayAddress(t.pickupAddress), ...tripDestinationPoints(t).map(point => normalizeDisplayAddress(point.address))].filter(Boolean).join(" → "),
  updated: t => tripSortDate(t.updatedAt),
  cancelReason: t => t.cancelReason,
  status: t => isAwaitingPartnerCompletion(t) ? PARTNER_COMPLETION_LABEL : t.status,
};

export default function AdminTripsAssigned() {
  const [tab, setTab] = useState("ACCEPTED");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [trips, setTrips] = useState([]);
  const [searchText, setSearchText] = useState("");
  const tripSort = useTripSort();

  // Dialog change-status
  const [dlgOpen, setDlgOpen] = useState(false);
  const [dlgTrip, setDlgTrip] = useState(null);
  const [dlgFrom, setDlgFrom] = useState("");
  const [dlgTo, setDlgTo] = useState("");
  const [dlgLoading, setDlgLoading] = useState(false);
  const [dlgError, setDlgError] = useState("");

  // Dialog cancel
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelTrip, setCancelTrip] = useState(null);

  // Modal chi tiết
  const [selectedTripId, setSelectedTripId] = useState("");

  // Toast
  const [toastOpen, setToastOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  const reloadRef = useRef(null);

  const emptyText =
    tab === "ACCEPTED"
      ? "Không có chuyến nào ở trạng thái CHƯA LIÊN HỆ KHÁCH."
      : tab === "CONTACTED"
        ? "Không có chuyến nào ở trạng thái CHƯA ĐÓN KHÁCH."
        : tab === "IN_PROGRESS"
          ? "Không có chuyến nào ở trạng thái ĐANG TRÊN HÀNH TRÌNH."
          : tab === "COMPLETED"
            ? "Không có chuyến nào ở trạng thái ĐÃ HOÀN THÀNH."
            : "Không có chuyến nào ở trạng thái ĐÃ HUỶ.";

  async function reload() {
    setError("");
    setLoading(true);
    try {
      const items = await fetchAssignedTrips(tab);
      setTrips(items);
    } catch (e) {
      setTrips([]);
      setError(e?.message || "Lỗi khi tải dữ liệu");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reloadRef.current = reload;
  }, [tab]);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    const handleRealtime = () => {
      reloadRef.current?.();
    };

    window.addEventListener("admin:trip_accepted", handleRealtime);
    window.addEventListener("admin:trip_status_changed", handleRealtime);
    window.addEventListener("admin:trip_cancelled", handleRealtime);
    window.addEventListener("admin:trip_schedule_updated", handleRealtime);

    return () => {
      window.removeEventListener("admin:trip_accepted", handleRealtime);
      window.removeEventListener("admin:trip_status_changed", handleRealtime);
      window.removeEventListener("admin:trip_cancelled", handleRealtime);
      window.removeEventListener("admin:trip_schedule_updated", handleRealtime);
    };
  }, []);

  const openConfirm = (trip, toStatus) => {
    setDlgTrip(trip);
    setDlgFrom(trip?.status || "");
    setDlgTo(toStatus);
    setDlgError("");
    setDlgOpen(true);
  };

  const closeConfirm = () => {
    if (dlgLoading) return;
    setDlgOpen(false);
    setDlgTrip(null);
    setDlgFrom("");
    setDlgTo("");
    setDlgError("");
  };

  const handleConfirm = async (note) => {
    try {
      setDlgError("");
      setDlgLoading(true);

      await changeAssignedTripStatus(dlgTrip.id, dlgTo, note);

      setDlgOpen(false);
      setToastMsg("Đã chuyển trạng thái thành công");
      setToastOpen(true);

      await reload();
    } catch (e) {
      setDlgError(e?.message || "Lỗi server");
    } finally {
      setDlgLoading(false);
    }
  };

  const openCancel = (trip) => {
    setCancelTrip(trip);
    setCancelOpen(true);
  };

  const closeCancel = () => {
    setCancelOpen(false);
    setCancelTrip(null);
  };

  const onCancelled = async (data) => {
    setToastMsg(data?.message || "Đã xử lý chuyến");
    setToastOpen(true);
    await reload();
  };

  const filteredRows = useMemo(() => {
    const baseRows = Array.isArray(trips) ? trips : [];
    const q = normalizeText(searchText);

    if (!q) return baseRows;

    return baseRows.filter((t) => {
      const riderName = normalizeText(getAssignedTripRiderName(t));
      const riderPhone = normalizeText(pickPhone(t?.rider) || t?.riderPhone);
      const driverName = normalizeText(getAssignedTripDriverName(t));
      const driverPhone = normalizeText(pickPhone(t?.driver));
      const tripId = normalizeText(t?.id);

      return (
        tripId.includes(q) ||
        riderName.includes(q) ||
        riderPhone.includes(q) ||
        driverName.includes(q) ||
        driverPhone.includes(q)
      );
    });
  }, [trips, searchText]);
  const rows = sortTripRows(filteredRows, sortValues[tripSort.sort.column], tripSort.sort.direction);

  return (
    <Box sx={{ p: 2 }}>
      <Stack spacing={1} sx={{ mb: 2 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Chuyến Tài Xế Đã Nhận
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Quản lý các chuyến theo trạng thái: ACCEPTED → CONTACTED → IN_PROGRESS
          → COMPLETED (và CANCELLED)
        </Typography>
      </Stack>

      <Paper sx={{ borderRadius: 2, overflow: "hidden" }}>
        <Box sx={{ px: 2, pt: 1 }}>
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            variant="scrollable"
            scrollButtons="auto"
          >
            {TABS.map((t) => (
              <Tab key={t.value} value={t.value} label={t.label} />
            ))}
          </Tabs>
        </Box>

        <Divider />

        <Box sx={{ p: 2 }}>
          <ClearableSearchField onClear={() => setSearchText("")}
            fullWidth
            size="small"
            label="Tìm kiếm"
            placeholder="Nhập mã chuyến, khách, tài xế, số điện thoại..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            sx={{ mb: 2, maxWidth: 560 }}
          />

          {error ? (
            <Alert severity="error" sx={{ borderRadius: 2, mb: 2 }}>
              {error}
            </Alert>
          ) : null}

          {loading ? (
            <Paper
              variant="outlined"
              sx={{
                p: 3,
                borderRadius: 2,
                display: "flex",
                alignItems: "center",
                gap: 2,
              }}
            >
              <CircularProgress size={22} />
              <Typography>Đang tải dữ liệu...</Typography>
            </Paper>
          ) : rows.length === 0 ? (
            <Paper
              variant="outlined"
              sx={{
                p: 3,
                borderRadius: 2,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 2,
              }}
            >
              <Box>
                <Typography sx={{ fontWeight: 700 }}>
                  Danh sách trống 😴
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {searchText.trim()
                    ? "Không tìm thấy chuyến phù hợp."
                    : emptyText}
                </Typography>
              </Box>
            </Paper>
          ) : (
            <AdminTableScroll label="Chuyến tài xế đã nhận">
            <Table size="small" sx={{ minWidth: 2000 }}>
              <TableHead>
                <TableRow>
                  <TripSortHeader column="id" controls={tripSort} sx={{ fontWeight: 700 }}>Mã chuyến</TripSortHeader>
                  <TripSortHeader column="rider" controls={tripSort} sx={{ fontWeight: 700 }}>Khách hàng</TripSortHeader>
                  <TripSortHeader column="driver" controls={tripSort} sx={{ fontWeight: 700 }}>Tài xế</TripSortHeader>
                  <TripSortHeader column="route" controls={tripSort} sx={{ fontWeight: 700, minWidth: 260 }}>Điểm đón → Điểm đến</TripSortHeader>
                  <TripSortHeader column="car" controls={tripSort} sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>Loại xe</TripSortHeader>
                  <TripSortHeader column="fuel" controls={tripSort} sx={{ fontWeight: 700 }}>Nhiên liệu</TripSortHeader>
                  <TripSortHeader column="pickupTime" controls={tripSort} sx={{ fontWeight: 700, minWidth: 150 }}>Giờ đón</TripSortHeader>
                  <TripSortHeader column="returnTime" controls={tripSort} sx={{ fontWeight: 700, minWidth: 150 }}>Giờ về</TripSortHeader>
                  <TripSortHeader column="price" controls={tripSort} align="right" sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>Giá chuyến / Tài xế thực nhận (đ)</TripSortHeader>
                  <TripSortHeader column="updated" controls={tripSort} sx={{ fontWeight: 700 }}>Cập nhật</TripSortHeader>
                  <TripSortHeader column="status" controls={tripSort} sx={{ fontWeight: 700 }}>Trạng thái</TripSortHeader>
                  {tab === "CANCELLED" ? (
                    <TripSortHeader column="cancelReason" controls={tripSort} sx={{ ...tripActionCellStyle, fontWeight: 700, zIndex: 3 }}>Lý do huỷ</TripSortHeader>
                  ) : (
                    <TableCell sx={{ ...tripActionCellStyle, fontWeight: 700, zIndex: 3 }}>Hành động</TableCell>
                  )}
                </TableRow>
              </TableHead>

              <TableBody>
                {rows.map((t) => {
                  const riderName = getAssignedTripRiderName(t);
                  const riderPhone = pickPhone(t?.rider) || t?.riderPhone || "";
                  const driverName = getAssignedTripDriverName(t);
                  const driverPhone =
                    t?.driverPhone || pickPhone(t?.driver) || "";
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
                          fontWeight: 700,
                        }}
                      >
                        <TripCode tripId={t.id}/><div><TripHistoryButton tripId={t.id}/></div></TableCell>

                      <TableCell>
                        <Typography sx={{ fontWeight: 600 }}>
                          {riderName}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {riderPhone || "-"}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Typography sx={{ fontWeight: 600 }}>
                          {driverName}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">{driverVehicleSummary(t)}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {driverPhone || "-"}
                        </Typography>
                      </TableCell>

                      <TableCell>
                        <Typography sx={{ fontWeight: 600 }}>
                          {normalizeDisplayAddress(t.pickupAddress) || "-"}
                        </Typography>

                        {stops.length ? (
                          <Box sx={{ mt: 0.5 }}>
                            {stops.map((point, idx) => (
                              <Typography
                                key={`${t.id}-stop-${idx}`}
                                variant="body2"
                                color="text.secondary"
                                sx={{ lineHeight: 1.5 }}
                              >
                                {point.label}: {normalizeDisplayAddress(point.address)}
                              </Typography>
                            ))}
                          </Box>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            -
                          </Typography>
                        )}
                      </TableCell>

                      <TableCell sx={{ whiteSpace: "nowrap" }}>{formatCarType(t.carType)}</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>
                        {formatFuelPreference(t.fuelPreference)}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>{formatNgayGio(t.pickupTime)}</TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>{formatNgayGio(t.returnTime)}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}><TripMoney trip={t} /></TableCell>

                      <TableCell>
                        <Typography variant="body2">
                          {t.updatedAt
                            ? new Date(t.updatedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })
                            : ""}
                        </Typography>
                      </TableCell>

                      <TableCell>{isAwaitingPartnerCompletion(t) ? <Chip label={PARTNER_COMPLETION_LABEL} size="small" color="warning" /> : statusChip(t.status)}</TableCell>

                      <TableCell sx={tripActionCellStyle}>
                        {tab === "CANCELLED" || t.status === "CANCELLED" ? (
                          <Box>
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 600 }}
                            >
                              Lý do:
                            </Typography>
                            <Typography variant="body2" color="text.secondary">
                              {t.cancelReason || "(Không có)"}
                            </Typography>
                          </Box>
                        ) : (
                          <Stack
                            direction="column"
                            spacing={1}
                            alignItems="stretch"
                            sx={{ "& .MuiButton-root": { whiteSpace: "normal", overflowWrap: "break-word", flexShrink: 0 } }}
                          >
                            {t.status === "ACCEPTED" && (
                              <Button
                                variant="contained"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openConfirm(t, "CONTACTED");
                                }}
                              >
                                Chuyển qua “Chưa đón khách”
                              </Button>
                            )}

                            {t.status === "CONTACTED" && (
                              <Button
                                variant="contained"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openConfirm(t, "IN_PROGRESS");
                                }}
                              >
                                Chuyển sang “Đang trên hành trình”
                              </Button>
                            )}

                            {canAdminCompleteTrip(t, getAdminUser()?.role === "ADMIN") && (
                              <Button
                                variant="contained"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openConfirm(t, "COMPLETED");
                                }}
                              >
                                Chuyển sang “Đã hoàn thành”
                              </Button>
                            )}

                            {getAdminUser()?.role === "ADMIN" &&
                              ["CONTACTED", "IN_PROGRESS"].includes(t.status) &&
                              (t.status === "IN_PROGRESS"
                                ? ["CONTACTED", "ACCEPTED"]
                                : ["ACCEPTED"]).map((target) => (
                                <Button
                                  key={target}
                                  variant="outlined"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    openConfirm(t, target);
                                  }}
                                >
                                  {target === "CONTACTED"
                                    ? "Trở về “Chưa đón khách”"
                                    : "Trở về “Chưa liên hệ khách”"}
                                </Button>
                              ))}

                            {t.status === "COMPLETED" && (
                              <Typography
                                variant="body2"
                                color="text.secondary"
                              >
                                Không có hành động
                              </Typography>
                            )}

                            <Button
                              variant="outlined"
                              color="error"
                              onClick={(e) => {
                                e.stopPropagation();
                                openCancel(t);
                              }}
                            >
                              HUỶ
                            </Button>
                          </Stack>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            </AdminTableScroll>
          )}
        </Box>
      </Paper>

      <TripDetailModal
        open={!!selectedTripId}
        tripId={selectedTripId}
        onClose={() => setSelectedTripId("")}
        onAdjusted={reload}
      />

      <ChangeTripStatusDialog
        open={dlgOpen}
        onClose={closeConfirm}
        trip={dlgTrip}
        fromStatus={dlgFrom}
        toStatus={dlgTo}
        loading={dlgLoading}
        error={dlgError}
        onConfirm={handleConfirm}
      />

      <CancelTripDialog
        open={cancelOpen}
        trip={cancelTrip}
        onClose={closeCancel}
        onCancelled={onCancelled}
      />

      <Snackbar
        open={toastOpen}
        autoHideDuration={2500}
        onClose={() => setToastOpen(false)}
        message={toastMsg}
      />
    </Box>
  );
}
