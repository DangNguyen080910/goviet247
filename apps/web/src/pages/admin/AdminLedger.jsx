import TripSortHeader, { useTripSort } from "../../components/common/TripSortHeader.jsx";
import { sortTripRows, tripSortDate, tripSortNumber } from "../../../../api/src/shared/tripTableSort.js";
import TripCode from "../../components/common/TripCode.jsx";
import TripHistoryButton from "../../components/admin/TripHistoryButton";
import MoneyTextField from '../../components/common/MoneyTextField';
// Path: goviet247/apps/web/src/pages/admin/AdminLedger.jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import AccountingPeriodFilter, { accountingRange, accountingPeriodLabel } from "../../components/admin/AccountingPeriodFilter";
import AccountingPdfButton from "../../components/admin/AccountingPdfButton";
import CommissionDetails from "../../components/admin/CommissionDetails";
import AdminTableScroll from "../../components/admin/AdminTableScroll";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  CircularProgress,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Tabs,
  Tab,
} from "@mui/material";
import MenuBookIcon from "@mui/icons-material/MenuBook";

import { getAdminUser } from "../../utils/adminAuth";
import {
  fetchLedgerTransactions,
  fetchTripAccountingRows,
  fetchWithdrawRequests,
} from "../../api/adminLedger";
import { initializeAdminSocketBridge } from "../../services/adminSocket";
import {
  fetchCompanyCashTransactions,
  fetchCompanyCashSummary,
  createCompanyCashTransaction,
  deleteCompanyCashTransaction,
} from "../../api/adminCashTransactions";
import {
  fetchAccountingDocuments,
  createAccountingDocument,
  deleteAccountingDocument,
  fetchAccountingSummary,
  fetchAccountingNotes,
  createAccountingNote,
  deleteAccountingNote,
  exportAccountingNotesCsv,
  fetchAccountingExportPreview,
  exportAccountingZip,
  fetchRevenueReport,
} from "../../api/adminAccountingDocuments";

const TYPE_OPTIONS = [
  { value: "IN", label: "Thu" },
  { value: "OUT", label: "Chi" },
];

const CATEGORY_OPTIONS = [
  { value: "OWNER_CAPITAL", label: "Vốn chủ sở hữu" },
  { value: "DRIVER_TOPUP", label: "Tài xế nạp ví" },
  { value: "COMMISSION_IN", label: "Hoa hồng" },
  { value: "OTHER_IN", label: "Thu khác" },
  { value: "MARKETING", label: "Marketing" },
  { value: "AWS", label: "AWS" },
  { value: "SERVER", label: "Server" },
  { value: "SALARY", label: "Lương" },
  { value: "OPERATIONS", label: "Vận hành" },
  { value: "DRIVER_WITHDRAW", label: "Tài xế rút ví" },
  { value: "OWNER_WITHDRAW", label: "Chủ sở hữu rút tiền" },
  { value: "REFUND", label: "Hoàn tiền" },
  { value: "OTHER_OUT", label: "Chi khác" },
];

const CASH_FORM_CATEGORY_OPTIONS_BY_TYPE = {
  IN: [
    { value: "OWNER_CAPITAL", label: "Ch s hu np vn" },
    { value: "OWNER_LOAN_IN", label: "Ch s hu cho cng ty vay" },
    { value: "DRIVER_TOPUP", label: "Ti x np v" },
    { value: "COMMISSION_IN", label: "Hoa hng" },
    { value: "OTHER_IN", label: "Thu khc" },
  ],
  OUT: [
    { value: "MARKETING", label: "Marketing" },
    { value: "AWS", label: "AWS" },
    { value: "SERVER", label: "Server" },
    { value: "SOFTWARE_API", label: "Phn mm, API & dch v s" },
    { value: "BANK_FEES", label: "Ph ngn hng/thanh ton" },
    { value: "TAXES_FEES", label: "Thu & ph ca cng ty" },
    { value: "INTEREST_EXPENSE", label: "Li vay" },
    { value: "SALARY", label: "Lng" },
    { value: "OPERATIONS", label: "Vn hnh" },
    { value: "DRIVER_WITHDRAW", label: "Ti x rt v" },
    { value: "OWNER_WITHDRAW", label: "Ch s hu rt tin c nhn" },
    { value: "OWNER_LOAN_REPAYMENT", label: "Cng ty tr gc vay ch s hu" },
    { value: "REFUND", label: "Hon tin" },
    { value: "OTHER_OUT", label: "Chi khc" },
  ],
};

const DEFAULT_CASH_CATEGORY_BY_TYPE = {
  IN: "OWNER_CAPITAL",
  OUT: "MARKETING",
};

const TAB_LIST = [
  { label: "Sao kê ngân hàng" },
  { label: "HĐ đầu vào" },
  { label: "HĐ đầu ra" },
  { label: "Thu chi" },
  { label: "Ví tài xế" },
  { label: "Chuyến đi" },
  { label: "Tài xế rút ví" },
  { label: "Lương" },
  { label: "Hợp đồng" },
  { label: "DT / LN" },
  { label: "Ghi chú" },
  { label: "Hoa hồng", value: 12 },
  { label: "Export", value: 11 },
];

const DOCUMENT_TYPE_BY_TAB = {
  0: "BANK_STATEMENT",
  1: "INPUT_INVOICE",
  2: "OUTPUT_INVOICE",
  3: null,
  4: null,
  5: null,
  6: null,
  7: "PAYROLL_HR",
  8: "LEGAL_CONTRACT",
  9: null,
  10: "ACCOUNTING_NOTE",
};

const DOCUMENT_TAB_META = {
  0: {
    title: "Sao Kê Ngân Hàng",
    createTitle: "Thêm tài liệu sao kê ngân hàng",
    emptyText: "Chưa có tài liệu sao kê ngân hàng nào.",
    loadingText: "Đang tải danh sách sao kê ngân hàng...",
    createHint: (quarter, year) =>
      `Tài liệu mới sẽ được lưu vào Q${quarter}/${year}.`,
  },
  1: {
    title: "Hóa Đơn Đầu Vào",
    createTitle: "Thêm tài liệu hóa đơn đầu vào",
    emptyText: "Chưa có hóa đơn đầu vào nào.",
    loadingText: "Đang tải danh sách hóa đơn đầu vào...",
    createHint: (quarter, year) =>
      `Hóa đơn đầu vào mới sẽ được lưu vào Q${quarter}/${year}.`,
  },
  2: {
    title: "Hóa Đơn Đầu Ra",
    createTitle: "Thêm tài liệu hóa đơn đầu ra",
    emptyText: "Chưa có hóa đơn đầu ra nào.",
    loadingText: "Đang tải danh sách hóa đơn đầu ra...",
    createHint: (quarter, year) =>
      `Hóa đơn đầu ra mới sẽ được lưu vào Q${quarter}/${year}.`,
  },
  7: {
    title: "Lương",
    createTitle: "Thêm tài liệu lương & nhân sự",
    emptyText: "Chưa có tài liệu lương & nhân sự nào.",
    loadingText: "Đang tải danh sách tài liệu lương & nhân sự...",
    createHint: (quarter, year) =>
      `Tài liệu lương & nhân sự mới sẽ được lưu vào Q${quarter}/${year}.`,
  },
  8: {
    title: "Hợp Đồng",
    createTitle: "Thêm tài liệu hợp đồng pháp lý",
    emptyText: "Chưa có tài liệu hợp đồng pháp lý nào.",
    loadingText: "Đang tải danh sách tài liệu hợp đồng pháp lý...",
    createHint: (quarter, year) =>
      `Tài liệu hợp đồng pháp lý mới sẽ được lưu vào Q${quarter}/${year}.`,
  },
  10: {
    title: "Ghi Chú",
    createTitle: "Thêm ghi chú kế toán",
    emptyText: "Chưa có ghi chú kế toán nào.",
    loadingText: "Đang tải danh sách ghi chú kế toán...",
    createHint: (quarter, year) =>
      `Ghi chú kế toán mới sẽ được lưu vào Q${quarter}/${year}.`,
  },
};

const QUARTER_OPTIONS = [
  { value: 1, label: "Q1" },
  { value: 2, label: "Q2" },
  { value: 3, label: "Q3" },
  { value: 4, label: "Q4" },
];

const MONTH_OPTIONS = [
  { value: 1, label: "Tháng 1" },
  { value: 2, label: "Tháng 2" },
  { value: 3, label: "Tháng 3" },
  { value: 4, label: "Tháng 4" },
  { value: 5, label: "Tháng 5" },
  { value: 6, label: "Tháng 6" },
  { value: 7, label: "Tháng 7" },
  { value: 8, label: "Tháng 8" },
  { value: 9, label: "Tháng 9" },
  { value: 10, label: "Tháng 10" },
  { value: 11, label: "Tháng 11" },
  { value: 12, label: "Tháng 12" },
];

const DRIVER_WALLET_TYPE_LABELS = {
  TOPUP: "Tài xế nạp ví",
  COMMISSION_HOLD: "Phí môi giới",
  COMMISSION_REFUND: "Hoàn phí môi giới",
  TRIP_CANCEL_PENALTY: "Phạt huỷ chuyến",
  DRIVER_VAT_HOLD: "VAT tài xế",
  DRIVER_VAT_REFUND: "Hoàn VAT tài xế",
  DRIVER_PIT_HOLD: "PIT tài xế",
  DRIVER_PIT_REFUND: "Hoàn PIT tài xế",
  WITHDRAW_REQUEST: "Yêu cầu rút ví",
  WITHDRAW_REJECT_REFUND: "Hoàn tiền từ chối rút",
  WITHDRAW_PAID: "Tài xế rút ví",
  ADJUST_ADD: "Điều chỉnh cộng",
  ADJUST_SUBTRACT: "Điều chỉnh trừ",
};

function formatVND(value) {
  if (!value) return "";
  return Number(value).toLocaleString("vi-VN");
}

function getQuarterDateRange(year, quarter) {
  const safeYear = Number(year) || new Date(Date.now() + 7 * 3600000).getUTCFullYear();
  const safeQuarter = Number(quarter) || 1;
  const startMonth = (safeQuarter - 1) * 3;

  const from = new Date(safeYear, startMonth, 1, 0, 0, 0, 0);
  const to = new Date(safeYear, startMonth + 3, 0, 23, 59, 59, 999);

  const formatDate = (value) => {
    const yyyy = value.getFullYear();
    const mm = String(value.getMonth() + 1).padStart(2, "0");
    const dd = String(value.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  return {
    fromDate: formatDate(from),
    toDate: formatDate(to),
  };
}

function buildCashExportFilename(filters = {}) {
  const fromDate = String(filters?.fromDate || "").trim();
  const toDate = String(filters?.toDate || "").trim();

  if (fromDate && toDate) {
    return `thu_chi_cong_ty_${fromDate}_den_${toDate}.csv`;
  }

  if (fromDate) {
    return `thu_chi_cong_ty_tu_${fromDate}.csv`;
  }

  if (toDate) {
    return `thu_chi_cong_ty_den_${toDate}.csv`;
  }

  return "thu_chi_cong_ty_tat_ca.csv";
}

function buildRevenueReportExportFilename(filters = {}) {
  const quarter = Number(filters?.quarter || 1);
  const year = Number(filters?.year || new Date(Date.now() + 7 * 3600000).getUTCFullYear());

  return `bao_cao_doanh_thu_loi_nhuan_${filters.month ? `T${filters.month}` : `Q${quarter}`}_${year}.csv`;
}

function downloadCsv(filename, rows) {
  const escapeCell = (value) => {
    const text = String(value ?? "");
    if (text.includes('"') || text.includes(",") || text.includes("\n")) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };

  const csv = rows.map((row) => row.map(escapeCell).join(",")).join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = filename;
  a.click();

  window.URL.revokeObjectURL(url);
}

function normalizeWalletRow(row) {
  const balanceBefore = Number(row?.balanceBefore || 0);
  const balanceAfter = Number(row?.balanceAfter || 0);
  const rawAmount = Number(row?.amount || 0);
  const hasBalanceImpact = balanceBefore !== balanceAfter;

  const driverName =
    row?.driverProfile?.fullName ||
    row?.driverProfile?.user?.displayName ||
    row?.driverProfile?.user?.phones?.[0]?.e164 ||
    "-";

  const phone = row?.driverProfile?.user?.phones?.[0]?.e164 || "-";
  const type = String(row?.type || "");
  const typeLabel = type === "ADJUST_ADD" && /hoàn.*phạt.*huỷ/i.test(row?.note || "")
    ? "Hoàn tiền phạt chuyến"
    : DRIVER_WALLET_TYPE_LABELS[type] || type || "-";

  const relatedRef = row?.tripId
    ? `Chuyến: ${row.tripId}`
    : row?.withdrawRequestId
      ? `Rút tiền: ${row.withdrawRequestId}`
      : "-";

  let note = row?.note || "-";

  if (type === "TRIP_CANCEL_PENALTY") {
    const noteText = String(note || "").trim();
    note = noteText || "Phạt huỷ chuyến";
  }

  const displayAmount =
    type === "WITHDRAW_PAID" ||
    type === "TRIP_CANCEL_PENALTY" ||
    hasBalanceImpact
      ? rawAmount
      : 0;

  return {
    id: row?.id,
    createdAt: row?.createdAt,
    driverName,
    phone,
    type,
    typeLabel,
    hasBalanceImpact,
    balanceImpactLabel: hasBalanceImpact ? "Có" : "Không",
    rawAmount,
    displayAmount,
    balanceBefore,
    balanceAfter,
    tripId: row?.tripId || "",
    withdrawRequestId: row?.withdrawRequestId || "",
    relatedRef,
    note,
  };
}

function transformWalletItemsForAccounting(items = []) {
  const list = Array.isArray(items) ? items : [];

  const cancelledTripIds = new Set(
    list
      .filter((item) => item?.type === "TRIP_CANCEL_PENALTY" && item?.tripId)
      .map((item) => String(item.tripId)),
  );

  const withdrawRequestMap = new Map(
    list
      .filter(
        (item) => item?.type === "WITHDRAW_REQUEST" && item?.withdrawRequestId,
      )
      .map((item) => [String(item.withdrawRequestId), item]),
  );

  return list
    .filter((item) => {
      const type = String(item?.type || "");
      const tripId = item?.tripId ? String(item.tripId) : "";

      if (type === "WITHDRAW_REQUEST") {
        return false;
      }

      if (
        tripId &&
        cancelledTripIds.has(tripId) &&
        ["COMMISSION_HOLD", "DRIVER_VAT_HOLD", "DRIVER_PIT_HOLD"].includes(type)
      ) {
        return false;
      }

      return true;
    })
    .map((item) => {
      const type = String(item?.type || "");

      if (type !== "WITHDRAW_PAID" || !item?.withdrawRequestId) {
        return item;
      }

      const requestRow = withdrawRequestMap.get(String(item.withdrawRequestId));

      if (!requestRow) {
        return {
          ...item,
          amount: -Math.abs(Number(item.amount || 0)),
        };
      }

      return {
        ...item,
        amount: -Math.abs(Number(requestRow.amount || 0)),
        balanceBefore: requestRow.balanceBefore,
        balanceAfter: requestRow.balanceAfter,
      };
    });
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("vi-VN");
}

function getCurrentQuarter() {
  return Math.floor(new Date(Date.now() + 7 * 3600000).getUTCMonth() / 3) + 1;
}

export default function AdminLedger() {
  const user = getAdminUser();
  const role = String(user?.role || "").toUpperCase();
  const isSuperAdmin = role === "ADMIN";

  const currentYear = new Date(Date.now() + 7 * 3600000).getUTCFullYear();
  const currentQuarter = getCurrentQuarter();

  const [docItems, setDocItems] = useState([]);
  const [docLoading, setDocLoading] = useState(false);
  const [docFilters, setDocFilters] = useState({
    quarter: currentQuarter,
    year: currentYear,
  });
  const [docForm, setDocForm] = useState({
    title: "",
    description: "",
    month: "",
    file: null,
  });

  const [accountingSummary, setAccountingSummary] = useState({
    quarter: currentQuarter,
    year: currentYear,
    items: [],
  });
  const [accountingSummaryLoading, setAccountingSummaryLoading] =
    useState(false);

  const [accountingNotes, setAccountingNotes] = useState([]);
  const [accountingNotesLoading, setAccountingNotesLoading] = useState(false);
  const [noteForm, setNoteForm] = useState({
    title: "",
    content: "",
  });

  const docFileInputRef = useRef(null);

  const [cashItems, setCashItems] = useState([]);
  const [cashAllTimeSummary, setCashAllTimeSummary] = useState(null);
  const [cashSummary, setCashSummary] = useState({
    totalIn: 0,
    totalOut: 0,
    balance: 0,
  });

  const [cashForm, setCashForm] = useState({
    txnDate: "",
    type: "IN",
    category: DEFAULT_CASH_CATEGORY_BY_TYPE.IN,
    amount: "",
    note: "",
    source: "",
  });

  const [cashPeriod, setCashPeriod] = useState({ quarter: currentQuarter, year: currentYear, month: null });
  const [cashFilters, setCashFilters] = useState(() => accountingRange({quarter:currentQuarter,year:currentYear}));

  const [tripItems, setTripItems] = useState([]);
  const tripSort = useTripSort();
  const numericTripColumns = ['totalPrice', 'commissionAmount', 'commissionNetAmount', 'commissionOutputVatAmount',
    'driverVatAmount', 'driverPitAmount', 'totalDeduction', 'driverReceive', 'penaltyAmount'];
  const { column: tripColumn, direction: tripDirection } = tripSort.sort;
  const sortedTripItems = sortTripRows(tripItems, tripColumn && (row => {
    const value = row[tripColumn];
    if (tripColumn === 'eventAt') return tripSortDate(value);
    return numericTripColumns.includes(tripColumn) ? tripSortNumber(value) : value;
  }), tripDirection);
  const [tripLoading, setTripLoading] = useState(false);
  const [tripFilters, setTripFilters] = useState({
    quarter: currentQuarter,
    year: currentYear,
  });

  const [withdrawItems, setWithdrawItems] = useState([]);
  const [withdrawLoading, setWithdrawLoading] = useState(false);
  const [withdrawFilters, setWithdrawFilters] = useState({
    quarter: currentQuarter,
    year: currentYear,
  });

  const [revenueFilters, setRevenueFilters] = useState({
    quarter: currentQuarter,
    year: currentYear,
  });

  const [revenueReport, setRevenueReport] = useState({
    revenue: {
      commission: 0,
      penalty: 0,
      total: 0,
    },
    expense: {
      total: 0,
      byCategory: {},
    },
    profit: {
      amount: 0,
    },
    meta: {
      totalCompletedTrips: 0,
      totalTripValue: 0,
      totalPenalties: 0,
    },
  });

  const [revenueLoading, setRevenueLoading] = useState(false);

  const [cashLoading, setCashLoading] = useState(false);
  const [walletItems, setWalletItems] = useState([]);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletFilters, setWalletFilters] = useState({
    quarter: currentQuarter,
    year: currentYear,
  });
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).has("commissionDay") ? 11 : 0);

  const [snackbar, setSnackbar] = useState({
    open: false,
    severity: "success",
    message: "",
  });

  const [exportMode, setExportMode] = useState("quarter");
  const [exportMonth, setExportMonth] = useState(new Date(Date.now() + 7 * 3600000).getUTCMonth() + 1);
  const exportVersion = useRef(0);
  const [exportQuarter, setExportQuarter] = useState(currentQuarter);
  const [exportYear, setExportYear] = useState(currentYear);
  const [exportPreview, setExportPreview] = useState(null);
  const [exportPreviewLoading, setExportPreviewLoading] = useState(false);
  const [exportPreviewError, setExportPreviewError] = useState("");

  const [exportZipLoading, setExportZipLoading] = useState(false);

  const walletItemsForAccounting = useMemo(() => {
    return transformWalletItemsForAccounting(walletItems).map(
      normalizeWalletRow,
    );
  }, [walletItems]);

  const showSnackbar = useCallback((severity, message) => {
    setSnackbar({
      open: true,
      severity,
      message,
    });
  }, []);

  const closeSnackbar = () => {
    setSnackbar((prev) => ({ ...prev, open: false }));
  };

  const loadCashData = useCallback(async () => {
    try {
      setCashLoading(true);
      setCashAllTimeSummary(null);

      const [listRes, summaryRes, allTimeSummaryRes] = await Promise.all([
        fetchCompanyCashTransactions(cashFilters),
        fetchCompanyCashSummary(cashFilters),
        fetchCompanyCashSummary(),
      ]);

      setCashItems(listRes.items || []);
      setCashAllTimeSummary(allTimeSummaryRes);
      setCashSummary(summaryRes || { totalIn: 0, totalOut: 0, balance: 0 });
    } catch (error) {
      console.error("cash load error:", error);
      showSnackbar(
        "error",
        error.message || "Không thể tải dữ liệu thu chi công ty.",
      );
    } finally {
      setCashLoading(false);
    }
  }, [cashFilters, showSnackbar]);

  const loadAccountingDocuments = useCallback(async () => {
    const documentType = DOCUMENT_TYPE_BY_TAB[tab];

    if (!documentType) {
      setDocItems([]);
      return;
    }

    try {
      setDocLoading(true);

      const res = await fetchAccountingDocuments({
        documentType,
        quarter: docFilters.quarter,
        month: docFilters.month,
        year: docFilters.year,
      });

      setDocItems(res.items || []);
    } catch (error) {
      console.error("loadAccountingDocuments error:", error);
      showSnackbar(
        "error",
        error.message || "Không thể tải danh sách tài liệu kế toán.",
      );
      setDocItems([]);
    } finally {
      setDocLoading(false);
    }
  }, [tab, docFilters, showSnackbar]);

  const loadAccountingSummary = useCallback(async () => {
    try {
      setAccountingSummaryLoading(true);

      const res = await fetchAccountingSummary({
        quarter: docFilters.quarter,
        month: docFilters.month,
        year: docFilters.year,
      });

      setAccountingSummary(
        res.summary || {
          quarter: docFilters.quarter,
          year: docFilters.year,
          items: [],
        },
      );
    } catch (error) {
      console.error("loadAccountingSummary error:", error);
      showSnackbar(
        "error",
        error.message || "Không thể tải summary ghi chú kế toán.",
      );
      setAccountingSummary({
        quarter: docFilters.quarter,
        month: docFilters.month,
        year: docFilters.year,
        items: [],
      });
    } finally {
      setAccountingSummaryLoading(false);
    }
  }, [docFilters, showSnackbar]);

  const loadAccountingNotes = useCallback(async () => {
    try {
      setAccountingNotesLoading(true);

      const res = await fetchAccountingNotes({
        quarter: docFilters.quarter,
        month: docFilters.month,
        year: docFilters.year,
      });

      setAccountingNotes(Array.isArray(res.items) ? res.items : []);
    } catch (error) {
      console.error("loadAccountingNotes error:", error);
      showSnackbar("error", error.message || "Không thể tải ghi chú kế toán.");
      setAccountingNotes([]);
    } finally {
      setAccountingNotesLoading(false);
    }
  }, [docFilters, showSnackbar]);

  const handleCreateAccountingNote = async () => {
    try {
      if (!noteForm.title.trim()) {
        showSnackbar("error", "Vui lòng nhập tiêu đề ghi chú.");
        return;
      }

      if (!noteForm.content.trim()) {
        showSnackbar("error", "Vui lòng nhập nội dung ghi chú.");
        return;
      }

      await createAccountingNote({
        title: noteForm.title.trim(),
        content: noteForm.content.trim(),
        quarter: docFilters.quarter,
        month: docFilters.month,
        year: docFilters.year,
      });

      setNoteForm({
        title: "",
        content: "",
      });

      showSnackbar("success", "Đã thêm ghi chú kế toán.");
      loadAccountingNotes();
    } catch (error) {
      console.error("handleCreateAccountingNote error:", error);
      showSnackbar("error", error.message || "Không thể thêm ghi chú kế toán.");
    }
  };

  const handleDeleteAccountingNote = async (id) => {
    try {
      await deleteAccountingNote(id);
      showSnackbar("success", "Đã xoá ghi chú kế toán.");
      loadAccountingNotes();
    } catch (error) {
      console.error("handleDeleteAccountingNote error:", error);
      showSnackbar("error", error.message || "Không thể xoá ghi chú kế toán.");
    }
  };

  const handleExportAccountingNotesCsv = async () => {
    try {
      await exportAccountingNotesCsv({
        quarter: docFilters.quarter,
        month: docFilters.month,
        year: docFilters.year,
      });

      showSnackbar("success", "Đã export CSV ghi chú kế toán.");
    } catch (error) {
      console.error("handleExportAccountingNotesCsv error:", error);
      showSnackbar(
        "error",
        error.message || "Không thể export CSV ghi chú kế toán.",
      );
    }
  };

  const loadWalletData = useCallback(async () => {
    try {
      setWalletLoading(true);

      const { fromDate, toDate } = accountingRange(walletFilters);

      const res = await fetchAllAccountingPages(fetchLedgerTransactions, {
        dateFrom: fromDate,
        dateTo: toDate,
        page: 1,
        pageSize: 100,
        type: "ALL",
      });

      setWalletItems(res.items || []);
    } catch (error) {
      console.error("loadWalletData error:", error);
      showSnackbar(
        "error",
        error.message || "Không thể tải dữ liệu ví tài xế.",
      );
      setWalletItems([]);
    } finally {
      setWalletLoading(false);
    }
  }, [walletFilters, showSnackbar]);

  const loadTripData = useCallback(async () => {
    if (!isSuperAdmin) return;

    try {
      setTripLoading(true);

      const data = await fetchTripAccountingRows(tripFilters);

      setTripItems(data.items || []);
    } catch (e) {
      console.error("loadTripData error:", e);
    } finally {
      setTripLoading(false);
    }
  }, [isSuperAdmin, tripFilters]);

  const loadWithdrawData = useCallback(async () => {
    if (!isSuperAdmin) return;

    try {
      setWithdrawLoading(true);

      const { fromDate, toDate } = accountingRange(withdrawFilters);

      const data = await fetchAllAccountingPages(fetchWithdrawRequests, {
        fromDate,
        toDate,
        page: 1,
        pageSize: 100,
        status: "ALL",
      });

      setWithdrawItems(data.items || []);
    } catch (error) {
      console.error("loadWithdrawData error:", error);
      showSnackbar(
        "error",
        error.message || "Không thể tải dữ liệu tài xế rút ví.",
      );
      setWithdrawItems([]);
    } finally {
      setWithdrawLoading(false);
    }
  }, [isSuperAdmin, withdrawFilters, showSnackbar]);

  const loadRevenueReport = useCallback(async () => {
    try {
      setRevenueLoading(true);

      const res = await fetchRevenueReport({
        quarter: revenueFilters.quarter,
        month: revenueFilters.month,
        year: revenueFilters.year,
      });

      setRevenueReport(
        res?.data || {
          revenue: {
            commission: 0,
            penalty: 0,
            total: 0,
          },
          expense: {
            total: 0,
            byCategory: {},
          },
          profit: {
            amount: 0,
          },
          meta: {
            totalCompletedTrips: 0,
            totalTripValue: 0,
            totalPenalties: 0,
          },
        },
      );
    } catch (error) {
      console.error("loadRevenueReport error:", error);
      showSnackbar(
        "error",
        error.message || "Không thể tải báo cáo doanh thu / lợi nhuận.",
      );

      setRevenueReport({
        revenue: {
          commission: 0,
          penalty: 0,
          total: 0,
        },
        expense: {
          total: 0,
          byCategory: {},
        },
        profit: {
          amount: 0,
        },
        meta: {
          totalCompletedTrips: 0,
          totalTripValue: 0,
          totalPenalties: 0,
        },
      });
    } finally {
      setRevenueLoading(false);
    }
  }, [revenueFilters, showSnackbar]);

  const handleExportWalletCsv = () => {
    const rows = [
      [
        "Ngày giờ",
        "Mã giao dịch",
        "Tài xế",
        "SĐT",
        "Loại giao dịch",
        "Số tiền",
        "Số dư trước",
        "Số dư sau",
        "Mã chuyến",
        "Liên quan",
        "Ghi chú",
      ],
      ...walletItemsForAccounting.map((row) => [
        new Date(row.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }),
        row.id,
        row.driverName,
        row.phone,
        row.typeLabel,
        row.displayAmount,
        row.balanceBefore,
        row.balanceAfter,
        row.tripId,
        row.relatedRef,
        row.note,
      ]),
    ];

    downloadCsv(
      `vi_tai_xe_${walletFilters.month ? `T${walletFilters.month}` : `Q${walletFilters.quarter}`}_${walletFilters.year}.csv`,
      rows,
    );
  };

  const handleCreateDocument = async () => {
    const documentType = DOCUMENT_TYPE_BY_TAB[tab];

    if (!documentType) {
      showSnackbar("error", "Tab hiện tại chưa hỗ trợ tạo tài liệu.");
      return;
    }

    if (!docForm.title.trim()) {
      showSnackbar("error", "Vui lòng nhập tiêu đề tài liệu.");
      return;
    }

    if (!docForm.file) {
      showSnackbar("error", "Vui lòng chọn file upload.");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("documentType", documentType);
      formData.append("title", docForm.title.trim());
      formData.append("description", docForm.description.trim());
      formData.append("quarter", String(docFilters.quarter));
      formData.append("year", String(docFilters.year));

      if (docFilters.month || docForm.month) {
        formData.append("month", String(docFilters.month || docForm.month));
      }

      formData.append("file", docForm.file);

      await createAccountingDocument(formData);

      showSnackbar("success", "Đã upload tài liệu kế toán.");

      setDocForm({
        title: "",
        description: "",
        month: "",
        file: null,
      });

      if (docFileInputRef.current) {
        docFileInputRef.current.value = "";
      }

      await loadAccountingDocuments();
    } catch (error) {
      console.error("handleCreateDocument error:", error);
      showSnackbar("error", error.message || "Lỗi upload tài liệu kế toán.");

      if (docFileInputRef.current) {
        docFileInputRef.current.value = "";
      }

      setDocForm((prev) => ({
        ...prev,
        file: null,
      }));
    }
  };

  const handleDeleteDocument = async (id) => {
    if (!window.confirm("Xoá tài liệu này?")) return;

    try {
      await deleteAccountingDocument(id);
      showSnackbar("success", "Đã xoá tài liệu.");
      await loadAccountingDocuments();
    } catch (error) {
      console.error("handleDeleteDocument error:", error);
      showSnackbar("error", error.message || "Không thể xoá tài liệu.");
    }
  };

  useEffect(() => {
    exportVersion.current += 1;
    setExportPreview(null);
    setExportPreviewError("");
  }, [exportMode, exportMonth, exportQuarter, exportYear]);

  const handlePreviewAccountingExport = useCallback(async () => {
    const version = ++exportVersion.current;
    try {
      setExportPreviewLoading(true);
      setExportPreviewError("");

      const data = await fetchAccountingExportPreview({
        ...(exportMode === "month" ? { month: exportMonth } : { quarter: exportQuarter }),
        year: exportYear,
      });

      if (version === exportVersion.current) setExportPreview(data?.data || null);
    } catch (err) {
      if (version !== exportVersion.current) return;
      setExportPreview(null);
      setExportPreviewError(
        err?.message || "Không thể tải dữ liệu xem trước export.",
      );
    } finally {
      setExportPreviewLoading(false);
    }
  }, [exportQuarter, exportYear, exportMonth, exportMode]);

  const handleExportAccountingZip = useCallback(async (format = "pdf") => {
    try {
      setExportZipLoading(true);
      setExportPreviewError("");

      await exportAccountingZip({
        format,
        ...(exportMode === "month" ? { month: exportMonth } : { quarter: exportQuarter }),
        year: exportYear,
      });

      setSnackbar({
        open: true,
        severity: "success",
        message: "Đang tải file ZIP kế toán...",
      });
    } catch (err) {
      setExportPreviewError(err?.message || "Không thể export file ZIP.");
      setSnackbar({
        open: true,
        severity: "error",
        message: err?.message || "Không thể export file ZIP.",
      });
    } finally {
      setExportZipLoading(false);
    }
  }, [exportQuarter, exportYear, exportMonth, exportMode, setSnackbar]);

  useEffect(() => {
    loadCashData();
  }, [loadCashData]);

  useEffect(() => {
    if (tab === 10) {
      loadAccountingSummary();
      loadAccountingNotes();
      return;
    }

    const documentType = DOCUMENT_TYPE_BY_TAB[tab];
    if (!documentType) return;

    loadAccountingDocuments();
  }, [
    tab,
    loadAccountingDocuments,
    loadAccountingSummary,
    loadAccountingNotes,
  ]);

  useEffect(() => {
    if (tab !== 4) return;
    loadWalletData();
  }, [tab, loadWalletData]);

  useEffect(() => {
    if (tab === 5) {
      loadTripData();
    }
  }, [tab, loadTripData]);

  useEffect(() => {
    if (tab === 6) {
      loadWithdrawData();
    }
  }, [tab, loadWithdrawData]);

  useEffect(() => {
    if (tab === 9) {
      loadRevenueReport();
    }
  }, [tab, loadRevenueReport]);

  useEffect(() => {
    initializeAdminSocketBridge();

    let timeoutId = null;

    const handleRealtimeLedgerChanged = () => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }

      timeoutId = window.setTimeout(() => {
        if (tab === 3) {
          loadCashData();
        }

        if (tab === 4) {
          loadWalletData();
        }

        if (tab === 5) {
          loadTripData();
        }

        if (tab === 6) {
          loadWithdrawData();
        }

        if (tab === 9) {
          loadRevenueReport();
        }

        if (tab === 10) {
          loadAccountingSummary();
          loadAccountingNotes();
        }
      }, 150);
    };

    window.addEventListener(
      "admin:dashboard_changed",
      handleRealtimeLedgerChanged,
    );

    return () => {
      if (timeoutId) {
        window.clearTimeout(timeoutId);
      }

      window.removeEventListener(
        "admin:dashboard_changed",
        handleRealtimeLedgerChanged,
      );
    };
  }, [
    tab,
    loadCashData,
    loadWalletData,
    loadTripData,
    loadWithdrawData,
    loadRevenueReport,
    loadAccountingSummary,
    loadAccountingNotes,
  ]);

  const handleCreateCash = async () => {
    try {
      if (!cashForm.txnDate || !cashForm.amount) {
        showSnackbar("error", "Thiếu dữ liệu.");
        return;
      }

      await createCompanyCashTransaction({
        ...cashForm,
        amount: Number(cashForm.amount),
      });

      showSnackbar("success", "Đã thêm thu/chi.");

      setCashForm({
        txnDate: "",
        type: "IN",
        category: DEFAULT_CASH_CATEGORY_BY_TYPE.IN,
        amount: "",
        note: "",
        source: "",
      });

      await loadCashData();
    } catch (error) {
      console.error("create cash error:", error);
      showSnackbar("error", error.message || "Không thể thêm thu chi.");
    }
  };

  const handleDeleteCash = async (id) => {
    if (!window.confirm("Xoá dòng này?")) return;

    try {
      await deleteCompanyCashTransaction(id);
      showSnackbar("success", "Đã xoá.");
      await loadCashData();
    } catch (error) {
      console.error("delete cash error:", error);
      showSnackbar("error", error.message || "Không thể xoá dòng thu chi.");
    }
  };

  const handleExportCash = () => {
    const rows = [
      [
        "Ngày",
        "Loại",
        "Nhóm",
        "Số tiền",
        "Nguồn",
        "Ghi chú",
        "Mã nguồn",
        "Người tạo",
      ],
      ...cashItems.map((row) => [
        new Date(row.txnDate).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }),
        row.type === "IN" ? "Thu" : "Chi",
        CATEGORY_OPTIONS.find((item) => item.value === row.category)?.label ||
          row.category ||
          "-",
        row.amount,
        row.source || "-",
        row.note || "-",
        row.referenceCode || "-",
        row.createdByUsername || "-",
      ]),
    ];

    downloadCsv(buildCashExportFilename(cashFilters), rows);
  };

  function handleExportTripCsv() {
    if (!tripItems || tripItems.length === 0) {
      alert("Không có dữ liệu để export.");
      return;
    }

    const headers = [
      "Loại dòng",
      "Mã chuyến",
      "Ngày giờ",
      "Tài xế",
      "SĐT",
      "Loại xe",
      "Chiều",
      "Giá chuyến",
      "Phí môi giới đã thu (đã gồm VAT)",
      "Doanh thu phí chưa VAT",
      "VAT đầu ra phí môi giới",
      "VAT tài xế",
      "PIT tài xế",
      "Tổng khấu trừ",
      "Tài xế nhận",
      "Phạt huỷ",
      "Ghi chú",
    ];

    const rows = tripItems.map((row) => [
      row.rowTypeLabel || "",
      row.tripId || "",
      row.eventAt ? new Date(row.eventAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "",
      row.driverName || "",
      row.driverPhone || "",
      row.carTypeLabel || "",
      row.directionLabel || "",

      row.totalPrice != null ? row.totalPrice : "",
      row.commissionAmount != null ? row.commissionAmount : "",
      row.commissionNetAmount != null ? row.commissionNetAmount : "",
      row.commissionOutputVatAmount != null ? row.commissionOutputVatAmount : "",
      row.driverVatAmount != null ? row.driverVatAmount : "",
      row.driverPitAmount != null ? row.driverPitAmount : "",
      row.totalDeduction != null ? row.totalDeduction : "",
      row.driverReceive != null ? row.driverReceive : "",

      row.penaltyAmount != null ? row.penaltyAmount : "",
      row.note || "",
    ]);

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) =>
          r
            .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
            .join(","),
        )
        .join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);

    const fileName = `chuyen_di_${tripFilters.month ? `T${tripFilters.month}` : `Q${tripFilters.quarter}`}_${tripFilters.year}.csv`;

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handlePrintTripAccountingPdf() {
    const completedItems = tripItems.filter(
      (item) => item.totalPrice != null && item.driverReceive != null,
    );

    if (completedItems.length === 0) {
      alert("Không có chuyến hoàn thành để tạo bảng kê.");
      return;
    }

    const popup = window.open("", "_blank");
    if (!popup) {
      alert("Trình duyệt đang chặn cửa sổ in. Hãy cho phép pop-up rồi thử lại.");
      return;
    }

    const money = new Intl.NumberFormat("vi-VN", {
      maximumFractionDigits: 0,
    });
    const formatMoney = (value) => money.format(Number(value || 0));
    const escapeHtml = (value) =>
      String(value ?? "").replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char]);

    const byDriver = new Map();
    for (const item of completedItems) {
      const driverName = item.driverName || "Chưa có tên";
      const driverPhone = item.driverPhone || "";
      const key = `${driverName}::${driverPhone}`;
      const current = byDriver.get(key) || {
        driverName,
        driverPhone,
        tripCount: 0,
        totalPrice: 0,
        commissionAmount: 0,
        driverVatAmount: 0,
        driverPitAmount: 0,
        totalDeduction: 0,
        driverReceive: 0,
      };
      current.tripCount += 1;
      current.totalPrice += Number(item.totalPrice || 0);
      current.commissionAmount += Number(item.commissionAmount || 0);
      current.driverVatAmount += Number(item.driverVatAmount || 0);
      current.driverPitAmount += Number(item.driverPitAmount || 0);
      current.totalDeduction += Number(item.totalDeduction || 0);
      current.driverReceive += Number(item.driverReceive || 0);
      byDriver.set(key, current);
    }

    const driverRows = [...byDriver.values()].sort((a, b) =>
      a.driverName.localeCompare(b.driverName, "vi"),
    );
    const summaryTotal = driverRows.reduce(
      (total, driver) => {
        total.tripCount += driver.tripCount;
        total.totalPrice += driver.totalPrice;
        total.commissionAmount += driver.commissionAmount;
        total.driverVatAmount += driver.driverVatAmount;
        total.driverPitAmount += driver.driverPitAmount;
        total.totalDeduction += driver.totalDeduction;
        total.driverReceive += driver.driverReceive;
        return total;
      },
      {
        tripCount: 0,
        totalPrice: 0,
        commissionAmount: 0,
        driverVatAmount: 0,
        driverPitAmount: 0,
        totalDeduction: 0,
        driverReceive: 0,
      },
    );
    const renderMoneyCell = (value) => `<td class="number">${formatMoney(value)}</td>`;
    const summaryHtml = driverRows
      .map(
        (driver, index) => `<tr>
          <td class="number">${index + 1}</td>
          <td>${escapeHtml(driver.driverName)}</td>
          <td>${escapeHtml(driver.driverPhone || "—")}</td>
          <td class="number">${driver.tripCount}</td>
          ${renderMoneyCell(driver.totalPrice)}
          ${renderMoneyCell(driver.commissionAmount)}
          ${renderMoneyCell(driver.driverVatAmount)}
          ${renderMoneyCell(driver.driverPitAmount)}
          ${renderMoneyCell(driver.totalDeduction)}
          ${renderMoneyCell(driver.driverReceive)}
        </tr>`,
      )
      .join("");
    const detailHtml = completedItems
      .map(
        (item, index) => `<tr>
          <td class="number">${index + 1}</td>
          <td>${escapeHtml(item.eventAt ? new Date(item.eventAt).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }) : "")}</td>
          <td>${escapeHtml(item.tripId || "")}</td>
          <td>${escapeHtml(item.driverName || "Chưa có tên")}<br><small>${escapeHtml(item.driverPhone || "—")}</small></td>
          ${renderMoneyCell(item.totalPrice)}
          ${renderMoneyCell(item.commissionAmount)}
          ${renderMoneyCell(item.driverVatAmount)}
          ${renderMoneyCell(item.driverPitAmount)}
          ${renderMoneyCell(item.totalDeduction)}
          ${renderMoneyCell(item.driverReceive)}
        </tr>`,
      )
      .join("");

    const title = `Bang_ke_tai_xe_${tripFilters.month ? `T${tripFilters.month}` : `Q${tripFilters.quarter}`}_${tripFilters.year}`;
    const html = `<!doctype html>
      <html lang="vi">
        <head>
          <meta charset="utf-8" />
          <title>${title}</title>
          <style>
            @page { size: A3 landscape; margin: 10mm; }
            * { box-sizing: border-box; }
            body { font: 11px Arial, sans-serif; color: #172033; }
            h1 { font-size: 17px; margin: 0 0 5px; }
            h2 { font-size: 12px; margin: 18px 0 7px; }
            p { margin: 3px 0; }
            .muted { color: #526075; }
            table { border-collapse: collapse; width: 100%; table-layout: fixed; }
            th, td { border: 1px solid #9aa5b1; padding: 4px 5px; vertical-align: top; overflow-wrap: anywhere; }
            th { background: #eaf0f6; text-align: left; }
            .number { text-align: right; white-space: nowrap; }
            tfoot { display: table-row-group; font-weight: bold; background: #f3f6f9; }
            thead { display: table-header-group; }
            tr { break-inside: avoid; }
            small { font-size: 10px; color: #526075; }
            @media screen { body { margin: 16px; } }
          </style>
        </head>
        <body>
          <h1>BẢNG KÊ CHUYẾN, KHẤU TRỪ VÀ THỰC NHẬN THEO TÀI XẾ</h1>
          <p><b>Kỳ:</b> ${accountingPeriodLabel(tripFilters)} | Đơn vị tiền: VND | Khổ A3 ngang</p>
          <p class="muted">Bảng kê nội bộ dựa trên các chuyến hoàn thành; không phải bảng lương. Khách thanh toán trực tiếp cho tài xế, nên cột thực nhận là số theo dữ liệu chuyến, không phải khoản lương công ty chi. Hồ sơ hiện có tên và số điện thoại; chưa có mã số thuế/CCCD trong bảng này.</p>
          <h2>Tổng hợp theo tài xế</h2>
          <table>
            <thead><tr>
              <th style="width:4%">STT</th><th>Tài xế</th><th>Số điện thoại</th><th>Số chuyến</th>
              <th>Giá trị chuyến</th><th>Phí môi giới (đã gồm VAT)</th>
              <th>VAT tài xế</th><th>Thuế TNCN tài xế</th><th>Tổng khấu trừ</th><th>Thực nhận</th>
            </tr></thead>
            <tbody>${summaryHtml}</tbody>
            <tfoot><tr>
              <td colspan="3">Tổng cộng</td><td class="number">${summaryTotal.tripCount}</td>
              ${renderMoneyCell(summaryTotal.totalPrice)}
              ${renderMoneyCell(summaryTotal.commissionAmount)}
              ${renderMoneyCell(summaryTotal.driverVatAmount)}
              ${renderMoneyCell(summaryTotal.driverPitAmount)}
              ${renderMoneyCell(summaryTotal.totalDeduction)}
              ${renderMoneyCell(summaryTotal.driverReceive)}
            </tr></tfoot>
          </table>
          <h2>Chi tiết từng chuyến</h2>
          <table>
            <thead><tr>
              <th style="width:4%">STT</th><th>Ngày</th><th>Mã chuyến</th><th>Tài xế / SĐT</th><th>Giá trị chuyến</th>
              <th>Phí môi giới (đã gồm VAT)</th><th>VAT tài xế</th><th>Thuế TNCN tài xế</th>
              <th>Tổng khấu trừ</th><th>Thực nhận</th>
            </tr></thead>
            <tbody>${detailHtml}</tbody>
            <tfoot><tr>
              <td colspan="4">Tổng ${summaryTotal.tripCount} chuyến hoàn thành</td>
              ${renderMoneyCell(summaryTotal.totalPrice)}
              ${renderMoneyCell(summaryTotal.commissionAmount)}
              ${renderMoneyCell(summaryTotal.driverVatAmount)}
              ${renderMoneyCell(summaryTotal.driverPitAmount)}
              ${renderMoneyCell(summaryTotal.totalDeduction)}
              ${renderMoneyCell(summaryTotal.driverReceive)}
            </tr></tfoot>
          </table>
          <p class="muted">Chỉ gồm chuyến hoàn thành. Các khoản phạt hủy và đối soát ví được xem ở file PDF chi tiết trong gói kế toán.</p>
          <script>window.addEventListener("load", () => setTimeout(() => window.print(), 250));</script>
        </body>
      </html>`;

    popup.document.open();
    popup.document.write(html);
    popup.document.close();
    popup.focus();
  }

  function handleExportWithdrawCsv() {
    if (!withdrawItems || withdrawItems.length === 0) {
      alert("Không có dữ liệu để export.");
      return;
    }

    const headers = [
      "Mã yêu cầu",
      "Ngày tạo",
      "Tài xế",
      "SĐT",
      "Ngân hàng",
      "Số tài khoản",
      "Chủ tài khoản",
      "Số tiền",
      "Trạng thái",
      "Ngày duyệt",
      "Ngày chuyển",
      "Lý do từ chối",
    ];

    const rows = withdrawItems.map((row) => [
      row.id || "",
      row.createdAt ? new Date(row.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "",
      row.driverProfile?.fullName ||
        row.driverProfile?.user?.displayName ||
        row.driverProfile?.user?.phones?.[0]?.e164 ||
        "-",
      row.driverProfile?.user?.phones?.[0]?.e164 || "",
      row.bankAccount?.bankName || "",
      row.bankAccount?.accountNumber || "",
      row.bankAccount?.accountHolderName || "",
      row.amount != null ? row.amount : "",
      row.status || "",
      row.approvedAt ? new Date(row.approvedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "",
      row.paidAt ? new Date(row.paidAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" }) : "",
      row.rejectReason || "",
    ]);

    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) =>
          r
            .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
            .join(","),
        )
        .join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const fileName = `tai_xe_rut_vi_${withdrawFilters.month ? `T${withdrawFilters.month}` : `Q${withdrawFilters.quarter}`}_${withdrawFilters.year}.csv`;

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handleExportRevenueReportCsv() {
    const expenseEntries = Object.entries(
      revenueReport?.expense?.byCategory || {},
    );

    const rows = [
      ["Nhóm", "Hạng mục", "Giá trị"],

      [
        "DOANH_THU",
        "Doanh thu phí môi giới chưa VAT",
        revenueReport?.revenue?.commission || 0,
      ],
      [
        "VAT_DAU_RA",
        "VAT đầu ra nằm trong phí môi giới",
        revenueReport?.revenue?.commissionOutputVat || 0,
      ],
      [
        "THAM_CHIEU",
        "Tổng phí môi giới đã thu (đã gồm VAT)",
        revenueReport?.revenue?.commissionGross || 0,
      ],
      [
        "DOANH_THU",
        "Doanh thu phạt huỷ chuyến",
        revenueReport?.revenue?.penalty || 0,
      ],
      ["DOANH_THU_TAI_CHINH", "Lãi tiền gửi ngân hàng", revenueReport?.revenue?.bankInterest || 0],
      ["DOANH_THU", "Tổng doanh thu", revenueReport?.revenue?.total || 0],

      ["", "", ""],

      ...(expenseEntries.length > 0
        ? expenseEntries.map(([key, value]) => [
            "CHI_PHI",
            CATEGORY_OPTIONS.find((item) => item.value === key)?.label || key,
            value || 0,
          ])
        : [["CHI_PHI", "Chưa có chi phí nào trong kỳ này", 0]]),

      ["CHI_PHI", "Tổng chi phí", revenueReport?.expense?.total || 0],

      ["", "", ""],

      ["LOI_NHUAN", "Lợi nhuận tạm tính", revenueReport?.profit?.amount || 0],

      ["", "", ""],

      [
        "THAM_CHIEU",
        "Tổng giá trị chuyến hoàn thành",
        revenueReport?.meta?.totalTripValue || 0,
      ],
      [
        "THAM_CHIEU",
        "Số chuyến hoàn thành",
        revenueReport?.meta?.totalCompletedTrips || 0,
      ],
      [
        "THAM_CHIEU",
        "Số lượt phạt huỷ chuyến",
        revenueReport?.meta?.totalPenalties || 0,
      ],
    ];

    downloadCsv(buildRevenueReportExportFilename(revenueFilters), rows);
  }

  if (!isSuperAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return (
    <Box>
      <Stack spacing={3}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={1.5}
          alignItems={{ xs: "flex-start", md: "center" }}
          justifyContent="space-between"
        >
          <Box>
            <Stack
              direction="row"
              spacing={1.2}
              alignItems="center"
              sx={{ mb: 0.5 }}
            >
              <MenuBookIcon color="primary" />
              <Typography variant="h4" sx={{ fontWeight: 800 }}>
                Sổ Sách
              </Typography>
            </Stack>

            <Typography variant="body1" color="text.secondary">
              Xem tổng quan số liệu và quản lý thu chi công ty ngay trên một màn
              hình.
            </Typography>
          </Box>

          <Chip
            label="Quyền: ADMIN"
            color="success"
            variant="outlined"
            sx={{ fontWeight: 700 }}
          />
        </Stack>
        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: 3,
            border: "1px solid",
            borderColor: "divider",
          }}
        >
          <Stack spacing={2.5}>
            <Tabs
              value={tab}
              onChange={(e, v) => setTab(v)}
              variant="scrollable"
              allowScrollButtonsMobile
            >
              {TAB_LIST.map((t, idx) => (
                <Tab key={t.value ?? idx} value={t.value ?? idx} label={t.label} />
              ))}
            </Tabs>

            {tab !== 11 && tab !== 12 && <Stack direction="row" spacing={1} alignItems="center">
              <AccountingPdfButton dateRange={tab === 3 ? cashFilters : undefined} period={tab === 3 ? { ...cashPeriod } : tab === 4 ? walletFilters : tab === 5 ? tripFilters : tab === 6 ? withdrawFilters : tab === 9 ? revenueFilters : docFilters}
                reportType={tab === 3 ? "cash" : tab === 4 ? "wallet" : tab === 5 ? "trips" : tab === 6 ? "withdraw" : tab === 9 ? "revenue" : tab === 10 ? "notes" : "documents"} documentType={DOCUMENT_TYPE_BY_TAB[tab]} />
            </Stack>}
            {tab === 12 ? <CommissionDetails /> : tab === 10 ? (
              <>
                <Typography variant="h5" sx={{ fontWeight: 800 }}>
                  Ghi Chú
                </Typography>

                <Card>
                  <CardContent>
                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={2}
                      alignItems={{ xs: "stretch", md: "center" }}
                      flexWrap="wrap"
                    >
                      <Stack
                        direction={{ xs: "column", md: "row" }}
                        spacing={2}
                        alignItems={{ xs: "stretch", md: "center" }}
                        flexWrap="wrap"
                      >
                        <AccountingPeriodFilter value={docFilters} onChange={setDocFilters} />

                        <Button
                          variant="contained"
                          onClick={() => {
                            loadAccountingSummary();
                            loadAccountingNotes();
                          }}
                        >
                          Lọc
                        </Button>


                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent>
                    <Stack spacing={1}>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        Tóm tắt kế toán {accountingPeriodLabel(docFilters)}
                      </Typography>

                      <Typography variant="body2" color="text.secondary">
                        Các dòng dưới đây được tổng hợp tự động từ dữ liệu thật
                        trong hệ thống để gửi kế toán.
                      </Typography>
                    </Stack>
                  </CardContent>
                </Card>

                <Paper sx={{ overflowX: "auto" }}>
                  {accountingSummaryLoading ? (
                    <Stack
                      spacing={1.5}
                      alignItems="center"
                      justifyContent="center"
                      sx={{ py: 4 }}
                    >
                      <CircularProgress />
                      <Typography color="text.secondary">
                        Đang tải summary ghi chú kế toán...
                      </Typography>
                    </Stack>
                  ) : (
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Hạng mục</TableCell>
                          <TableCell align="right">Giá trị</TableCell>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {(accountingSummary.items || []).length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={2} align="center">
                              Chưa có dữ liệu summary cho kỳ này.
                            </TableCell>
                          </TableRow>
                        ) : (
                          accountingSummary.items.map((row) => (
                            <TableRow key={row.key}>
                              <TableCell>{row.label}</TableCell>
                              <TableCell align="right">
                                {formatNumber(row.value)}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  )}
                </Paper>

                <Card>
                  <CardContent>
                    <Stack spacing={2}>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        Thêm ghi chú kế toán
                      </Typography>

                      <Typography variant="body2" color="text.secondary">
                        Ghi chú lưu theo quý {docFilters.quarter}/{docFilters.year}; khi lọc tháng sẽ lấy theo ngày tạo.
                      </Typography>

                      <TextField
                        label="Tiêu đề"
                        value={noteForm.title}
                        onChange={(e) =>
                          setNoteForm((prev) => ({
                            ...prev,
                            title: e.target.value,
                          }))
                        }
                        fullWidth
                      />

                      <TextField
                        label="Nội dung ghi chú"
                        value={noteForm.content}
                        onChange={(e) =>
                          setNoteForm((prev) => ({
                            ...prev,
                            content: e.target.value,
                          }))
                        }
                        fullWidth
                        multiline
                        minRows={4}
                      />

                      <Stack direction="row" justifyContent="flex-start">
                        <Button
                          variant="contained"
                          onClick={handleCreateAccountingNote}
                        >
                          Thêm ghi chú
                        </Button>
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>

                <Paper sx={{ overflowX: "auto" }}>
                  {accountingNotesLoading ? (
                    <Stack
                      spacing={1.5}
                      alignItems="center"
                      justifyContent="center"
                      sx={{ py: 4 }}
                    >
                      <CircularProgress />
                      <Typography color="text.secondary">
                        Đang tải ghi chú kế toán...
                      </Typography>
                    </Stack>
                  ) : (
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Tiêu đề</TableCell>
                          <TableCell>Nội dung</TableCell>
                          <TableCell>Người tạo</TableCell>
                          <TableCell>Ngày tạo</TableCell>
                          <TableCell></TableCell>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {accountingNotes.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} align="center">
                              Chưa có ghi chú kế toán nào cho kỳ này.
                            </TableCell>
                          </TableRow>
                        ) : (
                          accountingNotes.map((row) => (
                            <TableRow key={row.id}>
                              <TableCell sx={{ minWidth: 220 }}>
                                {row.title}
                              </TableCell>
                              <TableCell
                                sx={{ minWidth: 360, whiteSpace: "pre-wrap" }}
                              >
                                {row.content}
                              </TableCell>
                              <TableCell>
                                {row.createdByUsername || "-"}
                              </TableCell>
                              <TableCell>
                                {new Date(row.createdAt).toLocaleString(
                                  "vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}
                              </TableCell>
                              <TableCell>
                                <Button
                                  color="error"
                                  onClick={() =>
                                    handleDeleteAccountingNote(row.id)
                                  }
                                >
                                  Xoá
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  )}
                </Paper>

                <Alert severity="info" sx={{ borderRadius: 2 }}>
                  Ghi chú gồm tổng hợp tự động và ghi chú điều hành. Chọn Export Excel hoặc Export PDF để tải bảng kê theo kỳ đã chọn.
                </Alert>
              </>
            ) : tab === 9 ? (
              <>
                <Typography variant="h5" sx={{ fontWeight: 800 }}>
                  Doanh Thu / Lợi Nhuận
                </Typography>

                <Card>
                  <CardContent>
                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={2}
                      alignItems={{ xs: "stretch", md: "center" }}
                      flexWrap="wrap"
                    >
                      <AccountingPeriodFilter value={revenueFilters} onChange={setRevenueFilters} />

                      <Stack direction="row" spacing={1}>
                        <Button variant="contained" onClick={loadRevenueReport}>
                          Lọc
                        </Button>


                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>

                <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                  <Card sx={{ flex: 1 }}>
                    <CardContent>
                      <Typography color="text.secondary">
                        Tổng doanh thu công ty
                      </Typography>
                      <Typography sx={{ fontWeight: 800, fontSize: 28, mt: 1 }}>
                        {formatNumber(revenueReport.revenue.total)}
                      </Typography>
                    </CardContent>
                  </Card>

                  <Card sx={{ flex: 1 }}>
                    <CardContent>
                      <Typography color="text.secondary">
                        Tổng chi phí công ty
                      </Typography>
                      <Typography
                        sx={{
                          fontWeight: 800,
                          fontSize: 28,
                          mt: 1,
                          color: "error.main",
                        }}
                      >
                        {formatNumber(revenueReport.expense.total)}
                      </Typography>
                    </CardContent>
                  </Card>

                  <Card sx={{ flex: 1 }}>
                    <CardContent>
                      <Typography color="text.secondary">
                        Lợi nhuận tạm tính
                      </Typography>
                      <Typography
                        sx={{
                          fontWeight: 800,
                          fontSize: 28,
                          mt: 1,
                          color:
                            Number(revenueReport.profit.amount || 0) >= 0
                              ? "success.main"
                              : "warning.main",
                        }}
                      >
                        {formatNumber(revenueReport.profit.amount)}
                      </Typography>
                    </CardContent>
                  </Card>
                </Stack>

                <Alert severity="info" sx={{ borderRadius: 2 }}>
                  Báo cáo này chỉ phản ánh doanh thu từ phí môi giới và phạt huỷ
                  chuyến. Khách hàng thanh toán trực tiếp cho tài xế, không đi
                  qua hệ thống.
                </Alert>

                {revenueLoading ? (
                  <Stack
                    spacing={1.5}
                    alignItems="center"
                    justifyContent="center"
                    sx={{ py: 4 }}
                  >
                    <CircularProgress />
                    <Typography color="text.secondary">
                      Đang tải báo cáo doanh thu / lợi nhuận...
                    </Typography>
                  </Stack>
                ) : (
                  <>
                    <Paper sx={{ overflowX: "auto" }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Hạng mục doanh thu</TableCell>
                            <TableCell align="right">Giá trị</TableCell>
                          </TableRow>
                        </TableHead>

                        <TableBody>
                          <TableRow>
                            <TableCell>Doanh thu phí môi giới chưa VAT</TableCell>
                            <TableCell align="right">
                              {formatNumber(revenueReport.revenue.commission)}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell>VAT đầu ra nằm trong phí môi giới</TableCell>
                            <TableCell align="right">
                              {formatNumber(revenueReport.revenue.commissionOutputVat)}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell>Tổng phí môi giới đã thu (đã gồm VAT)</TableCell>
                            <TableCell align="right">
                              {formatNumber(revenueReport.revenue.commissionGross)}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell>Doanh thu phạt huỷ chuyến</TableCell>
                            <TableCell align="right">
                              {formatNumber(revenueReport.revenue.penalty)}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell>Lãi tiền gửi ngân hàng</TableCell>
                            <TableCell align="right">
                              {formatNumber(revenueReport.revenue.bankInterest)}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell sx={{ fontWeight: 700 }}>
                              Tổng doanh thu
                            </TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700 }}>
                              {formatNumber(revenueReport.revenue.total)}
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Paper>

                    <Paper sx={{ overflowX: "auto" }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Hạng mục chi phí</TableCell>
                            <TableCell align="right">Giá trị</TableCell>
                          </TableRow>
                        </TableHead>

                        <TableBody>
                          {Object.keys(revenueReport.expense.byCategory || {})
                            .length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={2} align="center">
                                Chưa có chi phí nào trong kỳ này.
                              </TableCell>
                            </TableRow>
                          ) : (
                            <>
                              {Object.entries(
                                revenueReport.expense.byCategory || {},
                              ).map(([key, value]) => (
                                <TableRow key={key}>
                                  <TableCell>
                                    {CATEGORY_OPTIONS.find(
                                      (item) => item.value === key,
                                    )?.label || key}
                                  </TableCell>
                                  <TableCell align="right">
                                    {formatNumber(value)}
                                  </TableCell>
                                </TableRow>
                              ))}

                              <TableRow>
                                <TableCell sx={{ fontWeight: 700 }}>
                                  Tổng chi phí
                                </TableCell>
                                <TableCell
                                  align="right"
                                  sx={{ fontWeight: 700 }}
                                >
                                  {formatNumber(revenueReport.expense.total)}
                                </TableCell>
                              </TableRow>
                            </>
                          )}
                        </TableBody>
                      </Table>
                    </Paper>

                    <Paper sx={{ overflowX: "auto" }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Chỉ số tham chiếu</TableCell>
                            <TableCell align="right">Giá trị</TableCell>
                          </TableRow>
                        </TableHead>

                        <TableBody>
                          <TableRow>
                            <TableCell>
                              Tổng giá trị chuyến hoàn thành
                            </TableCell>
                            <TableCell align="right">
                              {formatNumber(revenueReport.meta.totalTripValue)}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell>Số chuyến hoàn thành</TableCell>
                            <TableCell align="right">
                              {formatNumber(
                                revenueReport.meta.totalCompletedTrips,
                              )}
                            </TableCell>
                          </TableRow>

                          <TableRow>
                            <TableCell>Số lượt phạt huỷ chuyến</TableCell>
                            <TableCell align="right">
                              {formatNumber(revenueReport.meta.totalPenalties)}
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </Paper>
                  </>
                )}
              </>
            ) : DOCUMENT_TYPE_BY_TAB[tab] ? (
              <>
                <Typography variant="h5" sx={{ fontWeight: 800 }}>
                  {DOCUMENT_TAB_META[tab]?.title || "Tài Liệu Kế Toán"}
                </Typography>

                <Card>
                  <CardContent>
                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={2}
                      alignItems={{ xs: "stretch", md: "center" }}
                      flexWrap="wrap"
                    >
                      <AccountingPeriodFilter value={docFilters} onChange={setDocFilters} />

                      <Button
                        variant="contained"
                        onClick={loadAccountingDocuments}
                      >
                        Lọc
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent>
                    <Stack spacing={2}>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {DOCUMENT_TAB_META[tab]?.createTitle ||
                          "Thêm tài liệu kế toán"}
                      </Typography>

                      <Typography variant="body2" color="text.secondary">
                        {DOCUMENT_TAB_META[tab]?.createHint
                          ? DOCUMENT_TAB_META[tab].createHint(
                              docFilters.quarter,
                              docFilters.year,
                            )
                          : `Tài liệu mới sẽ được lưu vào Q${docFilters.quarter}/${docFilters.year}.`}
                      </Typography>

                      <Stack
                        direction={{ xs: "column", md: "row" }}
                        spacing={2}
                        flexWrap="wrap"
                      >
                        <TextField
                          label="Tiêu đề"
                          value={docForm.title}
                          onChange={(e) =>
                            setDocForm((prev) => ({
                              ...prev,
                              title: e.target.value,
                            }))
                          }
                          sx={{ minWidth: 220 }}
                        />

                        <TextField
                          select
                          label="Tháng"
                          value={docFilters.month || docForm.month} disabled={Boolean(docFilters.month)}
                          onChange={(e) =>
                            setDocForm((prev) => ({
                              ...prev,
                              month: e.target.value,
                            }))
                          }
                          sx={{ minWidth: 160 }}
                        >
                          <MenuItem value="">Không chọn</MenuItem>
                          {MONTH_OPTIONS.map((o) => (
                            <MenuItem key={o.value} value={o.value}>
                              {o.label}
                            </MenuItem>
                          ))}
                        </TextField>

                        <TextField
                          label="Mô tả"
                          value={docForm.description}
                          onChange={(e) =>
                            setDocForm((prev) => ({
                              ...prev,
                              description: e.target.value,
                            }))
                          }
                          sx={{ minWidth: 280 }}
                        />
                      </Stack>

                      <Stack
                        direction={{ xs: "column", md: "row" }}
                        spacing={2}
                        alignItems={{ xs: "stretch", md: "center" }}
                        flexWrap="wrap"
                      >
                        <Button variant="outlined" component="label">
                          Chọn file
                          <input
                            ref={docFileInputRef}
                            type="file"
                            hidden
                            onChange={(e) => {
                              const file = e.target.files?.[0] || null;
                              setDocForm((prev) => ({
                                ...prev,
                                file,
                              }));
                            }}
                          />
                        </Button>

                        {docForm.file ? (
                          <Typography variant="body2">
                            Đã chọn: {docForm.file.name}
                          </Typography>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            Chưa chọn file nào.
                          </Typography>
                        )}

                        <Button
                          variant="contained"
                          onClick={handleCreateDocument}
                        >
                          Thêm tài liệu
                        </Button>
                      </Stack>
                    </Stack>
                  </CardContent>
                </Card>

                <Paper sx={{ overflowX: "auto" }}>
                  {docLoading ? (
                    <Stack
                      spacing={1.5}
                      alignItems="center"
                      justifyContent="center"
                      sx={{ py: 4 }}
                    >
                      <CircularProgress />
                      <Typography color="text.secondary">
                        {DOCUMENT_TAB_META[tab]?.loadingText ||
                          "Đang tải danh sách tài liệu kế toán..."}
                      </Typography>
                    </Stack>
                  ) : (
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Tiêu đề</TableCell>
                          <TableCell>Quý/Năm</TableCell>
                          <TableCell>Tháng</TableCell>
                          <TableCell>Tên file</TableCell>
                          <TableCell>Mô tả</TableCell>
                          <TableCell>Người upload</TableCell>
                          <TableCell>Ngày tạo</TableCell>
                          <TableCell></TableCell>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {docItems.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={8} align="center">
                              {DOCUMENT_TAB_META[tab]?.emptyText ||
                                "Chưa có tài liệu kế toán nào."}
                            </TableCell>
                          </TableRow>
                        ) : (
                          docItems.map((row) => (
                            <TableRow key={row.id}>
                              <TableCell>{row.title}</TableCell>
                              <TableCell>
                                Q{row.quarter}/{row.year}
                              </TableCell>
                              <TableCell>{row.month || "-"}</TableCell>
                              <TableCell>{row.fileName || "-"}</TableCell>
                              <TableCell>{row.description || "-"}</TableCell>
                              <TableCell>
                                {row.uploadedByUsername || "-"}
                              </TableCell>
                              <TableCell>
                                {new Date(row.createdAt).toLocaleString(
                                  "vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}
                              </TableCell>
                              <TableCell>
                                <Button
                                  color="error"
                                  onClick={() => handleDeleteDocument(row.id)}
                                >
                                  Xoá
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  )}
                </Paper>
              </>
            ) : tab === 3 ? (
              <>
                <Typography variant="h5" sx={{ fontWeight: 800 }}>
                  Thu Chi Công Ty
                </Typography>

                <Card variant="outlined" sx={{ bgcolor: "action.hover" }}>
                  <CardContent>
                    <Typography sx={{ fontWeight: 800, mb: 1 }}>Lũy kế toàn bộ thu chi đã ghi nhận</Typography>
                    <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                      {[
                        ["Tổng thu", "totalIn", "success.main"],
                        ["Tổng chi", "totalOut", "error.main"],
                        ["Chênh lệch thu − chi", "balance", "text.primary"],
                      ].map(([label, key, color]) => (
                        <Box key={key} sx={{ flex: 1 }}>
                          <Typography variant="body2">{label}</Typography>
                          <Typography sx={{ fontWeight: 800, color }}>
                            {cashAllTimeSummary ? `${formatNumber(cashAllTimeSummary[key])} đ` : cashLoading ? "Đang tải…" : "Chưa tải được"}
                          </Typography>
                        </Box>
                      ))}
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      Từ giao dịch đầu tiên đến giao dịch cuối cùng, không phụ thuộc bộ lọc bên dưới. Chênh lệch là tổng thu trừ tổng chi trong sổ; khi so với ngân hàng cần tính cả số dư đầu kỳ và các khoản tiền mặt.
                    </Typography>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent>
                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={2}
                      alignItems={{ xs: "stretch", md: "center" }}
                    >
                      <AccountingPeriodFilter value={cashPeriod} onChange={value => { setCashPeriod(value); setCashFilters(accountingRange(value)); }} />
                      <TextField
                        type="date"
                        label="Từ ngày"
                        InputLabelProps={{ shrink: true }}
                        value={cashFilters.fromDate}
                        onChange={(e) =>
                          setCashFilters((prev) => ({
                            ...prev,
                            fromDate: e.target.value,
                          }))
                        }
                      />

                      <TextField
                        type="date"
                        label="Đến ngày"
                        InputLabelProps={{ shrink: true }}
                        value={cashFilters.toDate}
                        onChange={(e) =>
                          setCashFilters((prev) => ({
                            ...prev,
                            toDate: e.target.value,
                          }))
                        }
                      />

                      <Button variant="contained" onClick={loadCashData}>
                        Lọc
                      </Button>


                    </Stack>
                  </CardContent>
                </Card>

                <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                  <Card sx={{ flex: 1 }}>
                    <CardContent>
                      <Typography>Tổng thu trong kỳ lọc</Typography>
                      <Typography color="green" sx={{ fontWeight: 700 }}>
                        {formatNumber(cashSummary.totalIn)}
                      </Typography>
                    </CardContent>
                  </Card>

                  <Card sx={{ flex: 1 }}>
                    <CardContent>
                      <Typography>Tổng chi trong kỳ lọc</Typography>
                      <Typography color="red" sx={{ fontWeight: 700 }}>
                        {formatNumber(cashSummary.totalOut)}
                      </Typography>
                    </CardContent>
                  </Card>

                  <Card sx={{ flex: 1 }}>
                    <CardContent>
                      <Typography>Chênh lệch trong kỳ lọc</Typography>
                      <Typography sx={{ fontWeight: 700 }}>
                        {formatNumber(cashSummary.balance)}
                      </Typography>
                    </CardContent>
                  </Card>
                </Stack>

                <Card>
                  <CardContent>
                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={2}
                      flexWrap="wrap"
                    >
                      <TextField
                        type="date"
                        label="Ngày"
                        InputLabelProps={{ shrink: true }}
                        value={cashForm.txnDate}
                        onChange={(e) =>
                          setCashForm((prev) => ({
                            ...prev,
                            txnDate: e.target.value,
                          }))
                        }
                      />

                      <TextField
                        select
                        label="Loại"
                        value={cashForm.type}
                        onChange={(e) => {
                          const nextType = e.target.value;
                          setCashForm((prev) => ({
                            ...prev,
                            type: nextType,
                            category:
                              DEFAULT_CASH_CATEGORY_BY_TYPE[nextType] ||
                              DEFAULT_CASH_CATEGORY_BY_TYPE.IN,
                          }));
                        }}
                        sx={{ minWidth: 120 }}
                      >
                        {TYPE_OPTIONS.map((o) => (
                          <MenuItem key={o.value} value={o.value}>
                            {o.label}
                          </MenuItem>
                        ))}
                      </TextField>

                      <TextField
                        select
                        label="Nhóm"
                        value={cashForm.category}
                        onChange={(e) =>
                          setCashForm((prev) => ({
                            ...prev,
                            category: e.target.value,
                          }))
                        }
                        sx={{ minWidth: 220 }}
                      >
                        {(
                          CASH_FORM_CATEGORY_OPTIONS_BY_TYPE[cashForm.type] ||
                          []
                        ).map((o) => (
                          <MenuItem key={o.value} value={o.value}>
                            {o.label}
                          </MenuItem>
                        ))}
                      </TextField>

                      <MoneyTextField
                        label="Số tiền"
                        value={formatVND(cashForm.amount)}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\./g, "");
                          if (!isNaN(raw)) {
                            setCashForm((prev) => ({
                              ...prev,
                              amount: raw,
                            }));
                          }
                        }}
                        InputProps={{
                          endAdornment: (
                            <span style={{ marginLeft: 8 }}>VNĐ</span>
                          ),
                        }}
                      />

                      <TextField
                        label="Nguồn"
                        value={cashForm.source}
                        helperText="Hoàn quảng cáo: AWS_REFUND hoặc GOOGLE_ADS_REFUND hoặc TIKTOK_ADS_REFUND."
                        onChange={(e) =>
                          setCashForm((prev) => ({
                            ...prev,
                            source: e.target.value,
                          }))
                        }
                      />

                      <TextField
                        label="Ghi chú"
                        value={cashForm.note}
                        helperText="Với hoàn quảng cáo: ghi mã giao dịch hoàn/Credit Memo và ngày hoặc mã tham chiếu khoản chi gốc."
                        onChange={(e) =>
                          setCashForm((prev) => ({
                            ...prev,
                            note: e.target.value,
                          }))
                        }
                      />

                      <Button variant="contained" onClick={handleCreateCash}>
                        Thêm
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>

                <Paper sx={{ overflowX: "auto" }}>
                  {cashLoading ? (
                    <Stack
                      spacing={1.5}
                      alignItems="center"
                      justifyContent="center"
                      sx={{ py: 4 }}
                    >
                      <CircularProgress />
                      <Typography color="text.secondary">
                        Đang tải dữ liệu thu chi công ty...
                      </Typography>
                    </Stack>
                  ) : (
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Ngày</TableCell>
                          <TableCell>Loại</TableCell>
                          <TableCell>Nhóm</TableCell>
                          <TableCell>Số tiền</TableCell>
                          <TableCell>Nguồn</TableCell>
                          <TableCell>Ghi chú</TableCell>
                          <TableCell>Người tạo</TableCell>
                          <TableCell></TableCell>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {cashItems.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={8} align="center">
                              Chưa có dòng thu chi nào.
                            </TableCell>
                          </TableRow>
                        ) : (
                          cashItems.map((row) => (
                            <TableRow key={row.id}>
                              <TableCell>
                                {new Date(row.txnDate).toLocaleDateString(
                                  "vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" })}
                              </TableCell>
                              <TableCell>{row.type}</TableCell>
                              <TableCell>{row.category}</TableCell>
                              <TableCell>{formatNumber(row.amount)}</TableCell>
                              <TableCell>{row.source || "-"}</TableCell>
                              <TableCell>{row.note || "-"}</TableCell>
                              <TableCell>
                                {row.createdByUsername || "-"}
                              </TableCell>
                              <TableCell>
                                <Button
                                  color="error"
                                  onClick={() => handleDeleteCash(row.id)}
                                >
                                  Xoá
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  )}
                </Paper>
              </>
            ) : tab === 4 ? (
              <>
                <Typography variant="h5" sx={{ fontWeight: 800 }}>
                  Ví Tài Xế
                </Typography>

                <Card>
                  <CardContent>
                    <Stack
                      direction={{ xs: "column", md: "row" }}
                      spacing={2}
                      alignItems={{ xs: "stretch", md: "center" }}
                      flexWrap="wrap"
                    >
                      <AccountingPeriodFilter value={walletFilters} onChange={setWalletFilters} />

                      <Button variant="contained" onClick={loadWalletData}>
                        Lọc
                      </Button>


                    </Stack>
                  </CardContent>
                </Card>

                <Paper sx={{ overflowX: "auto" }}>
                  {walletLoading ? (
                    <Stack
                      spacing={1.5}
                      alignItems="center"
                      justifyContent="center"
                      sx={{ py: 4 }}
                    >
                      <CircularProgress />
                      <Typography color="text.secondary">
                        Đang tải dữ liệu ví tài xế...
                      </Typography>
                    </Stack>
                  ) : (
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Ngày giờ</TableCell>
                          <TableCell>Tài xế</TableCell>
                          <TableCell>SĐT</TableCell>
                          <TableCell>Loại</TableCell>
                          <TableCell>Số tiền</TableCell>
                          <TableCell>Số dư trước</TableCell>
                          <TableCell>Số dư sau</TableCell>
                          <TableCell>Liên quan</TableCell>
                          <TableCell>Ghi chú</TableCell>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {walletItemsForAccounting.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={9} align="center">
                              Chưa có giao dịch ví tài xế nào trong kỳ này.
                            </TableCell>
                          </TableRow>
                        ) : (
                          walletItemsForAccounting.map((item) => (
                            <TableRow key={item.id}>
                              <TableCell>
                                {new Date(item.createdAt).toLocaleString(
                                  "vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}
                              </TableCell>
                              <TableCell>{item.driverName}</TableCell>
                              <TableCell>{item.phone}</TableCell>
                              <TableCell>{item.typeLabel}</TableCell>
                              <TableCell>
                                {formatNumber(item.displayAmount)}
                              </TableCell>
                              <TableCell>
                                {formatNumber(item.balanceBefore)}
                              </TableCell>
                              <TableCell>
                                {formatNumber(item.balanceAfter)}
                              </TableCell>
                              <TableCell>{item.tripId ? <TripCode tripId={item.tripId}/> : item.relatedRef}</TableCell>
                              <TableCell>{item.note}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  )}
                </Paper>
              </>
            ) : tab === 5 ? (
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  borderRadius: 3,
                  border: "1px solid",
                  borderColor: "divider",
                }}
              >
                <Stack spacing={2}>
                  <Typography variant="h5" fontWeight={700}>
                    Chuyến đi
                  </Typography>

                  <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                    <AccountingPeriodFilter value={tripFilters} onChange={setTripFilters} />

                    <Stack direction="row" spacing={1}>
                      <Button variant="contained" onClick={loadTripData}>
                        LỌC
                      </Button>


                      <Button
                        variant="outlined"
                        onClick={handlePrintTripAccountingPdf}
                      >
                        IN / LƯU PDF
                      </Button>
                    </Stack>
                  </Stack>

                  {tripLoading ? (
                    <Stack alignItems="center" sx={{ py: 4 }}>
                      <CircularProgress />
                    </Stack>
                  ) : (
                    <AdminTableScroll label="Bảng kê chuyến đi">
                    <Table sx={{ minWidth: 1600 }}>
                      <TableHead>
                        <TableRow>
                          <TripSortHeader column="rowTypeLabel" controls={tripSort}>Loại dòng</TripSortHeader>
                          <TripSortHeader column="tripId" controls={tripSort}>Mã chuyến</TripSortHeader>
                          <TripSortHeader column="eventAt" controls={tripSort}>Ngày giờ</TripSortHeader>
                          <TripSortHeader column="driverName" controls={tripSort}>Tài xế</TripSortHeader>
                          <TripSortHeader column="driverPhone" controls={tripSort}>SĐT</TripSortHeader>
                          <TripSortHeader column="carTypeLabel" controls={tripSort}>Loại xe</TripSortHeader>
                          <TripSortHeader column="directionLabel" controls={tripSort}>Chiều</TripSortHeader>
                          <TripSortHeader column="totalPrice" controls={tripSort} align="right">Giá chuyến</TripSortHeader>
                          <TripSortHeader column="commissionAmount" controls={tripSort} align="right">Phí môi giới đã gồm VAT</TripSortHeader>
                          <TripSortHeader column="commissionNetAmount" controls={tripSort} align="right">Phí chưa VAT</TripSortHeader>
                          <TripSortHeader column="commissionOutputVatAmount" controls={tripSort} align="right">VAT đầu ra phí</TripSortHeader>
                          <TripSortHeader column="driverVatAmount" controls={tripSort} align="right">VAT tài xế</TripSortHeader>
                          <TripSortHeader column="driverPitAmount" controls={tripSort} align="right">PIT tài xế</TripSortHeader>
                          <TripSortHeader column="totalDeduction" controls={tripSort} align="right">Tổng khấu trừ</TripSortHeader>
                          <TripSortHeader column="driverReceive" controls={tripSort} align="right">Tài xế nhận</TripSortHeader>
                          <TripSortHeader column="penaltyAmount" controls={tripSort} align="right">Phạt huỷ</TripSortHeader>
                          <TripSortHeader column="note" controls={tripSort}>Ghi chú</TripSortHeader>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {sortedTripItems.map((row, idx) => (
                          <TableRow key={`${row.rowType}-${row.tripId}-${idx}`}>
                            <TableCell>{row.rowTypeLabel}</TableCell>
                            <TableCell><TripCode tripId={row.tripId}/><div><TripHistoryButton tripId={row.tripId}/></div></TableCell>
                            <TableCell>
                              {row.eventAt
                                ? new Date(row.eventAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })
                                : ""}
                            </TableCell>
                            <TableCell>{row.driverName}</TableCell>
                            <TableCell>{row.driverPhone}</TableCell>
                            <TableCell>{row.carTypeLabel}</TableCell>
                            <TableCell>{row.directionLabel}</TableCell>
                            <TableCell align="right">
                              {row.totalPrice != null
                                ? formatNumber(row.totalPrice)
                                : ""}
                            </TableCell>
                            <TableCell align="right">
                              {row.commissionAmount != null
                                ? formatNumber(row.commissionAmount)
                                : ""}
                            </TableCell>
                            <TableCell align="right">
                              {row.commissionNetAmount != null
                                ? formatNumber(row.commissionNetAmount)
                                : ""}
                            </TableCell>
                            <TableCell align="right">
                              {row.commissionOutputVatAmount != null
                                ? formatNumber(row.commissionOutputVatAmount)
                                : ""}
                            </TableCell>
                            <TableCell align="right">
                              {row.driverVatAmount != null
                                ? formatNumber(row.driverVatAmount)
                                : ""}
                            </TableCell>
                            <TableCell align="right">
                              {row.driverPitAmount != null
                                ? formatNumber(row.driverPitAmount)
                                : ""}
                            </TableCell>
                            <TableCell align="right">
                              {row.totalDeduction != null
                                ? formatNumber(row.totalDeduction)
                                : ""}
                            </TableCell>
                            <TableCell align="right">
                              {row.driverReceive != null
                                ? formatNumber(row.driverReceive)
                                : ""}
                            </TableCell>
                            <TableCell align="right">
                              {row.penaltyAmount != null
                                ? formatNumber(row.penaltyAmount)
                                : ""}
                            </TableCell>
                            <TableCell>{row.note}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    </AdminTableScroll>
                  )}
                </Stack>
              </Paper>
            ) : tab === 6 ? (
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  borderRadius: 3,
                  border: "1px solid",
                  borderColor: "divider",
                }}
              >
                <Stack spacing={2}>
                  <Typography variant="h5" fontWeight={700}>
                    Tài Xế Rút Ví
                  </Typography>

                  <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
                    <AccountingPeriodFilter value={withdrawFilters} onChange={setWithdrawFilters} />

                    <Stack direction="row" spacing={1}>
                      <Button variant="contained" onClick={loadWithdrawData}>
                        LỌC
                      </Button>


                    </Stack>
                  </Stack>

                  {withdrawLoading ? (
                    <Stack alignItems="center" sx={{ py: 4 }}>
                      <CircularProgress />
                    </Stack>
                  ) : (
                    <AdminTableScroll label="Bảng kê tài xế rút ví">
                    <Table sx={{ minWidth: 1600 }}>
                      <TableHead>
                        <TableRow>
                          <TableCell>Mã yêu cầu</TableCell>
                          <TableCell>Ngày tạo</TableCell>
                          <TableCell>Tài xế</TableCell>
                          <TableCell>SĐT</TableCell>
                          <TableCell>Ngân hàng</TableCell>
                          <TableCell>Số tài khoản</TableCell>
                          <TableCell>Chủ tài khoản</TableCell>
                          <TableCell align="right">Số tiền</TableCell>
                          <TableCell>Trạng thái</TableCell>
                          <TableCell>Ngày duyệt</TableCell>
                          <TableCell>Ngày chuyển</TableCell>
                          <TableCell>Lý do từ chối</TableCell>
                        </TableRow>
                      </TableHead>

                      <TableBody>
                        {withdrawItems.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={12} align="center">
                              Chưa có dữ liệu rút tiền trong kỳ này.
                            </TableCell>
                          </TableRow>
                        ) : (
                          withdrawItems.map((row) => (
                            <TableRow key={row.id}>
                              <TableCell>{row.id}</TableCell>
                              <TableCell>
                                {row.createdAt
                                  ? new Date(row.createdAt).toLocaleString(
                                      "vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })
                                  : ""}
                              </TableCell>
                              <TableCell>
                                {row.driverProfile?.fullName ||
                                  row.driverProfile?.user?.displayName ||
                                  row.driverProfile?.user?.phones?.[0]?.e164 ||
                                  "-"}
                              </TableCell>
                              <TableCell>
                                {row.driverProfile?.user?.phones?.[0]?.e164 ||
                                  "-"}
                              </TableCell>
                              <TableCell>
                                {row.bankAccount?.bankName || "-"}
                              </TableCell>
                              <TableCell>
                                {row.bankAccount?.accountNumber || "-"}
                              </TableCell>
                              <TableCell>
                                {row.bankAccount?.accountHolderName || "-"}
                              </TableCell>
                              <TableCell align="right">
                                {formatNumber(row.amount)}
                              </TableCell>
                              <TableCell>{row.status || "-"}</TableCell>
                              <TableCell>
                                {row.approvedAt
                                  ? new Date(row.approvedAt).toLocaleString(
                                      "vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })
                                  : "-"}
                              </TableCell>
                              <TableCell>
                                {row.paidAt
                                  ? new Date(row.paidAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false, hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })
                                  : "-"}
                              </TableCell>
                              <TableCell>{row.rejectReason || "-"}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                    </AdminTableScroll>
                  )}
                </Stack>
              </Paper>
            ) : tab === 11 ? (
              <Paper sx={{ p: 2.5, borderRadius: 3 }}>
                <Stack spacing={2.5}>
                  <Box>
                    <Typography variant="h5" sx={{ fontWeight: 800 }}>
                      Export
                    </Typography>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mt: 0.5 }}
                    >
                      Chọn tháng hoặc quý và năm để xem trước dữ liệu kế toán sẽ
                      được gom vào file ZIP gửi kế toán.
                    </Typography>
                  </Box>

                  <Card>
                    <CardContent>
                      <Stack
                        direction={{ xs: "column", md: "row" }}
                        spacing={2}
                        alignItems={{ xs: "stretch", md: "center" }}
                        flexWrap="wrap"
                      >
                        <TextField select label="Xuất theo" value={exportMode} onChange={e => setExportMode(e.target.value)} sx={{ minWidth: 140 }}>
                          <MenuItem value="quarter">Quý</MenuItem><MenuItem value="month">Tháng</MenuItem>
                        </TextField>
                        {exportMode === "month" ? <TextField select label="Tháng" value={exportMonth} onChange={e => setExportMonth(Number(e.target.value))} sx={{ minWidth: 140 }}>
                          {Array.from({ length: 12 }, (_, i) => <MenuItem key={i+1} value={i+1}>Tháng {i+1}</MenuItem>)}
                        </TextField> : <TextField
                          select
                          label="Quý"
                          value={exportQuarter}
                          onChange={(e) =>
                            setExportQuarter(Number(e.target.value))
                          }
                          sx={{ minWidth: 140 }}
                        >
                          {QUARTER_OPTIONS.map((o) => (
                            <MenuItem key={o.value} value={o.value}>
                              {o.label}
                            </MenuItem>
                          ))}
                        </TextField>}

                        <TextField
                          label="Năm"
                          type="number"
                          value={exportYear}
                          onChange={(e) =>
                            setExportYear(Number(e.target.value || currentYear))
                          }
                          sx={{ minWidth: 140 }}
                        />

                        <Button
                          variant="contained"
                          onClick={handlePreviewAccountingExport}
                          disabled={exportPreviewLoading}
                        >
                          {exportPreviewLoading
                            ? "Đang xem trước..."
                            : "Xem trước"}
                        </Button>

                        <Button
                          variant="outlined"
                          onClick={()=>handleExportAccountingZip("xlsx")}
                          disabled={exportZipLoading || !exportPreview}
                        >
                          {exportZipLoading
                            ? "Đang xuất ZIP..."
                            : "Export Excel"}
                        </Button>
                        <Button variant="outlined" onClick={()=>handleExportAccountingZip("pdf")} disabled={exportZipLoading || !exportPreview}>Export PDF</Button>
                      </Stack>
                    </CardContent>
                  </Card>

                  {exportPreview?.unassignedDocumentCount > 0 && <Alert severity="warning">Có {exportPreview.unassignedDocumentCount} hồ sơ trong quý chưa gắn tháng nên không được đưa vào gói tháng này. Đ vui lòng gắn tháng cho hồ sơ trước khi xuất nếu cần.</Alert>}
                  {exportMode === "month" && <Alert severity="info">Hồ sơ tải lên lấy theo tháng đã gắn; ghi chú kế toán lấy theo ngày tạo trong tháng. Các bảng giao dịch lấy theo phạm vi ngày hiển thị.</Alert>}
                  {exportPreview ? (
                    <Alert severity="info" sx={{ borderRadius: 2 }}>
                      Phạm vi export: từ{" "}
                      <strong>{exportPreview.fromDate}</strong> đến{" "}
                      <strong>{exportPreview.toDate}</strong>. Tổng cộng{" "}
                      <strong>
                        {formatNumber(exportPreview.totalItems || 0)}
                      </strong>{" "}
                      mục dữ liệu.
                    </Alert>
                  ) : null}

                  {exportPreviewError ? (
                    <Alert severity="error" sx={{ borderRadius: 2 }}>
                      {exportPreviewError}
                    </Alert>
                  ) : null}

                  <Grid container spacing={2}>
                    {(exportPreview?.groups || []).map((group) => (
                      <Grid item xs={12} md={6} lg={4} key={group.key}>
                        <Paper
                          variant="outlined"
                          sx={{
                            p: 2,
                            borderRadius: 3,
                            height: "100%",
                          }}
                        >
                          <Stack spacing={1}>
                            <Typography variant="subtitle1" fontWeight={700}>
                              {group.label}
                            </Typography>

                            <Typography variant="h5" fontWeight={800}>
                              {formatNumber(group.count || 0)}
                            </Typography>

                            <Chip
                              label={
                                group.hasData
                                  ? `Có ${formatNumber(group.count || 0)} mục`
                                  : "Không có dữ liệu"
                              }
                              color={group.hasData ? "success" : "default"}
                              size="small"
                              sx={{ width: "fit-content" }}
                            />
                          </Stack>
                        </Paper>
                      </Grid>
                    ))}
                  </Grid>

                  <Alert severity="success" sx={{ borderRadius: 2 }}>
                    Bạn có thể xem trước dữ liệu theo tháng hoặc quý, sau đó bấm{" "}
                    <strong>Export Excel hoặc Export PDF</strong> để tải toàn bộ bộ chứng từ và
                    các bảng kế toán theo định dạng đã chọn, kèm chứng từ gốc trong file ZIP.
                  </Alert>
                </Stack>
              </Paper>
            ) : (
              <Box
                sx={{
                  p: 4,
                  borderRadius: 2,
                  bgcolor: "background.paper",
                  textAlign: "center",
                  color: "text.secondary",
                }}
              >
                🚧 Tab đang xây dựng...
              </Box>
            )}
          </Stack>
        </Paper>

        <Snackbar
          open={snackbar.open}
          autoHideDuration={3000}
          onClose={closeSnackbar}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        >
          <Alert
            severity={snackbar.severity}
            onClose={closeSnackbar}
            sx={{ width: "100%", borderRadius: 2 }}
          >
            {snackbar.message}
          </Alert>
        </Snackbar>
      </Stack>
    </Box>
  );
}

async function fetchAllAccountingPages(fetchPage, params) {
  const first = await fetchPage({...params, page:1});
  const items = [...(first.items || [])];
  for (let page=2; page <= (first.meta?.totalPages || 1); page++) {
    const next = await fetchPage({...params,page});
    items.push(...(next.items || []));
  }
  return {...first,items};
}
