import CancelReasons from "../../components/admin/CancelReasons";
import PhoneActions from "../../components/admin/PhoneActions";
import {groupDriverProvinceSummary} from "../../../../api/src/shared/driverRegionSummary.js";
import ClearableSearchField from "../../components/common/ClearableSearchField.jsx";
import provinces from "../../../../api/src/data/vietnam-provinces.json";
import AccountExitStatus from "../../components/admin/AccountExitStatus";
import AdminTableScroll from "../../components/admin/AdminTableScroll";
// Path: goviet247/apps/web/src/pages/admin/AdminDrivers.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Typography,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  Chip,
  Drawer,
  Divider,
  Button,
  Stack,
  Snackbar,
  Alert,
  Tabs,
  Tab,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from "@mui/material";

import {
  downloadDriverContractEvidence,
  fetchDrivers,
  fetchDriverDetail,
  fetchDriverLogs,
  patchDriverKyc,
  patchDriverAccount,
  patchDriverTripAcceptance,
  issueDriverRecoveryCode,
  revokeDriverSessions,
} from "../../api/adminDrivers";
import { initializeAdminSocketBridge } from "../../services/adminSocket";

import { getAdminUser } from "../../utils/adminAuth";
import DriverActionDialog from "../../components/admin/DriverActionDialog";
import DriverProfileEditDialog from "../../components/admin/DriverProfileEditDialog";
import { DriverBankEditDialog, DriverDocumentEditDialog } from "../../components/admin/DriverAssetEditDialogs";
import {
  docTypeLabel,
  docStatusLabel,
  docStatusColor,
} from "../../utils/driverDocs";

function statusColor(status) {
  switch (status) {
    case "PENDING":
      return "warning";
    case "VERIFIED":
      return "success";
    case "REJECTED":
      return "error";
    case "SUSPENDED":
      return "default";
    default:
      return "default";
  }
}

function formatNgayGio(input) {
  if (!input) return "-";
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return String(input);
  return d.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
}

function getDriverDisplayName(driver) {
  return (
    driver?.fullName ||
    driver?.user?.displayName ||
    driver?.user?.phones?.[0]?.e164 ||
    "-"
  );
}

function vehicleTypeLabel(value) {
  const normalized = String(value || "")
    .trim()
    .toUpperCase();

  if (normalized === "CAR_5") return "Xe 5 chỗ";
  if (normalized === "CAR_7") return "Xe 7 chỗ";
  if (normalized === "CAR_16") return "Xe 16 chỗ";

  return value || "-";
}

const DRIVER_SORT_COLUMNS = {
  name: "Họ tên",
  phone: "SĐT",
  balance: "Số dư ví (đ)",
  vehicleType: "Loại xe",
  vehicleBrand: "Hãng xe",
  vehicleModel: "Model xe",
  vehicleColor: "Màu xe",
  vehicleFuelType: "Nhiên liệu",
  vehicleYear: "Đời xe",
  plateNumber: "Biển số",
  createdAt: "Ngày tạo",
  exitRequestedAt: "Yêu cầu xóa / Đăng nhập lại",
  exitReturnedAt: "Ngày đăng nhập lại",
  completedTripCount: "Hoàn thành",
  driverCancelledTripCount: "Tài xế huỷ",
  customerCancelledTripCount: "Khách huỷ",
  status: "Trạng thái",
};

export default function AdminDrivers() {
  const requestRef = useRef(0);
  const [operatingProvinceCode, setOperatingProvinceCode] = useState("all");
  const [provinceConfirmed, setProvinceConfirmed] = useState("all");
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true); // list loading
  const [meta, setMeta] = useState(null);

  // Filters (A)
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL"); // ALL | PENDING | VERIFIED | REJECTED | SUSPENDED
  const [exitStatus, setExitStatus] = useState("all");
  const [phoneVerified, setPhoneVerified] = useState("all"); // all | true | false
  const [tripAcceptBlocked, setTripAcceptBlocked] = useState("all");
  const [sort, setSort] = useState("createdAt_desc"); // createdAt_desc | createdAt_asc | status_asc | status_desc

  const [sortColumn, sortDirection] = sort.match(/^(.*)_(asc|desc)$/)?.slice(1) || ["createdAt", "desc"];

  function handleSort(column) {
    setPage(1);
    setSort(`${column}_${sortColumn === column ? (sortDirection === "asc" ? "desc" : "asc") : column.endsWith("CancelledTripCount") ? "desc" : "asc"}`);
  }

  function sortableHeader(column, align = "left") {
    return (
      <TableCell align={align} sortDirection={sortColumn === column ? sortDirection : false}>
        <TableSortLabel
          active={sortColumn === column}
          direction={sortColumn === column ? sortDirection : "asc"}
          onClick={() => handleSort(column)}
        >
          {DRIVER_SORT_COLUMNS[column]}
        </TableSortLabel>
      </TableCell>
    );
  }

  // Pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Debounce search
  const [qDebounced, setQDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQDebounced(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);

  const listParams = useMemo(() => {
    return {
      q: qDebounced,
      status,
      phoneVerified,
      exitStatus,
      operatingProvinceCode,
      provinceConfirmed,
      tripAcceptBlocked,
      sort,
      page,
      pageSize,
    };
  }, [qDebounced, status, phoneVerified, exitStatus, operatingProvinceCode, provinceConfirmed, tripAcceptBlocked, sort, page, pageSize]);

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [editingProfile, setEditingProfile] = useState(null);
  const [editingAsset, setEditingAsset] = useState(null);
  const [bankNotice, setBankNotice] = useState("");
  const [logs, setLogs] = useState([]);
  const [drawerLoading, setDrawerLoading] = useState(false);

  const [actionLoading, setActionLoading] = useState(false);

  // Tabs in drawer
  const [tab, setTab] = useState(0);

  // Toast
  const [toast, setToast] = useState({
    open: false,
    type: "success",
    message: "",
  });

  // Dialog state
  const [dialog, setDialog] = useState({
    open: false,
    type: null, // "REJECT" | "SUSPEND" | "UNSUSPEND"
  });

  // ✅ NEW: lỗi hiển thị ngay trong dialog (vd: "Không có quyền admin")
  const [dialogError, setDialogError] = useState("");

  // Load list whenever filters change
  useEffect(() => {
    load(listParams);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listParams]);

  useEffect(() => {
    initializeAdminSocketBridge();

    let dangTaiRealtime = false;

    const handleDashboardChanged = async () => {
      if (dangTaiRealtime) return;
      dangTaiRealtime = true;

      try {
        await load(listParams);

        if (selectedId) {
          await refreshSelected(selectedId);
        }

        playRealtimeBeep();
      } catch (err) {
        console.error("[AdminDrivers] realtime reload error:", err);
      } finally {
        dangTaiRealtime = false;
      }
    };

    window.addEventListener("admin:dashboard_changed", handleDashboardChanged);

    return () => {
      window.removeEventListener(
        "admin:dashboard_changed",
        handleDashboardChanged,
      );
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listParams, selectedId]);

  function playRealtimeBeep() {
    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) return;

      const audioContext = new AudioContextClass();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, audioContext.currentTime);

      gainNode.gain.setValueAtTime(0.0001, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(
        0.08,
        audioContext.currentTime + 0.01,
      );
      gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        audioContext.currentTime + 0.18,
      );

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.18);

      oscillator.onended = () => {
        audioContext.close().catch(() => {});
      };
    } catch (err) {
      console.error("[AdminDrivers] playRealtimeBeep error:", err);
    }
  }

  async function load(params = {}) {
    const requestId = ++requestRef.current;
    try {
      setLoading(true);
      const data = await fetchDrivers(params);
      if (requestRef.current !== requestId) return;
      setDrivers(data.items || []);
      setMeta(data.meta || null);
    } catch (err) {
      if (requestRef.current !== requestId) return;
      console.error(err);
      setToast({
        open: true,
        type: "error",
        message: err?.message || "Không tải được danh sách tài xế.",
      });
    } finally {
      if (requestRef.current === requestId) setLoading(false);
    }
  }

  async function refreshSelected(driverId = selectedId) {
    if (!driverId) return;
    const [d, l] = await Promise.all([
      fetchDriverDetail(driverId),
      fetchDriverLogs(driverId),
    ]);
    setDetail(d);
    setLogs(l?.logs || []);
  }

  async function openDrawer(driverId) {
    setBankNotice("");
    setTab(0);
    setSelectedId(driverId);
    setDrawerLoading(true);
    setDetail(null);
    setLogs([]);

    try {
      await refreshSelected(driverId);
    } catch (e) {
      console.error(e);
      setToast({
        open: true,
        type: "error",
        message: "Không tải được chi tiết tài xế.",
      });
    } finally {
      setDrawerLoading(false);
    }
  }

  function closeDrawer() {
    if (editingProfile || editingAsset) return;
    setSelectedId(null);
    setDetail(null);
    setLogs([]);
    setDrawerLoading(false);
    setActionLoading(false);
    setTab(0);
    setDialogError("");
  }

  // ======================
  // Actions
  // ======================

  async function handleApprove() {
    if (!selectedId) return;
    try {
      setActionLoading(true);
      const res = await patchDriverKyc(selectedId, { action: "APPROVE" });
      setToast({
        open: true,
        type: "success",
        message: res?.message || "Đã duyệt tài xế.",
      });

      await refreshSelected();
      await load(listParams);
    } catch (e) {
      console.error(e);
      // ✅ nếu staff bấm Duyệt thì cũng trả 403, show toast là đủ
      setToast({
        open: true,
        type: "error",
        message: e.message || "Duyệt tài xế thất bại.",
      });
    } finally {
      setActionLoading(false);
    }
  }

  function openDialog(type) {
    setDialogError("");
    setDialog({ open: true, type });
  }

  function closeDialog() {
    setDialogError("");
    setDialog({ open: false, type: null });
  }

  async function confirmDialog(reason) {
    if (!selectedId || !dialog.type) return;

    try {
      setActionLoading(true);
      setDialogError("");

      if (["BLOCK_TRIP_ACCEPT", "UNBLOCK_TRIP_ACCEPT"].includes(dialog.type)) {
        await patchDriverTripAcceptance(selectedId, { blocked: dialog.type === "BLOCK_TRIP_ACCEPT", reason });
        setToast({ open: true, type: "success", message: "Đã cập nhật quyền nhận chuyến." });
      }

      if (dialog.type === "REJECT") {
        const res = await patchDriverKyc(selectedId, {
          action: "REJECT",
          reason,
        });
        setToast({
          open: true,
          type: "success",
          message: res?.message || "Đã từ chối tài xế.",
        });
      }

      if (dialog.type === "SUSPEND") {
        const res = await patchDriverAccount(selectedId, {
          action: "SUSPEND",
          reason,
        });
        setToast({
          open: true,
          type: "success",
          message: res?.message || "Đã khoá tài xế.",
        });
      }

      if (dialog.type === "UNSUSPEND") {
        const res = await patchDriverAccount(selectedId, {
          action: "UNSUSPEND",
          reason,
        });
        setToast({
          open: true,
          type: "success",
          message: res?.message || "Đã mở khoá tài xế.",
        });
      }

      closeDialog();
      await refreshSelected();
      await load(listParams);
    } catch (e) {
      console.error(e);

      const msg = e?.message || "Thao tác thất bại.";

      // ✅ Nếu là lỗi quyền (403) => giữ dialog mở và show đỏ ngay trong dialog
      if (
        msg.toLowerCase().includes("không có quyền") ||
        msg.toLowerCase().includes("permission") ||
        msg.toLowerCase().includes("forbidden")
      ) {
        setDialogError(msg);
        return;
      }

      // ✅ Lỗi khác => toast như cũ
      setToast({
        open: true,
        type: "error",
        message: msg,
      });
    } finally {
      setActionLoading(false);
    }
  }

  function renderActions() {
    if (!detail) return null;

    const s = detail.status;

    if (s === "PENDING") {
      return (
        <Stack direction="row" spacing={1} mt={2}>
          <Button
            variant="contained"
            disabled={actionLoading}
            onClick={handleApprove}
          >
            Duyệt
          </Button>
          <Button
            variant="outlined"
            color="error"
            disabled={actionLoading}
            onClick={() => openDialog("REJECT")}
          >
            Từ chối
          </Button>
        </Stack>
      );
    }

    if (s === "REJECTED") {
      return (
        <Stack direction="row" spacing={1} mt={2}>
          <Button
            variant="contained"
            disabled={actionLoading}
            onClick={handleApprove}
          >
            Duyệt lại
          </Button>
          <Button
            variant="outlined"
            color="error"
            disabled={actionLoading}
            onClick={() => openDialog("REJECT")}
          >
            Từ chối lại
          </Button>
        </Stack>
      );
    }

    if (s === "VERIFIED") {
      return (
        <Stack direction="row" spacing={1} mt={2}>
          <Button
            variant="contained"
            color="error"
            disabled={actionLoading}
            onClick={() => openDialog("SUSPEND")}
          >
            Khoá tài khoản
          </Button>
        </Stack>
      );
    }

    if (s === "SUSPENDED") {
      return (
        <Stack direction="row" spacing={1} mt={2}>
          <Button
            variant="contained"
            disabled={actionLoading}
            onClick={() => openDialog("UNSUSPEND")}
          >
            Mở khoá
          </Button>
        </Stack>
      );
    }

    return null;
  }

  // ======================
  // Render
  // ======================

  return (
    <Box p={3}>
      <Typography variant="h5" mb={2}>
        Quản lý tài xế
      </Typography>

      {/* Filter bar */}
      <Box
        sx={{
          mb: 2,
          display: "flex",
          gap: 1.5,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <ClearableSearchField onClear={() => { setPage(1); setQ(""); }}
          size="small"
          label="Tìm kiếm"
          placeholder="Tên, SĐT, biển số..."
          value={q}
          onChange={(e) => {
            setPage(1);
            setQ(e.target.value);
          }}
          sx={{ minWidth: 260 }}
        />

        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>Trạng thái</InputLabel>
          <Select
            label="Trạng thái"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
          >
            <MenuItem value="ALL">Tất cả</MenuItem>
            <MenuItem value="PENDING">PENDING</MenuItem>
            <MenuItem value="VERIFIED">VERIFIED</MenuItem>
            <MenuItem value="REJECTED">REJECTED</MenuItem>
            <MenuItem value="SUSPENDED">SUSPENDED</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 230 }}>
          <InputLabel>Tỉnh/thành nhận chuyến</InputLabel>
          <Select label="Tỉnh/thành nhận chuyến" value={operatingProvinceCode} onChange={e => { setPage(1); setOperatingProvinceCode(e.target.value); }}>
            <MenuItem value="all">Tất cả tỉnh/thành</MenuItem>
            {[...provinces].sort((a,b) => a.name.localeCompare(b.name, "vi")).map(p => <MenuItem key={p.code} value={p.code}>{p.name}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 210 }}>
          <InputLabel>Xác nhận khu vực</InputLabel>
          <Select label="Xác nhận khu vực" value={provinceConfirmed} onChange={e => { setPage(1); setProvinceConfirmed(e.target.value); }}>
            <MenuItem value="all">Tất cả</MenuItem><MenuItem value="true">Đã xác nhận</MenuItem><MenuItem value="false">Chưa xác nhận</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 210 }}>
          <InputLabel>Nhận chuyến</InputLabel>
          <Select label="Nhận chuyến" value={tripAcceptBlocked}
            onChange={(e) => { setPage(1); setTripAcceptBlocked(e.target.value); }}>
            <MenuItem value="all">Tất cả</MenuItem>
            <MenuItem value="false">Đang nhận chuyến</MenuItem>
            <MenuItem value="true">Đã khoá nhận chuyến</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 190 }}>
          <InputLabel>SĐT xác thực</InputLabel>
          <Select
            label="SĐT xác thực"
            value={phoneVerified}
            onChange={(e) => {
              setPage(1);
              setPhoneVerified(e.target.value);
            }}
          >
            <MenuItem value="all">Tất cả</MenuItem>
            <MenuItem value="true">Đã xác thực</MenuItem>
            <MenuItem value="false">Chưa xác thực</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 245 }}>
          <InputLabel>Yêu cầu xóa / Đăng nhập lại</InputLabel>
          <Select label="Yêu cầu xóa / Đăng nhập lại" value={exitStatus}
            onChange={e => { setPage(1); setExitStatus(e.target.value); }}>
            <MenuItem value="all">Tất cả</MenuItem>
            <MenuItem value="requested">Đã có yêu cầu xóa</MenuItem>
            <MenuItem value="pending">Đã yêu cầu, chưa đăng nhập lại</MenuItem>
            <MenuItem value="returned">Đã đăng nhập lại sau yêu cầu</MenuItem>
            <MenuItem value="unrecorded">Chưa ghi nhận yêu cầu</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 190 }}>
          <InputLabel>Sắp xếp</InputLabel>
          <Select
            label="Sắp xếp"
            value={sort}
            onChange={(e) => {
              setPage(1);
              setSort(e.target.value);
            }}
          >
            {!['createdAt_desc', 'createdAt_asc', 'status_asc', 'status_desc', 'balance_desc', 'balance_asc', "exitRequestedAt_desc", "exitRequestedAt_asc", "exitReturnedAt_desc", "exitReturnedAt_asc", "driverCancelledTripCount_desc", "driverCancelledTripCount_asc", "customerCancelledTripCount_desc", "customerCancelledTripCount_asc"].includes(sort) ? (
              <MenuItem value={sort}>{DRIVER_SORT_COLUMNS[sortColumn]} {sortDirection === 'asc' ? 'tăng dần' : 'giảm dần'}</MenuItem>
            ) : null}
            <MenuItem value="createdAt_desc">Mới nhất</MenuItem>
            <MenuItem value="customerCancelledTripCount_desc">Khách huỷ nhiều nhất</MenuItem>
            <MenuItem value="customerCancelledTripCount_asc">Khách huỷ ít nhất</MenuItem>
            <MenuItem value="driverCancelledTripCount_desc">Tài xế huỷ nhiều nhất</MenuItem>
            <MenuItem value="driverCancelledTripCount_asc">Tài xế huỷ ít nhất</MenuItem>
            <MenuItem value="exitRequestedAt_desc">Yêu cầu xóa mới nhất</MenuItem>
            <MenuItem value="exitRequestedAt_asc">Yêu cầu xóa cũ nhất</MenuItem>
            <MenuItem value="exitReturnedAt_desc">Đăng nhập lại mới nhất</MenuItem>
            <MenuItem value="exitReturnedAt_asc">Đăng nhập lại cũ nhất</MenuItem>
            <MenuItem value="balance_desc">Số dư ví cao nhất</MenuItem>
            <MenuItem value="balance_asc">Số dư ví thấp nhất</MenuItem>
            <MenuItem value="createdAt_asc">Cũ nhất</MenuItem>
            <MenuItem value="status_asc">Trạng thái A→Z</MenuItem>
            <MenuItem value="status_desc">Trạng thái Z→A</MenuItem>
          </Select>
        </FormControl>

        {meta?.total !== undefined && (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ ml: "auto" }}
          >
            Tổng: <b>{meta.total}</b>
          </Typography>
        )}
      </Box>

      <Box component="details" sx={{ mb: 2, p: 2, border: "1px solid #ddd", borderRadius: 2 }}>
        <Typography component="summary" sx={{ cursor: "pointer", fontWeight: 700 }}>Số lượng tài xế theo khu vực</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>Thống kê toàn bộ kết quả tìm kiếm và trạng thái, không giới hạn theo trang hoặc bộ lọc khu vực. Hồ sơ mặc định chưa xác nhận được tính riêng.</Typography>
        <Stack direction="row" spacing={2} sx={{ my: 1 }}>
          <Typography>Đã xác nhận: <b>{(meta?.provinceSummary || []).reduce((sum,p) => sum+p.confirmed,0)}</b></Typography>
          <Typography>Chưa xác nhận: <b>{(meta?.provinceSummary || []).reduce((sum,p) => sum+p.unconfirmed,0)}</b></Typography>
        </Stack>
        <Box sx={{display:'grid',gridTemplateColumns:{xs:'1fr',lg:'repeat(3,minmax(0,1fr))'},gap:2}}>
          {groupDriverProvinceSummary(meta?.provinceSummary || []).map(region=><Box key={region.value} sx={{p:1.5,border:'1px solid #dbeafe',borderRadius:2,bgcolor:'#f8fafc'}}>
            <Typography fontWeight={800} sx={{mb:1,color:'#1d4ed8'}}>{region.label} · {region.confirmed} đã xác nhận</Typography>
            {region.unconfirmed>0 && <Typography variant="caption" display="block" sx={{mb:1}}>Chưa xác nhận tỉnh/thành: {region.unconfirmed} (tính riêng)</Typography>}
            <Box sx={{display:'flex',flexWrap:'wrap',gap:1}}>{region.provinces.map(p=><Chip key={p.code}
              label={`${p.name}: ${p.confirmed} đã xác nhận${p.unconfirmed ? ` · ${p.unconfirmed} chưa xác nhận` : ""}`}
              onClick={()=>{setPage(1);setOperatingProvinceCode(p.code);}} color={operatingProvinceCode===p.code?'primary':'default'}/>)}</Box>
          </Box>)}
        </Box>
      </Box>
      {loading ? (
        <Box p={3}>
          <CircularProgress />
        </Box>
      ) : (
        <Box>
        <Typography variant="caption" color="text.secondary" sx={{display:"block",mb:1}}>Số lượt huỷ khi đã có tài xế, theo lịch sử xác định được bên huỷ; không bao gồm huỷ chưa có tài xế hoặc chưa rõ bên huỷ.</Typography>
        <AdminTableScroll label="Danh sách tài xế">
        <Table sx={{ minWidth: 1500 }}>
          <TableHead>
            <TableRow>
              {sortableHeader("name")}
              {sortableHeader("phone")}
              {sortableHeader("balance", "right")}
              <TableCell>Tỉnh/thành nhận chuyến</TableCell>
              {sortableHeader("vehicleType")}
              {sortableHeader("vehicleBrand")}
              {sortableHeader("vehicleModel")}
              {sortableHeader("vehicleColor")}
              {sortableHeader("vehicleFuelType")}
              {sortableHeader("vehicleYear")}
              {sortableHeader("plateNumber")}
              {sortableHeader("createdAt")}
              {sortableHeader("completedTripCount", "right")}
              {sortableHeader("driverCancelledTripCount", "right")}
              {sortableHeader("customerCancelledTripCount", "right")}
              {sortableHeader("status")}
              {sortableHeader("exitRequestedAt")}
            </TableRow>
          </TableHead>

          <TableBody>
            {drivers.map((d) => (
              <TableRow
                key={d.id}
                hover
                sx={{ cursor: "pointer" }}
                onClick={() => openDrawer(d.id)}
              >
                <TableCell>{getDriverDisplayName(d)}</TableCell>

                <TableCell>
                  {(() => {
                    const p = d.user?.phones?.[0];
                    if (!p?.e164) return "-";
                    return <>{p.e164}{!p.isVerified && " (chưa xác thực)"}<PhoneActions phone={p.e164} /></>;
                  })()}
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", fontWeight: 600, color: Number(d.balance) < 0 ? "error.main" : Number(d.balance) > 0 ? "success.main" : "text.secondary" }}>
                  {d.balance != null && Number.isFinite(Number(d.balance)) ? Number(d.balance).toLocaleString("vi-VN") : "—"}
                </TableCell>
                <TableCell>{provinces.find(p => p.code === (d.operatingProvinceCode || "79"))?.name || "-"}
                  {!d.operatingProvinceConfirmedAt && <Typography variant="caption" display="block" color="warning.main">Mặc định · Chưa xác nhận</Typography>}
                </TableCell>
                <TableCell>{vehicleTypeLabel(d.vehicleType)}</TableCell>
                <TableCell>{d.vehicleBrand || "-"}</TableCell>
                <TableCell>{d.vehicleModel || "-"}</TableCell>
                <TableCell>{d.vehicleColor || "Chưa cập nhật"}</TableCell>
                <TableCell>{d.vehicleFuelType === "ELECTRIC" ? "Xe điện" : d.vehicleFuelType === "GASOLINE" ? "Xe xăng" : "Chưa cập nhật"}</TableCell>
                <TableCell>{d.vehicleYear || "-"}</TableCell>
                <TableCell>{d.plateNumber || "-"}</TableCell>
                <TableCell>{formatNgayGio(d.createdAt)}</TableCell>

                <TableCell align="right">
                  {Number(d.completedTripCount || 0)}
                </TableCell>
                <TableCell align="right">
                  {d.driverCancelledTripCount ?? "—"} <CancelReasons id={d.userId} kind="DRIVER" count={d.driverCancelledTripCount}/>
                </TableCell>
                <TableCell align="right" sx={{fontWeight: Number(d.customerCancelledTripCount)>0 ? 600 : 400}}>
                  {d.customerCancelledTripCount ?? "—"} <CancelReasons id={d.userId} kind="CUSTOMER" count={d.customerCancelledTripCount}/>
                </TableCell>

                <TableCell>
                  <Chip label={d.status} color={statusColor(d.status)} />
                  {d.tripAcceptBlocked && <Chip size="small" color="warning" label="Khoá nhận chuyến" sx={{ mt: 0.5 }} />}
                </TableCell>
                <TableCell><AccountExitStatus requests={d.user?.accountExitRequests} /></TableCell>
              </TableRow>
            ))}

            {drivers.length === 0 && (
              <TableRow>
                <TableCell colSpan={17}>
                  <Typography color="text.secondary">
                    Không có tài xế phù hợp.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        </AdminTableScroll>
        </Box>
      )}

      {/* Pagination */}
      {!loading && meta?.totalPages && meta.totalPages > 1 && (
        <Box
          sx={{
            mt: 2,
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            flexWrap: "wrap",
          }}
        >
          <Button
            variant="outlined"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Trước
          </Button>

          <Typography variant="body2">
            Trang <b>{meta.page}</b> / <b>{meta.totalPages}</b>
          </Typography>

          <Button
            variant="outlined"
            disabled={page >= meta.totalPages}
            onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
          >
            Sau
          </Button>

          <Box sx={{ flex: 1 }} />

          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Mỗi trang</InputLabel>
            <Select
              label="Mỗi trang"
              value={pageSize}
              onChange={(e) => {
                setPage(1);
                setPageSize(Number(e.target.value));
              }}
            >
              <MenuItem value={20}>20</MenuItem>
              <MenuItem value={50}>50</MenuItem>
              <MenuItem value={100}>100</MenuItem>
            </Select>
          </FormControl>
        </Box>
      )}

      <Drawer anchor="right" open={!!selectedId} onClose={closeDrawer}>
        <Box width={420} p={3}>
          {drawerLoading && (
            <Box display="flex" alignItems="center" gap={2}>
              <CircularProgress size={22} />
              <Typography>Đang tải chi tiết...</Typography>
            </Box>
          )}

          {!drawerLoading && detail && (
            <>
              <Typography variant="h6">
                {getDriverDisplayName(detail)}
              </Typography>

              <Box mt={1}>
                <Chip
                  label={detail.status}
                  color={statusColor(detail.status)}
                />
              </Box>

              <Stack spacing={1} mt={2}>
                <Typography>Nhận chuyến mới: {detail.tripAcceptBlocked ? "Đang khoá" : "Đang cho phép"}</Typography>
                {getAdminUser()?.role === "ADMIN" && <Button variant="outlined" disabled={actionLoading}
                  onClick={() => openDialog(detail.tripAcceptBlocked ? "UNBLOCK_TRIP_ACCEPT" : "BLOCK_TRIP_ACCEPT")}>
                  {detail.tripAcceptBlocked ? "Mở nhận chuyến" : "Khoá nhận chuyến"}
                </Button>}
                <Typography variant="body2" color="text.secondary">Không gửi thông báo cho tài xế. Chuyến đã nhận vẫn tiếp tục xử lý.</Typography>
              </Stack>

              <Tabs
                value={tab}
                onChange={(_, v) => setTab(v)}
                sx={{ mt: 2 }}
                variant="fullWidth"
              >
                <Tab label="Thông tin" />
                <Tab label="Giấy tờ" />
                <Tab label="Lịch sử" />
              </Tabs>

              <Divider sx={{ my: 2 }} />

              {/* TAB 1: Thông tin */}
              {tab === 0 && (
                <>
                  {renderActions()}
                  <Stack spacing={0.5} mt={2}>
                    <Typography>Hoàn thành: {detail.completedTripCount ?? "—"}</Typography>
                    <Typography>Tài xế huỷ: {detail.driverCancelledTripCount ?? "—"} <CancelReasons id={detail.userId} kind="DRIVER" count={detail.driverCancelledTripCount}/></Typography>
                    <Typography>Khách huỷ: {detail.customerCancelledTripCount ?? "—"} <CancelReasons id={detail.userId} kind="CUSTOMER" count={detail.customerCancelledTripCount}/></Typography>
                    <Typography variant="caption" color="text.secondary">Chỉ tính lượt huỷ có xác định được bên huỷ khi tài xế đang phụ trách chuyến.</Typography>
                  </Stack>
                  {getAdminUser()?.role === "ADMIN" && <Button sx={{ mt: 2 }} variant="outlined" disabled={actionLoading} onClick={() => setEditingProfile(detail)}>Sửa thông tin</Button>}

                  {(() => {
                    const phone = detail.user?.phones?.[0];
                    const e164 = phone?.e164 || "-";
                    const hasPhone = !!phone?.e164;
                    const isVerified = !!phone?.isVerified;

                    return (
                      <Typography mt={2}>
                        SĐT: {e164}<PhoneActions phone={e164} />
                        {hasPhone && (
                          <Chip
                            size="small"
                            sx={{ ml: 1 }}
                            color={isVerified ? "success" : "warning"}
                            label={isVerified ? "ĐÃ XÁC THỰC" : "CHƯA XÁC THỰC"}
                          />
                        )}
                      </Typography>
                    );
                  })()}

                  {getAdminUser()?.role === "ADMIN" && detail.authSecurity && (
                    <Box sx={{ mt: 2, p: 1.5, border: "1px solid #dbe3ef", borderRadius: 2 }}>
                      <Typography fontWeight={700}>Bảo mật tài khoản tài xế</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ my: 1 }}>
                        Mật khẩu: {detail.authSecurity.hasPassword ? "Đã thiết lập" : "Chưa thiết lập"} · Phiên đang hoạt động: {detail.authSecurity.activeSessions}
                        {detail.authSecurity.passwordChangedAt ? ` · Đổi lần cuối: ${formatNgayGio(detail.authSecurity.passwordChangedAt)}` : ""}
                      </Typography>
                      {detail.authSecurity.hasPassword && <Button sx={{ mr: 1, mb: 1 }} variant="outlined" disabled={actionLoading} onClick={async () => {
                        if (!window.confirm("Đã xác minh danh tính tài xế và muốn cấp mã khôi phục dùng một lần?")) return;
                        try {
                          setActionLoading(true);
                          const result = await issueDriverRecoveryCode(detail.id);
                          window.prompt(`Mã khôi phục · hết hạn ${formatNgayGio(result.expires_at)} · chỉ hiển thị lần này`, result.code);
                          await refreshSelected(detail.id);
                        } catch (error) { window.alert(error.message || "Không cấp được mã khôi phục."); }
                        finally { setActionLoading(false); }
                      }}>Cấp mã khôi phục</Button>}
                      <Button sx={{ mb: 1 }} color="error" variant="outlined" disabled={actionLoading || !detail.authSecurity.activeSessions} onClick={async () => {
                        if (!window.confirm("Thu hồi tất cả phiên Driver đang hoạt động của tài xế này?")) return;
                        try { setActionLoading(true); await revokeDriverSessions(detail.id); await refreshSelected(detail.id); }
                        catch (error) { window.alert(error.message || "Không thu hồi được phiên."); }
                        finally { setActionLoading(false); }
                      }}>Thu hồi các phiên</Button>
                    </Box>
                  )}

                  {getAdminUser()?.role === "ADMIN" && <Button sx={{my:1}} variant="outlined" disabled={actionLoading} onClick={async()=>{
                    try {await downloadDriverContractEvidence(detail.id);}catch(error){window.alert(error.message || "Không xuất được bản ghi hợp đồng.");}
                  }}>Xuất bản ghi đồng ý hợp đồng</Button>}
                  <Typography>Số CCCD: {detail.citizenId || "Chưa cập nhật"}</Typography>
                  <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>Địa chỉ cư trú: {detail.residentialAddress || "Chưa cập nhật"}</Typography>
                  <Typography>Nhiên liệu: {detail.vehicleFuelType === "ELECTRIC" ? "Xe điện" : detail.vehicleFuelType === "GASOLINE" ? "Xe xăng" : "Chưa cập nhật"}</Typography>
                  <Typography>Màu xe: {detail.vehicleColor || "Chưa cập nhật"}</Typography>
                  <Typography>Biển số: {detail.plateNumber || "-"}</Typography>
                  <Typography>
                    Loại xe: {vehicleTypeLabel(detail.vehicleType)}
                  </Typography>
                  <Typography>
                    Xe: {detail.vehicleBrand || "-"} {detail.vehicleModel || ""}
                  </Typography>
                  <Typography>Đời xe: {detail.vehicleYear || "-"}</Typography>
                  <Typography>Tỉnh/thành nhận chuyến: {provinces.find(province => province.code === detail.operatingProvinceCode)?.name || "Chưa có"} {detail.operatingProvinceConfirmedAt ? "(đã xác nhận)" : "(chưa xác nhận)"}</Typography>
                  <Divider sx={{ my: 2 }} />
                  <Typography fontWeight={700}>Tài khoản ngân hàng</Typography>
                  {bankNotice && <Alert severity="warning" sx={{ my: 1 }}>{bankNotice}</Alert>}
                  {!detail.bankAccounts?.length && <Typography color="text.secondary">Chưa có tài khoản ngân hàng.</Typography>}
                  {(detail.bankAccounts || []).map(account => <Box key={account.id} sx={{ border: "1px solid #eee", borderRadius: 2, p: 1.5, mt: 1 }}>
                    <Typography>{account.bankName} {account.isDefault ? "· Mặc định" : ""}</Typography>
                    <Typography>Số tài khoản: {account.accountNumber}</Typography>
                    <Typography>Chủ tài khoản: {account.accountHolderName}</Typography>
                    {getAdminUser()?.role === "ADMIN" && <Button disabled={actionLoading} onClick={() => setEditingAsset({ kind: "bank", target: account, driverId: detail.id })}>Sửa tài khoản</Button>}
                  </Box>)}
                  {getAdminUser()?.role === "ADMIN" && <Button sx={{ mt: 1 }} disabled={actionLoading} onClick={() => setEditingAsset({ kind: "bank", target: null, driverId: detail.id })}>Thêm tài khoản ngân hàng</Button>}
                  <Typography>
                    Ngày tạo hồ sơ: {formatNgayGio(detail.createdAt)}
                  </Typography>

                  {detail.status === "REJECTED" && detail.rejectReason && (
                    <Typography mt={2} color="error">
                      Lý do từ chối: {detail.rejectReason}
                    </Typography>
                  )}

                  {detail.status === "SUSPENDED" && detail.suspendReason && (
                    <Typography mt={2} color="error">
                      Lý do khoá: {detail.suspendReason}
                    </Typography>
                  )}
                </>
              )}

              {/* TAB 2: Giấy tờ */}
              {tab === 1 && (
                <>
                  {getAdminUser()?.role === "ADMIN" && ["CCCD_FRONT", "CCCD_BACK", "PORTRAIT", "DRIVER_LICENSE", "VEHICLE_REGISTRATION"].some(type => !(detail.documents || []).some(doc => doc.type === type)) && <Button sx={{ mb: 2 }} variant="outlined" disabled={actionLoading} onClick={() => setEditingAsset({ kind: "document", target: null, driverId: detail.id, missingTypes: ["CCCD_FRONT", "CCCD_BACK", "PORTRAIT", "DRIVER_LICENSE", "VEHICLE_REGISTRATION"].filter(type => !(detail.documents || []).some(doc => doc.type === type)) })}>Bổ sung giấy tờ</Button>}
                  {!detail.documents || detail.documents.length === 0 ? (
                    <Typography color="text.secondary">
                      Chưa có giấy tờ.
                    </Typography>
                  ) : (
                    detail.documents.map((doc) => (
                      <Box
                        key={doc.id}
                        sx={{
                          border: "1px solid #eee",
                          borderRadius: 2,
                          p: 1.5,
                          mb: 1.5,
                        }}
                      >
                        <Box
                          display="flex"
                          justifyContent="space-between"
                          alignItems="center"
                        >
                          <Typography fontWeight={700}>
                            {docTypeLabel(doc.type)}
                          </Typography>
                          <Chip
                            size="small"
                            label={docStatusLabel(doc.status)}
                            color={docStatusColor(doc.status)}
                          />
                        </Box>

                        <Typography
                          variant="body2"
                          color="text.secondary"
                          mt={0.5}
                        >
                          Tải lên:{" "}
                          {doc.createdAt
                            ? new Date(doc.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })
                            : "-"}
                        </Typography>

                        {doc.reviewedAt && (
                          <Typography variant="body2" color="text.secondary">
                            Duyệt lúc:{" "}
                            {new Date(doc.reviewedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}
                          </Typography>
                        )}

                        {doc.note && (
                          <Typography variant="body2" mt={0.5}>
                            Ghi chú: {doc.note}
                          </Typography>
                        )}
                        {getAdminUser()?.role === "ADMIN" && <Button sx={{ mt: 1 }} variant="outlined" disabled={actionLoading} onClick={() => setEditingAsset({ kind: "document", target: doc, driverId: detail.id, missingTypes: [] })}>Thay ảnh giấy tờ</Button>}

                        {doc.viewUrl || doc.fileUrl ? (
                          <>
                            <Box
                              component="img"
                              src={doc.viewUrl || doc.fileUrl}
                              alt={docTypeLabel(doc.type)}
                              sx={{
                                mt: 1.5,
                                width: "100%",
                                maxHeight: 320,
                                objectFit: "contain",
                                borderRadius: 1.5,
                                border: "1px solid #eee",
                                bgcolor: "#fafafa",
                                cursor: "pointer",
                              }}
                              onClick={() =>
                                window.open(
                                  doc.viewUrl || doc.fileUrl,
                                  "_blank",
                                )
                              }
                            />

                            <Box mt={1}>
                              <Button
                                size="small"
                                variant="outlined"
                                onClick={() =>
                                  window.open(
                                    doc.viewUrl || doc.fileUrl,
                                    "_blank",
                                  )
                                }
                              >
                                Mở ảnh lớn
                              </Button>
                            </Box>
                          </>
                        ) : (
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            mt={1}
                          >
                            Không có ảnh để hiển thị.
                          </Typography>
                        )}
                      </Box>
                    ))
                  )}
                </>
              )}

              {/* TAB 3: Lịch sử */}
              {tab === 2 && (
                <>
                  {logs.length === 0 ? (
                    <Typography color="text.secondary">
                      Chưa có lịch sử.
                    </Typography>
                  ) : (
                    logs.map((x) => (
                      <Box key={x.id} mb={1.5}>
                        <Typography fontWeight={600}>
                          {x.action === "EDIT_PROFILE" ? "Sửa thông tin tài xế" : x.action === "BLOCK_TRIP_ACCEPT" ? "Khoá nhận chuyến" : x.action === "UNBLOCK_TRIP_ACCEPT" ? "Mở nhận chuyến" : `${x.action} (${x.fromStatus} → ${x.toStatus})`}
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          {x.actorUsername} ·{" "}
                          {new Date(x.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}
                        </Typography>
                        {x.note && (
                          <Typography variant="body2">
                            Ghi chú: {x.note}
                          </Typography>
                        )}
                        <Divider sx={{ mt: 1.2 }} />
                      </Box>
                    ))
                  )}
                </>
              )}
            </>
          )}

          {!drawerLoading && !detail && (
            <Typography color="text.secondary">
              Không có dữ liệu chi tiết.
            </Typography>
          )}
        </Box>
      </Drawer>

      {/* Dialog bắt reason */}
      {editingAsset && (() => {
        const common = { driverId: editingAsset.driverId, onClose: () => setEditingAsset(null), onSaved: async result => {
          const editedId = editingAsset.driverId;
          setEditingAsset(null);
          if (result.pendingCount) setBankNotice(result.message);
          setToast({ open: true, type: result.pendingCount ? "warning" : "success", message: result.message });
          try { await Promise.all([refreshSelected(editedId), load(listParams)]); }
          catch { setToast({ open: true, type: "warning", message: "Đã lưu, nhưng chưa tải lại được hồ sơ. Vui lòng mở lại chi tiết." }); }
        } };
        return editingAsset.kind === "bank" ? <DriverBankEditDialog {...common} account={editingAsset.target} /> : <DriverDocumentEditDialog {...common} document={editingAsset.target} missingTypes={editingAsset.missingTypes} />;
      })()}
      {editingProfile && <DriverProfileEditDialog driver={editingProfile} onClose={() => setEditingProfile(null)} onSaved={async result => {
        const editedId = editingProfile.id;
        setEditingProfile(null);
        setToast({ open: true, type: "success", message: result.phoneChanged ? "Đã lưu. SĐT mới cần xác thực OTP." : result.message });
        try { await Promise.all([refreshSelected(editedId), load(listParams)]); }
        catch { setToast({ open: true, type: "warning", message: "Đã lưu thông tin, nhưng chưa tải lại được chi tiết. Vui lòng mở lại hồ sơ." }); }
      }} />}
      <DriverActionDialog
        open={dialog.open}
        onClose={closeDialog}
        requireReason={true}
        title={
          dialog.type === "BLOCK_TRIP_ACCEPT" ? "Khoá nhận chuyến" : dialog.type === "UNBLOCK_TRIP_ACCEPT" ? "Mở nhận chuyến" :
          dialog.type === "REJECT"
            ? "Từ chối tài xế"
            : dialog.type === "SUSPEND"
              ? "Khoá tài khoản tài xế"
              : "Mở khoá tài xế"
        }
        description={
          ["BLOCK_TRIP_ACCEPT", "UNBLOCK_TRIP_ACCEPT"].includes(dialog.type) ? "Nhập lý do nội bộ. Không gửi thông báo cho tài xế." :
          dialog.type === "REJECT"
            ? "Vui lòng nhập lý do từ chối hồ sơ."
            : dialog.type === "SUSPEND"
              ? "Vui lòng nhập lý do khoá tài khoản."
              : "Vui lòng nhập lý do mở khoá tài khoản."
        }
        confirmText="Xác nhận"
        onConfirm={confirmDialog}
        // ✅ NEW
        errorText={dialogError}
      />

      {/* Toast */}
      <Snackbar
        open={toast.open}
        autoHideDuration={2500}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity={toast.type}
          variant="filled"
          onClose={() => setToast((t) => ({ ...t, open: false }))}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
