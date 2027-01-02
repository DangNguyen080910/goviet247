import { ADDRESS_SELECTION_WARNING, uniquePlaceSuggestions, BOOKING_ADDRESS_HINT, MAX_OUTBOUND_POINTS, MAX_PICKUP_POINTS, returnPickupNotice } from "../../../../api/src/shared/tripRoute.js";
import { regionalRoutePoints } from "../../../../api/src/shared/regionalPricing.js";
// Path: goviet247/apps/web/src/components/customer/BookingCard.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Stack,
  TextField,
  ToggleButtonGroup,
  ToggleButton,
  Button,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Container,
  IconButton,
  Chip,
  Tooltip,
  Snackbar,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Autocomplete,
} from "@mui/material";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import BookingTimeSelect from "./BookingTimeSelect";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import dayjs from "dayjs";
import updateLocale from "dayjs/plugin/updateLocale";
import localeData from "dayjs/plugin/localeData";
import "dayjs/locale/vi";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import AppleIcon from "@mui/icons-material/Apple";
import AndroidIcon from "@mui/icons-material/Android";

dayjs.extend(updateLocale);
dayjs.extend(localeData);

dayjs.updateLocale("vi", {
  weekStart: 1,
});

dayjs.locale("vi");

import { CUSTOMER_SCROLL_ID, HEADER_H } from "./CustomerLayout";
import { useLocation, useNavigate } from "react-router-dom";
import DestinationService, { ServiceSummary } from "./DestinationService";
import { destinationWindows, destinationConfig } from "../../../../../packages/shared/destinationService.js";
import { quotePrice as customerQuotePrice } from "../../api/pricing";
import { createTrip } from "../../api/trips";
import { getPublicTripConfig } from "../../api/publicConfig";
import { requestOtp, verifyOtp, getMe } from "../../api/auth";
import { useCustomerAuth } from "../../context/CustomerAuthContext";
import { searchPlaces, getPlaceDetail, getRoute } from "../../api/maps";
import { searchVietnamLocations } from "../../data/vietnamLocations";

const hasPlaceCoords = (place) => {
  return (
    place?.lat != null && place?.lng != null &&
    Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lng))
  );
};

const normalizeAutocompleteOption = (item) => {
  if (!item) return null;

  return {
    ...item,
    placeId: item.placeId || item.place_id,
    name:
      item.name ||
      item.shortAddress ||
      item.structured_formatting?.main_text ||
      item.description ||
      "",
    fullAddress:
      item.fullAddress ||
      item.description ||
      item.formatted_address ||
      item.maskedAddress ||
      "",
    shortAddress:
      item.shortAddress ||
      item.structured_formatting?.main_text ||
      item.name ||
      "",
    maskedAddress:
      item.maskedAddress ||
      item.structured_formatting?.secondary_text ||
      item.description ||
      "",
  };
};

const mergeVietnamLocationOptions = (keyword, googleItems = []) => {
  const vietnamItems = searchVietnamLocations(keyword, 8);

  const normalizedGoogleItems = Array.isArray(googleItems)
    ? googleItems.map(normalizeAutocompleteOption).filter(Boolean)
    : [];

  return uniquePlaceSuggestions([...vietnamItems, ...normalizedGoogleItems]).slice(0, 15);
};

function PickupOrderButtons({ index, count, onMove, disabled = false }) {
  if (count < 2) return null;
  return <Stack spacing={0}>
    {[-1, 1].map(offset => (
      <IconButton key={offset} size="small"
        aria-label={`Chuyển điểm đón ${index + 1} ${offset < 0 ? "lên" : "xuống"}`}
        title={offset < 0 ? "Chuyển lên" : "Chuyển xuống"}
        disabled={disabled || index + offset < 0 || index + offset >= count}
        onClick={() => onMove(index, offset)}
        sx={{ minWidth: 32, minHeight: 32 }}>
        {offset < 0 ? "↑" : "↓"}
      </IconButton>
    ))}
  </Stack>;
}

function AdditionalPickupField({ row, number, gps, normalizePlace, onChange, onRemove, orderControls }) {
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectionError, setSelectionError] = useState(false);
  const request = useRef(0);
  const lat = gps?.lat;
  const lng = gps?.lng;

  useEffect(() => {
    const keyword = row.address.trim();
    setOptions([]);
    setLoading(false);
    if (row.place || selecting || keyword.length < 3) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const matches = await searchPlaces(keyword, { lat, lng });
        if (active) setOptions(mergeVietnamLocationOptions(keyword, matches));
      } catch {
        if (active) setOptions(mergeVietnamLocationOptions(keyword, []));
      } finally {
        if (active) setLoading(false);
      }
    }, 400);
    return () => { active = false; clearTimeout(timer); };
  }, [row.address, row.place, selecting, lat, lng]);

  useEffect(() => () => { request.current += 1; }, []);

  async function select(option) {
    const current = ++request.current;
    if (!option?.placeId) return;
    setSelectionError(false);
    setSelecting(true);
    try {
      const raw = hasPlaceCoords(option) ? option : await getPlaceDetail(option.placeId);
      if (request.current !== current) return;
      const place = normalizePlace(option, raw);
      if (!place.fullAddress || !hasPlaceCoords(place)) throw new Error("Địa chỉ chưa có tọa độ.");
      onChange({ address: place.fullAddress, place });
    } catch {
      if (request.current === current) setSelectionError(true);
    } finally {
      if (request.current === current) setSelecting(false);
    }
  }

  const needsSelection = Boolean(row.address.trim()) && !row.place && !selecting;

  return <Stack direction="row" spacing={1} alignItems="flex-start">
    <Autocomplete
      freeSolo fullWidth size="small" options={options} loading={loading || selecting} getOptionKey={option => option?.placeId || option}
      value={row.place} inputValue={row.address} filterOptions={items => items}
      getOptionLabel={option => typeof option === "string" ? option : option.fullAddress || option.description || option.name || ""}
      isOptionEqualToValue={(option, value) => option?.placeId === value?.placeId}
      onInputChange={(_, address, reason) => {
        if (reason !== "input" && reason !== "clear") return;
        request.current += 1;
        setSelecting(false);
        setSelectionError(false);
        onChange({ address, place: null });
      }}
      onChange={(_, option, reason) => { if (reason === "selectOption") void select(option); }}
      renderInput={params => <TextField {...params} label={`Điểm đón ${number}`}
        placeholder="Nhập địa chỉ và chọn từ gợi ý" error={selectionError || needsSelection}
        helperText={selectionError ? "Chưa xác minh được địa chỉ. Vui lòng chọn lại." : needsSelection ? ADDRESS_SELECTION_WARNING : undefined} />}
    />
    {orderControls}
    <IconButton aria-label={`Xóa điểm đón ${number}`} onClick={onRemove}><DeleteOutlineIcon /></IconButton>
  </Stack>;
}

const DEFAULT_PUBLIC_CONFIG = {
  tripConfig: {
    maxStops: 10,
    minDistanceKm: 10,
    maxDistanceKm: 2000,
    quoteExpireSeconds: 120,
    riderBookingNotePlaceholder:
      "Ví dụ: Yêu cầu xe đời 2023+, xe biển trắng, có nhiều hành lý, có thú cưng, có em bé hoặc cần hỗ trợ đặc biệt.",
  },
  systemConfig: {
    supportPhone: "0900000000",
    supportEmail: "support@goviet247.com",
    timezone: "Asia/Ho_Chi_Minh",
  },
  carTypes: [
    { value: "CAR_5", label: "Xe 5 chỗ" },
    { value: "CAR_7", label: "Xe 7 chỗ" },
    { value: "CAR_16", label: "Xe 16 chỗ" },
  ],
};

const FUEL_PREFERENCE_OPTIONS = [
  { value: "ANY", label: "Không yêu cầu" },
  { value: "ELECTRIC", label: "Xe điện" },
  { value: "GASOLINE", label: "Xe xăng" },
];

function formatVND(n) {
  const val = Number(n || 0);
  return val.toLocaleString("vi-VN") + " đ";
}

function combineDateTime(dateObj, timeObj) {
  if (!dateObj || !timeObj) return "";

  const d = dayjs(dateObj);
  const t = dayjs(timeObj);

  // ✅ Guard invalid Dayjs objects
  if (!d.isValid() || !t.isValid()) {
    return "";
  }

  // Combine wall-clock fields without applying the browser's DST rules.
  return `${d.format("YYYY-MM-DD")}T${t.format("HH:mm")}:00+07:00`;
}

function isDateTimeInPast(dateObj, timeObj) {
  const iso = combineDateTime(dateObj, timeObj);
  if (!iso) return false;

  const valueMs = new Date(iso).getTime();
  if (!Number.isFinite(valueMs)) return false;

  return valueMs <= Date.now();
}

function trackGoogleAdsConversion() {
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", "conversion", {
      send_to: "AW-18265368618/9-a8CP2n1cocEKrQzYVE",
    });
  }
}

function formatCountdownLabel(ms) {
  const safeMs = Math.max(0, Number(ms || 0));
  const totalSeconds = Math.floor(safeMs / 1000);

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function formatOtpCountdown(ms) {
  const safeMs = Math.max(0, Number(ms || 0));
  const totalSeconds = Math.floor(safeMs / 1000);

  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function formatDurationMinutes(totalMinutes) {
  const safeMinutes = Math.max(0, Math.round(Number(totalMinutes || 0)));

  if (safeMinutes < 60) {
    return `${safeMinutes} phút`;
  }

  const hours = Math.floor(safeMinutes / 60);
  const minutes = safeMinutes % 60;

  if (minutes === 0) {
    return `${hours} giờ`;
  }

  return `${hours} giờ ${String(minutes).padStart(2, "0")} phút`;
}

function isValidVietnamPhone(phone = "") {
  const cleaned = String(phone || "").replace(/[^\d]/g, "");

  return /^(0[3|5|7|8|9])[0-9]{8}$/.test(cleaned);
}


function formatWeekdayHeader(day) {
  const dayIndex =
    typeof day?.day === "function"
      ? day.day()
      : typeof day?.getDay === "function"
        ? day.getDay()
        : null;

  if (dayIndex === 1) return "T2";
  if (dayIndex === 2) return "T3";
  if (dayIndex === 3) return "T4";
  if (dayIndex === 4) return "T5";
  if (dayIndex === 5) return "T6";
  if (dayIndex === 6) return "T7";
  if (dayIndex === 0) return "CN";

  const value = String(day || "").toLowerCase();

  if (value.includes("mon")) return "T2";
  if (value.includes("tue")) return "T3";
  if (value.includes("wed")) return "T4";
  if (value.includes("thu")) return "T5";
  if (value.includes("fri")) return "T6";
  if (value.includes("sat")) return "T7";
  if (value.includes("sun")) return "CN";

  return String(day || "")
    .slice(0, 2)
    .toUpperCase();
}

export default function BookingCard({ partner = null }) {
  const quotePrice = partner?.quote || customerQuotePrice;
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login } = useCustomerAuth() || {};
  const suggestedFrom =
    location.state?.source === "seo-route" &&
    !/^(các tỉnh|theo nhu cầu)$/i.test(String(location.state.routeFrom || ""))
      ? String(location.state.routeFrom || "")
      : "";
  const suggestedTo =
    location.state?.source === "seo-route" &&
    !/^(các tỉnh|theo nhu cầu)$/i.test(String(location.state.routeTo || ""))
      ? String(location.state.routeTo || "")
      : "";

  const appStoreUrl = "https://apps.apple.com/vn/app/goviet247/id6767422059";
  const playStoreUrl =
    "https://play.google.com/store/apps/details?id=com.goviet247.rider";

  useEffect(() => {
    if (typeof window !== "undefined" && window.fbq) {
      window.fbq("track", "ViewContent", {
        content_name: "Đặt xe",
        content_category: "Booking",
      });
    }
  }, []);

  const ZALO_BTN_HEIGHT = 64; // chiều cao button Zalo
  const ZALO_BTN_MARGIN = 20; // khoảng cách giữa 2 button

  const [pickupAddress, setPickupAddress] = useState(suggestedFrom);
  const [pickupPlace, setPickupPlace] = useState(null);
  const [additionalPickupRows, setAdditionalPickupRows] = useState([]);
  const nextPickupId = useRef(1);
  const pickupCount = additionalPickupRows.length + 1;

  const [pickupOptions, setPickupOptions] = useState([]);
  const [pickupLoading, setPickupLoading] = useState(false);
  const [gpsLocation, setGpsLocation] = useState(null);

  const [stops, setStops] = useState([suggestedTo]);
  const canAddPickup = pickupCount < MAX_PICKUP_POINTS && pickupCount + stops.length < MAX_OUTBOUND_POINTS;
  const additionalPickups = additionalPickupRows.map(row => row.place?.fullAddress || row.address.trim());


  const [stopPlaces, setStopPlaces] = useState([null]);
  const [stopOptions, setStopOptions] = useState([[]]);
  const [stopLoadingMap, setStopLoadingMap] = useState({});
  const [pickupPeriod, setPickupPeriod] = useState("");
  const [returnPeriod, setReturnPeriod] = useState("");
  const [pickupDate, setPickupDate] = useState(null);
  const [pickupTimeOnly, setPickupTimeOnly] = useState(null);

  const [returnDate, setReturnDate] = useState(null);
  const [returnTimeOnly, setReturnTimeOnly] = useState(null);
  const [direction, setDirection] = useState("ONE_WAY");
  const [carType, setCarType] = useState("CAR_5");
  const [fuelPreference, setFuelPreference] = useState("ANY");

  const [riderName, setRiderName] = useState("");
  const [riderPhone, setRiderPhone] = useState("");
  const [note, setNote] = useState("");

  const [distanceKm, setDistanceKm] = useState("");
  const [driveMinutes, setDriveMinutes] = useState("");
  const [outboundDriveMinutes, setOutboundDriveMinutes] = useState("");
  const [returnDriveMinutes, setReturnDriveMinutes] = useState("");
  const [isRouteLoading, setIsRouteLoading] = useState(false);

  const [destinationServiceMode, setDestinationServiceMode] = useState("STANDARD");
  const [destinationAnchorAddress, setDestinationAnchorAddress] = useState("");
  const [quote, setQuote] = useState(null);
  const [isEstimating, setIsEstimating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const [publicConfig, setPublicConfig] = useState({ ...DEFAULT_PUBLIC_CONFIG, carTypes: [] });
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);

  const [toast, setToast] = useState({
    open: false,
    severity: "success",
    message: "",
  });

  const [otpDialogOpen, setOtpDialogOpen] = useState(false);
  const [otpSessionId, setOtpSessionId] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpExpiresAt, setOtpExpiresAt] = useState(null);
  const [otpNowTs, setOtpNowTs] = useState(Date.now());
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpErrorMsg, setOtpErrorMsg] = useState("");
  const [pendingTripPayload, setPendingTripPayload] = useState(null);


  // ✅ Ref cho ô Điểm đón
  const pickupInputRef = useRef(null);

  // ✅ Ref để focus + scroll tới input stop mới thêm
  const stopInputRefs = useRef([]);

  // ✅ Ref cho tên / sđt để focus khi bấm "Đặt chuyến"
  const riderNameRef = useRef(null);
  const riderPhoneRef = useRef(null);

  // ✅ Ref cho block giá cuối + nút đặt chuyến
  const quoteSummaryRef = useRef(null);
  const createTripButtonRef = useRef(null);
  const latestRouteRequestRef = useRef(0);
  const pickupSelectionRequestRef = useRef(0);
  const stopAutocompleteTimersRef = useRef({});
  const autocompleteCacheRef = useRef(new Map());

  const [submitTouched, setSubmitTouched] = useState(false);

  const tripConfig =
    publicConfig?.tripConfig || DEFAULT_PUBLIC_CONFIG.tripConfig;

  const carTypeOptions =
    Array.isArray(publicConfig?.carTypes)
      ? publicConfig.carTypes
      : [];

  const quoteExpireSeconds = Number(tripConfig?.quoteExpireSeconds || 120);
  const minDistanceKm = Number(tripConfig?.minDistanceKm || 0);
  const maxDistanceKm = Number(tripConfig?.maxDistanceKm || 2000);
  const maxStops = Number(tripConfig?.maxStops || 10);

  // ✅ Lấy scroll container thật
  const getScrollEl = () => {
    return document.getElementById(CUSTOMER_SCROLL_ID);
  };

  // ✅ Khi khách từ homepage bấm vào ô hành trình hoặc nút xem giá,
  // tự cuộn tới và focus vào ô Điểm đón.
  useEffect(() => {
    if (location.state?.focusField !== "pickup") return;

    const timer = setTimeout(() => {
      const input = pickupInputRef.current;

      if (!input) return;

      try {
        input.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      } catch {
        // Trình duyệt cũ không hỗ trợ smooth scroll
      }

      setTimeout(() => {
        try {
          input.focus();
        } catch {
          // Không làm gián đoạn trang nếu focus thất bại
        }
      }, 350);
    }, 150);

    return () => clearTimeout(timer);
  }, [location.state?.focusField]);

  const buildAutocompleteCacheKey = (keyword, lat, lng) => {
    const safeKeyword = String(keyword || "")
      .trim()
      .toLowerCase();
    const safeLat = Number.isFinite(Number(lat))
      ? Number(lat).toFixed(3)
      : "na";
    const safeLng = Number.isFinite(Number(lng))
      ? Number(lng).toFixed(3)
      : "na";

    return `${safeKeyword}__${safeLat}__${safeLng}`;
  };

  const getCachedAutocompleteItems = (keyword, lat, lng) => {
    const key = buildAutocompleteCacheKey(keyword, lat, lng);
    return autocompleteCacheRef.current.get(key) || null;
  };

  const normalizeSelectedPlace = (option, detail) => {
    const raw =
      detail?.data?.place ||
      detail?.data ||
      detail?.place ||
      detail?.result ||
      detail ||
      option ||
      {};

    const location =
      raw?.geometry?.location || raw?.location || raw?.coordinates || {};

    const latValue =
      raw.lat ??
      raw.latitude ??
      raw.locationLat ??
      raw.location_lat ??
      location.lat ??
      (typeof location.lat === "function" ? location.lat() : undefined);

    const lngValue =
      raw.lng ??
      raw.lon ??
      raw.longitude ??
      raw.locationLng ??
      raw.location_lng ??
      location.lng ??
      location.lon ??
      (typeof location.lng === "function" ? location.lng() : undefined);

    return {
      ...raw,
      placeId:
        raw.placeId ||
        raw.place_id ||
        raw.id ||
        option?.placeId ||
        option?.place_id,
      name:
        raw.name ||
        option?.name ||
        option?.shortAddress ||
        option?.structured_formatting?.main_text ||
        "",
      fullAddress:
        raw.fullAddress ||
        raw.formattedAddress ||
        raw.formatted_address ||
        raw.address ||
        raw.description ||
        option?.fullAddress ||
        option?.description ||
        "",
      shortAddress:
        raw.shortAddress ||
        option?.shortAddress ||
        raw.name ||
        option?.name ||
        "",
      maskedAddress:
        raw.maskedAddress ||
        option?.maskedAddress ||
        raw.formatted_address ||
        option?.description ||
        "",
      lat: Number(latValue),
      lng: Number(lngValue),
    };
  };

  const setCachedAutocompleteItems = (keyword, lat, lng, items) => {
    const key = buildAutocompleteCacheKey(keyword, lat, lng);

    autocompleteCacheRef.current.set(key, Array.isArray(items) ? items : []);

    if (autocompleteCacheRef.current.size > 100) {
      const oldestKey = autocompleteCacheRef.current.keys().next().value;
      if (oldestKey) {
        autocompleteCacheRef.current.delete(oldestKey);
      }
    }
  };

  // ✅ Load config public cho customer page
  useEffect(() => {
    let active = true;
    let configRequestId = 0;

    async function loadConfig() {
      const requestId = ++configRequestId;
      try {
        setIsLoadingConfig(true);
        const data = await getPublicTripConfig();

        if (!active || requestId !== configRequestId) return;

        setPublicConfig({
          tripConfig: data?.tripConfig || DEFAULT_PUBLIC_CONFIG.tripConfig,
          systemConfig:
            data?.systemConfig || DEFAULT_PUBLIC_CONFIG.systemConfig,
          carTypes:
            Array.isArray(data?.carTypes)
              ? data.carTypes
              : [],
        });
      } catch (e) {
        if (!active || requestId !== configRequestId) return;

        setPublicConfig({ ...DEFAULT_PUBLIC_CONFIG, carTypes: [] });
        setToast({
          open: true,
          severity: "warning",
          message:
            e?.message ||
            "Không tải được loại xe nhận đặt. Vui lòng tải lại trang để thử lại.",
        });
      } finally {
        if (active && requestId === configRequestId) {
          setIsLoadingConfig(false);
        }
      }
    }

    loadConfig();
    const onVisible = () => { if (document.visibilityState === "visible") void loadConfig(); };
    window.addEventListener("focus", loadConfig);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.removeEventListener("focus", loadConfig);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    if (!("geolocation" in navigator)) {
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled) return;

        setGpsLocation({
          lat: Number(position.coords.latitude),
          lng: Number(position.coords.longitude),
        });
      },
      () => {
        // User từ chối GPS hoặc thiết bị không lấy được vị trí
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 5 * 60 * 1000,
      },
    );

    return () => {
      cancelled = true;
    };
  }, []);

  // ✅ Nếu carType hiện tại không còn hợp lệ thì tự về option đầu tiên
  useEffect(() => {
    if (!carTypeOptions.length) { setCarType(""); return; }

    const exists = carTypeOptions.some((item) => item.value === carType);
    if (!exists) {
      setCarType(carTypeOptions[0].value);
    }
  }, [carType, carTypeOptions]);

  const handleAddStop = () => {
    if (stops.length >= maxStops || pickupCount + stops.length >= MAX_OUTBOUND_POINTS) {
      setToast({
        open: true,
        severity: "warning",
        message: `Tối đa ${maxStops} điểm đến`,
      });
      return;
    }

    setStops((prev) => {
      const next = [...prev, ""];
      const newIndex = next.length - 1;

      setStopPlaces((prevPlaces) => [...prevPlaces, null]);
      setStopOptions((prevOptions) => [...prevOptions, []]);

      setTimeout(() => {
        const el = stopInputRefs.current[newIndex];
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus();
        }
      }, 0);

      return next;
    });
  };

  const handleMoveStop = (index, offset) => {
    const target = index + offset;
    if (target < 0 || target >= stops.length) return;
    const swap = (items) => {
      const next = [...items];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    };
    Object.values(stopAutocompleteTimersRef.current).forEach(clearTimeout);
    setStopLoadingMap({});
    setStopOptions(stops.map(() => []));
    setDistanceKm("");
    setDriveMinutes("");
    setOutboundDriveMinutes("");
    setReturnDriveMinutes("");
    setStops(swap(stops));
    setStopPlaces(swap(stopPlaces));
  };

  const handleMovePickup = (index, offset) => {
    const target = index + offset;
    if (isCreating || index < 0 || index >= pickupCount || target < 0 || target >= pickupCount || Math.abs(offset) !== 1) return;

    const next = [...additionalPickupRows];
    if (index === 0 || target === 0) {
      const row = next[0];
      // New identity for the demoted primary: a pending detail request from the
      // promoted field must not update the address now occupying its old slot.
      next[0] = { id: nextPickupId.current++, address: pickupAddress, place: pickupPlace };
      pickupSelectionRequestRef.current += 1;
      setPickupOptions([]);
      setPickupLoading(false);
      setPickupAddress(row.address);
      setPickupPlace(row.place);
    } else {
      [next[index - 1], next[target - 1]] = [next[target - 1], next[index - 1]];
    }

    latestRouteRequestRef.current += 1;
    setRouteReadyKey("");
    setDistanceKm("");
    setDriveMinutes("");
    setOutboundDriveMinutes("");
    setReturnDriveMinutes("");
    setQuote(null);
    setAdditionalPickupRows(next);
  };

  const handleRemoveStop = (idx) => {
    const nextStops = stops.filter((_, i) => i !== idx);
    const nextPlaces = stopPlaces.filter((_, i) => i !== idx);
    setStops(nextStops.length ? nextStops : [""]);
    setStopPlaces(nextPlaces.length ? nextPlaces : [null]);
    setStopOptions(prev => { const next = prev.filter((_, i) => i !== idx); return next.length ? next : [[]]; });
    setStopLoadingMap(prev => Object.fromEntries(Object.entries(prev).filter(([key]) => Number(key) !== idx).map(([key, value]) => [Number(key) > idx ? Number(key) - 1 : Number(key), value])));
    setQuote(null);
    setTimeout(() => { stopInputRefs.current[Math.max(0, Math.min(idx, nextStops.length - 1))]?.focus(); }, 0);
  };

  const handleChangeStop = (idx, val) => {
    setStops((prev) => prev.map((s, i) => (i === idx ? val : s)));
    setStopPlaces((prev) => prev.map((p, i) => (i === idx ? null : p)));
    setDistanceKm("");
    setDriveMinutes("");
    setOutboundDriveMinutes("");
    setReturnDriveMinutes("");
  };

  const filledStopCount = useMemo(
    () => stops.filter((s) => s.trim()).length,
    [stops],
  );

  const hasValidPickupSelection = useMemo(() => {
    return (
      !!pickupPlace?.placeId &&
      Number.isFinite(Number(pickupPlace?.lat)) &&
      Number.isFinite(Number(pickupPlace?.lng))
    );
  }, [pickupPlace]);

  const hasValidStopSelections = useMemo(() => {
    return stops.every((value, idx) => {
      const text = String(value || "").trim();

      if (!text) return true;

      const place = stopPlaces[idx];

      return (
        !!place?.placeId &&
        Number.isFinite(Number(place?.lat)) &&
        Number.isFinite(Number(place?.lng))
      );
    });
  }, [stops, stopPlaces]);

  const hasAtLeastOneSelectedStop = useMemo(() => {
    return stops.some((value, idx) => {
      const text = String(value || "").trim();
      const place = stopPlaces[idx];

      return (
        !!text &&
        !!place?.placeId &&
        Number.isFinite(Number(place?.lat)) &&
        Number.isFinite(Number(place?.lng))
      );
    });
  }, [stops, stopPlaces]);

  const showAddressSelectionWarning = !hasValidStopSelections;
  const hasUnselectedPickup = additionalPickupRows.some(row => !row.place?.placeId || !hasPlaceCoords(row.place));

  useEffect(() => {
    if (direction === "ONE_WAY") {
      setReturnDate(null);
      setReturnTimeOnly(null);
      setReturnPeriod("");
    }
  }, [direction]);

  useEffect(() => {
    const keyword = pickupAddress.trim();
    const lat = gpsLocation?.lat;
    const lng = gpsLocation?.lng;

    setPickupOptions([]);
    setPickupLoading(false);
    if (pickupPlace || keyword.length < 3) return;

    const cachedItems = getCachedAutocompleteItems(keyword, lat, lng);
    if (cachedItems) {
      setPickupOptions(cachedItems);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setPickupLoading(true);
      try {
        const googleItems = await searchPlaces(keyword, { lat, lng });
        if (!active) return;
        const mergedItems = mergeVietnamLocationOptions(keyword, googleItems);
        setPickupOptions(mergedItems);
        setCachedAutocompleteItems(keyword, lat, lng, mergedItems);
      } catch {
        if (active) setPickupOptions(mergeVietnamLocationOptions(keyword));
      } finally {
        if (active) setPickupLoading(false);
      }
    }, 400);

    return () => { active = false; clearTimeout(timer); };
  }, [pickupAddress, pickupPlace, gpsLocation?.lat, gpsLocation?.lng]);

  useEffect(() => {
    let active = true;
    stops.forEach((value, idx) => {
      const keyword = String(value || "").trim();
      const lat = gpsLocation?.lat;
      const lng = gpsLocation?.lng;

      if (stopAutocompleteTimersRef.current[idx]) {
        clearTimeout(stopAutocompleteTimersRef.current[idx]);
      }

      if (stopPlaces[idx] || keyword.length < 3) {
        setStopOptions((prev) =>
          prev.map((items, i) => (i === idx ? [] : items)),
        );
        setStopLoadingMap((prev) => ({ ...prev, [idx]: false }));
        return;
      }

      const cachedItems = getCachedAutocompleteItems(keyword, lat, lng);
      if (cachedItems) {
        setStopOptions((prev) =>
          prev.map((oldItems, i) => (i === idx ? cachedItems : oldItems)),
        );
        setStopLoadingMap((prev) => ({ ...prev, [idx]: false }));
        return;
      }

      stopAutocompleteTimersRef.current[idx] = setTimeout(async () => {
        try {
          setStopLoadingMap((prev) => ({ ...prev, [idx]: true }));

          const googleItems = await searchPlaces(keyword, { lat, lng });
          if (!active) return;
          const mergedItems = mergeVietnamLocationOptions(keyword, googleItems);

          setStopOptions((prev) =>
            prev.map((oldItems, i) => (i === idx ? mergedItems : oldItems)),
          );
          setCachedAutocompleteItems(keyword, lat, lng, mergedItems);
        } catch {
          if (active) setStopOptions((prev) =>
            prev.map((oldItems, i) => (i === idx ? mergeVietnamLocationOptions(keyword) : oldItems)),
          );
        } finally {
          if (active) setStopLoadingMap((prev) => ({ ...prev, [idx]: false }));
        }
      }, 400);
    });

    return () => {
      active = false;
      Object.values(stopAutocompleteTimersRef.current).forEach((timerId) => {
        clearTimeout(timerId);
      });
    };
  }, [stops, stopPlaces, gpsLocation?.lat, gpsLocation?.lng]);

  const pickupMs = useMemo(() => {
    const iso = pickupPeriod ? combineDateTime(pickupDate, pickupTimeOnly) : "";
    return iso ? new Date(iso).getTime() : NaN;
  }, [pickupDate, pickupTimeOnly, pickupPeriod]);

  const isPickupTimeInPast = useMemo(() => {
    if (!pickupDate || !pickupTimeOnly || !pickupPeriod) return false;
    return isDateTimeInPast(pickupDate, pickupTimeOnly);
  }, [pickupDate, pickupTimeOnly, pickupPeriod]);

  const returnMs = useMemo(() => {
    const iso = returnPeriod ? combineDateTime(returnDate, returnTimeOnly) : "";
    return iso ? new Date(iso).getTime() : NaN;
  }, [returnDate, returnTimeOnly, returnPeriod]);

  const numericDriveMinutes = Number(driveMinutes);
  const numericOutboundDriveMinutes = Number(outboundDriveMinutes);

  const isReturnTimeValid = useMemo(() => {
    if (direction !== "ROUND_TRIP") return true;

    if (!pickupDate || !pickupTimeOnly || !returnDate || !returnTimeOnly) {
      return false;
    }

    if (!Number.isFinite(numericOutboundDriveMinutes)) {
      return false;
    }

    const earliestReturnMs = pickupMs + numericOutboundDriveMinutes * 60000;

    return returnMs >= earliestReturnMs;
  }, [
    direction,
    pickupDate,
    pickupTimeOnly,
    returnDate,
    returnTimeOnly,
    pickupMs,
    returnMs,
    numericOutboundDriveMinutes,
  ]);

  const estimatedExtraMinutes = useMemo(() => {
    if (direction !== "ROUND_TRIP") return 0;

    if (
      !pickupDate ||
      !pickupTimeOnly ||
      !returnDate ||
      !returnTimeOnly ||
      !Number.isFinite(numericOutboundDriveMinutes)
    ) {
      return 0;
    }

    const totalGapMinutes = Math.max(
      0,
      Math.round((returnMs - pickupMs) / 60000),
    );

    const extraMinutes = totalGapMinutes - numericOutboundDriveMinutes;

    return Math.max(0, extraMinutes);
  }, [
    direction,
    pickupDate,
    pickupTimeOnly,
    returnDate,
    returnTimeOnly,
    pickupMs,
    returnMs,
    numericOutboundDriveMinutes,
  ]);

  const estimatedTripMinutes = useMemo(() => {
    if (!Number.isFinite(numericDriveMinutes)) return 0;

    if (direction !== "ROUND_TRIP") {
      return numericDriveMinutes;
    }

    return numericDriveMinutes + estimatedExtraMinutes;
  }, [direction, numericDriveMinutes, estimatedExtraMinutes]);

  const estimatedTripDurationLabel = useMemo(() => {
    if (!estimatedTripMinutes) return "";
    return formatDurationMinutes(estimatedTripMinutes);
  }, [estimatedTripMinutes]);

  // Khi thay input => reset quote
  useEffect(() => {
    setQuote(null);
  }, [
    destinationServiceMode,
    destinationAnchorAddress,
    tripConfig.destinationServiceConfig,
    pickupAddress,
    additionalPickupRows,
    stops,
    pickupDate,
    pickupTimeOnly,
    returnDate,
    returnTimeOnly,
    direction,
    carType,
    fuelPreference,
    distanceKm,
    driveMinutes,
    outboundDriveMinutes,
  ]);

  const quoteRemainingMs = useMemo(() => {
    if (!quote?.expiresAt) return 0;
    return Math.max(0, new Date(quote.expiresAt).getTime() - Date.now());
  }, [quote]);

  const isQuoteExpired = useMemo(() => {
    return !!quote?.expiresAt && quoteRemainingMs <= 0;
  }, [quote, quoteRemainingMs]);

  const quoteCountdownLabel = useMemo(() => {
    return formatCountdownLabel(quoteRemainingMs);
  }, [quoteRemainingMs]);

  const quoteRaw = quote?.raw || null;
  const otpRemainingMs = useMemo(() => {
    if (!otpDialogOpen || !otpSessionId || !otpExpiresAt) return 0;

    const expiresMs = new Date(otpExpiresAt).getTime();
    if (Number.isNaN(expiresMs)) return 0;

    return Math.max(0, expiresMs - otpNowTs);
  }, [otpDialogOpen, otpSessionId, otpExpiresAt, otpNowTs]);

  const otpCountdownLabel = useMemo(() => {
    return formatOtpCountdown(otpRemainingMs);
  }, [otpRemainingMs]);

  const isOtpExpired = !!otpSessionId && otpRemainingMs <= 0;

  useEffect(() => {
    if (!quote?.expiresAt) return;
    const t = setInterval(() => {
      setQuote((q) => (q ? { ...q } : q));
    }, 1000);
    return () => clearInterval(t);
  }, [quote?.expiresAt]);

  useEffect(() => {
    if (!otpDialogOpen || !otpSessionId || !otpExpiresAt) return;

    const t = setInterval(() => {
      setOtpNowTs(Date.now());
    }, 1000);

    return () => clearInterval(t);
  }, [otpDialogOpen, otpSessionId, otpExpiresAt]);

  const numericDistanceKm = Number(distanceKm);
  const isDistanceValid = useMemo(() => {
    if (!Number.isFinite(numericDistanceKm)) return false;
    return (
      numericDistanceKm >= minDistanceKm && numericDistanceKm <= maxDistanceKm
    );
  }, [numericDistanceKm, minDistanceKm, maxDistanceKm]);

  const isNameValid = Boolean(partner) || riderName.trim().length >= 2;

  const isPhoneValid = Boolean(partner) || isValidVietnamPhone(riderPhone);

  const currentStopsRef = useRef(stops);
  currentStopsRef.current = stops;
  const quoteRoutePoints = regionalRoutePoints(pickupPlace, [
    ...additionalPickupRows.map(row => row.place),
    ...stopPlaces.filter((_, index) => String(stops[index] || "").trim()),
  ]);
  const routeInputKey = JSON.stringify([pickupPlace, additionalPickupRows, stopPlaces, stops, direction]);
  const routeInputKeyRef = useRef(routeInputKey);
  routeInputKeyRef.current = routeInputKey;
  const [routeReadyKey, setRouteReadyKey] = useState("");
  const servicePickup = pickupPeriod ? combineDateTime(pickupDate,pickupTimeOnly) : "";
  const serviceReturn = returnPeriod ? combineDateTime(returnDate,returnTimeOnly) : "";
  const charterAvailable = destinationWindows(destinationConfig(tripConfig.destinationServiceConfig), direction, servicePickup, serviceReturn, outboundDriveMinutes, true).length > 0;
  const packageMode = charterAvailable ? destinationServiceMode : "STANDARD";
  useEffect(() => { if (!charterAvailable) setDestinationServiceMode("STANDARD"); }, [charterAvailable]);
  const lastFilledStopIndex = stops.findLastIndex(address => address.trim());
  const serviceAnchor = destinationAnchorAddress || stopPlaces[lastFilledStopIndex]?.fullAddress || stops[lastFilledStopIndex] || "";
  const quoteInputKey = JSON.stringify([packageMode,serviceAnchor,tripConfig.destinationServiceConfig,routeInputKey, pickupDate, pickupTimeOnly, pickupPeriod, returnDate, returnTimeOnly, returnPeriod, carType, fuelPreference, distanceKm, driveMinutes, outboundDriveMinutes]);
  const quoteInputKeyRef = useRef(quoteInputKey);
  quoteInputKeyRef.current = quoteInputKey;

  useEffect(() => {
    void refreshRouteFromPlaces(pickupPlace, stopPlaces, stops, direction, { silent: false, additionalPickupRows });
    return () => { latestRouteRequestRef.current += 1; };
  }, [pickupPlace, additionalPickupRows, stopPlaces, stops, direction]);

  const canEstimate =
    routeReadyKey === routeInputKey && !isRouteLoading &&
    !isLoadingConfig &&
    carTypeOptions.some(item => item.value === carType) &&
    hasValidPickupSelection && !hasUnselectedPickup &&
    hasAtLeastOneSelectedStop &&
    hasValidStopSelections &&
    pickupDate &&
    pickupTimeOnly &&
    pickupPeriod &&
    !isPickupTimeInPast &&
    direction &&
    carType &&
    (direction === "ONE_WAY"
      ? true
      : returnDate && returnTimeOnly && returnPeriod && isReturnTimeValid) &&
    isNameValid &&
    isPhoneValid &&
    isDistanceValid &&
    Number(driveMinutes) >= 0;

  const showNameError = submitTouched && !isNameValid;
  const showPhoneError = submitTouched && !isPhoneValid;

  const canCreateTrip =
    routeReadyKey === routeInputKey && !isRouteLoading && quote?.inputKey === quoteInputKey &&
    !isLoadingConfig && carTypeOptions.some(item => item.value === carType) && !!quote && !isQuoteExpired && isNameValid && isPhoneValid && !isCreating;

  const missingCreateTripHint = useMemo(() => {
    if (!quote || isQuoteExpired) return "";
    if (isNameValid && isPhoneValid) return "";
    if (!isNameValid && !isPhoneValid)
      return "Vui lòng nhập Tên và Số điện thoại để đặt chuyến.";
    if (!isNameValid) return "Vui lòng nhập Tên khách hàng để đặt chuyến.";
    return "Vui lòng nhập Số điện thoại để đặt chuyến.";
  }, [quote, isQuoteExpired, isNameValid, isPhoneValid]);

  const focusField = (ref) => {
    const el = ref?.current;
    if (!el) return;
    try {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch {
      // ignore
    }
    setTimeout(() => {
      try {
        el.focus();
      } catch {
        // ignore
      }
    }, 0);
  };

  const refreshRouteFromPlaces = async (
    nextPickupPlace,
    nextStopPlaces,
    nextStops,
    nextDirection,
    options = {},
  ) => {
    const { silent = false, additionalPickupRows: pickupRows = [] } = options;

    const requestId = Date.now() + Math.random();
    latestRouteRequestRef.current = requestId;
    const inputKey = routeInputKeyRef.current;
    setRouteReadyKey("");
    setDistanceKm("");
    setDriveMinutes("");
    setOutboundDriveMinutes("");
    setReturnDriveMinutes("");

    const hasPickupCoords =
      nextPickupPlace &&
      Number.isFinite(Number(nextPickupPlace.lat)) &&
      Number.isFinite(Number(nextPickupPlace.lng));

    const filledStops = nextStops.map((address, index) => ({ address, place: nextStopPlaces[index] }))
      .filter(({ address }) => address.trim());
    const hasAllStopsValid = filledStops.length > 0 && filledStops.every(({ place }) =>
      place && place.lat != null && place.lng != null &&
      Number.isFinite(Number(place.lat)) && Number.isFinite(Number(place.lng)));

    if (!hasPickupCoords || !hasAllStopsValid || pickupRows.some(row => !row.place || !hasPlaceCoords(row.place))) {
      if (latestRouteRequestRef.current === requestId && routeInputKeyRef.current === inputKey) {
        setDistanceKm("");
        setDriveMinutes("");
        setOutboundDriveMinutes("");
        setIsRouteLoading(false);
      }
      return;
    }

    try {
      setIsRouteLoading(true);
      const validStops = filledStops.map(({ place }) => ({ lat: Number(place.lat), lng: Number(place.lng) }));

      let points = [
        {
          lat: Number(nextPickupPlace.lat),
          lng: Number(nextPickupPlace.lng),
        },
        ...pickupRows.map(({ place }) => ({ lat: Number(place.lat), lng: Number(place.lng) })),
        ...validStops,
      ];

      const returnPickupCount = nextDirection === "ROUND_TRIP" && pickupRows.length ? pickupRows.length + 1 : undefined;
      if (nextDirection === "ROUND_TRIP" && returnPickupCount === undefined) {
        points.push({
          lat: Number(nextPickupPlace.lat),
          lng: Number(nextPickupPlace.lng),
        });
      }

      const route = await getRoute(points, returnPickupCount);

      // ✅ Chỉ request mới nhất mới được quyền update UI
      if (latestRouteRequestRef.current !== requestId || routeInputKeyRef.current !== inputKey) {
        return;
      }

      setRouteReadyKey(inputKey);

      if (Number.isFinite(Number(route?.distanceKm))) {
        setDistanceKm(String(route.distanceKm));
      } else {
        setDistanceKm("");
      }

      if (Number.isFinite(Number(route?.durationMinutes))) {
        setDriveMinutes(String(route.durationMinutes));
      } else {
        setDriveMinutes("");
      }

      const resolvedOutboundMinutes =
        route?.outboundDurationMinutes ??
        route?.outboundDuration ??
        route?.outboundMinutes ??
        null;

      const resolvedReturnMinutes =
        route?.returnDurationMinutes ??
        route?.returnDuration ??
        route?.returnMinutes ??
        null;

      if (Number.isFinite(Number(resolvedOutboundMinutes))) {
        setOutboundDriveMinutes(String(resolvedOutboundMinutes));
      } else if (
        nextDirection === "ROUND_TRIP" &&
        Number.isFinite(Number(route?.durationMinutes))
      ) {
        setOutboundDriveMinutes(
          String(Math.round(Number(route.durationMinutes) / 2)),
        );
      } else {
        setOutboundDriveMinutes("");
      }

      if (Number.isFinite(Number(resolvedReturnMinutes))) {
        setReturnDriveMinutes(String(resolvedReturnMinutes));
      } else if (nextDirection === "ROUND_TRIP") {
        setReturnDriveMinutes("");
      } else {
        setReturnDriveMinutes("");
      }
    } catch (e) {
      if (latestRouteRequestRef.current !== requestId || routeInputKeyRef.current !== inputKey) {
        return;
      }

      if (!silent) {
        setToast({
          open: true,
          severity: "warning",
          message:
            e?.message || "Không lấy được quãng đường thực tế từ bản đồ.",
        });
      }
    } finally {
      if (latestRouteRequestRef.current === requestId && routeInputKeyRef.current === inputKey) {
        setIsRouteLoading(false);
      }
    }
  };

  const resetFormAfterSuccess = () => {
    pickupSelectionRequestRef.current += 1;
    setPickupAddress("");
    setPickupPlace(null);
    setPickupOptions([]);
    setAdditionalPickupRows([]);
    setStops([""]);
    setStopPlaces([null]);
    setStopOptions([[]]);
    setStopLoadingMap({});
    setPickupDate(null);
    setPickupTimeOnly(null);
    setPickupPeriod("");
    setReturnPeriod("");
    setReturnDate(null);
    setReturnTimeOnly(null);
    setDirection("ONE_WAY");
    setCarType(carTypeOptions[0]?.value || "");
    setFuelPreference("ANY");

    // Reset về rỗng để effect auto fill nạp lại từ session nếu user đã login
    setRiderName("");
    setRiderPhone("");
    setNote("");

    setDistanceKm("");
    setDriveMinutes("");
    setOutboundDriveMinutes("");

    setQuote(null);
    setSubmitTouched(false);

    const scroller = getScrollEl();
    if (scroller) scroller.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectPickupPlace = async (_, option) => {
    const requestId = ++pickupSelectionRequestRef.current;
    if (!option?.placeId) {
      setPickupPlace(null);
      setDistanceKm("");
      setDriveMinutes("");
      setOutboundDriveMinutes("");
      return;
    }

    try {
      setPickupLoading(true);

      const rawDetail = hasPlaceCoords(option)
        ? option
        : await getPlaceDetail(option.placeId);

      if (pickupSelectionRequestRef.current !== requestId) return;
      const detail = normalizeSelectedPlace(option, rawDetail);
      if (!detail.fullAddress || !hasPlaceCoords(detail)) throw new Error("Chưa xác minh được địa chỉ. Vui lòng chọn lại.");

      setPickupPlace(detail);
      setPickupAddress(detail.fullAddress || "");
      setPickupOptions([]);

    } catch (e) {
      if (pickupSelectionRequestRef.current !== requestId) return;
      setToast({
        open: true,
        severity: "error",
        message: e?.message || "Không lấy được chi tiết điểm đón.",
      });
    } finally {
      if (pickupSelectionRequestRef.current === requestId) setPickupLoading(false);
    }
  };

  const handleSelectStopPlace = async (idx, option) => {
    if (!option?.placeId) {
      const nextStopPlaces = stopPlaces.map((p, i) => (i === idx ? null : p));

      setStopPlaces(nextStopPlaces);
      setStops((prev) => prev.map((value, i) => (i === idx ? "" : value)));
      setStopOptions((prev) =>
        prev.map((items, i) => (i === idx ? [] : items)),
      );
      setDistanceKm("");
      setDriveMinutes("");
      setOutboundDriveMinutes("");

      return;
    }

    try {
      setStopLoadingMap((prev) => ({ ...prev, [idx]: true }));

      const rawDetail = hasPlaceCoords(option)
        ? option
        : await getPlaceDetail(option.placeId);

      if (currentStopsRef.current !== stops) return;
      const detail = normalizeSelectedPlace(option, rawDetail);

      const nextStopPlaces = stopPlaces.map((p, i) => (i === idx ? detail : p));

      setStopPlaces(nextStopPlaces);
      setStops((prev) =>
        prev.map((value, i) => (i === idx ? detail.fullAddress || "" : value)),
      );
      setStopOptions((prev) =>
        prev.map((items, i) => (i === idx ? [] : items)),
      );

    } catch (e) {
      setToast({
        open: true,
        severity: "error",
        message: e?.message || "Không lấy được chi tiết điểm đến.",
      });
    } finally {
      setStopLoadingMap((prev) => ({ ...prev, [idx]: false }));
    }
  };

  const handleEstimate = async () => {
    if (!pickupPeriod || (direction === "ROUND_TRIP" && !returnPeriod)) {
      setToast({ open: true, severity: "warning", message: "Vui lòng chọn buổi sáng hoặc chiều/tối cho giờ đón và giờ về." });
      return;
    }
    if (!hasValidPickupSelection || hasUnselectedPickup) {
      setToast({
        open: true,
        severity: "warning",
        message: ADDRESS_SELECTION_WARNING,
      });
      return;
    }

    if (isPickupTimeInPast) {
      setToast({
        open: true,
        severity: "warning",
        message: "Không được chọn thời gian đón trong quá khứ.",
      });
      return;
    }

    if (!isDistanceValid) {
      setToast({
        open: true,
        severity: "warning",
        message: `Quãng đường phải từ ${minDistanceKm} km đến ${maxDistanceKm} km.`,
      });
      return;
    }

    if (!canEstimate || isEstimating) return;
    const inputKey = quoteInputKeyRef.current;
    setIsEstimating(true);
    try {
      const payload = {
        routePricingPoints: quoteRoutePoints,
        ...(additionalPickups.length ? { additionalPickups } : {}),
        destinationServiceMode: packageMode, destinationAnchorAddress: serviceAnchor,
        carType,
        fuelPreference,
        direction,
        pickupTime: pickupPeriod ? combineDateTime(pickupDate, pickupTimeOnly) : "",
        returnTime:
          direction === "ROUND_TRIP"
            ? (returnPeriod ? combineDateTime(returnDate, returnTimeOnly) : "")
            : null,
        distanceKm: Number(distanceKm),
        driveMinutes: Number(driveMinutes),
        outboundDriveMinutes:
          direction === "ROUND_TRIP"
            ? Number(outboundDriveMinutes)
            : Number(driveMinutes),
      };

      payload.historyContext = {
        pickupAddress: pickupPlace?.fullAddress || pickupAddress.trim(),
        stops: stops.map((address, index) => stopPlaces[index]?.fullAddress || String(address || "").trim()).filter(Boolean),
        customerName: riderName.trim(), customerPhone: riderPhone.trim(),
      };
      const data = await quotePrice(payload);
      if (quoteInputKeyRef.current !== inputKey) return;
      if (additionalPickups.length && data?.additionalPickups?.length !== additionalPickups.length) {
        throw new Error("Tính giá nhiều điểm đón chưa khả dụng. Vui lòng thử lại sau.");
      }
      if (payload.destinationServiceMode === "CHARTER" && data?.destinationService?.selectionMode !== "CHARTER") throw new Error("Gói Bao xe đang được cập nhật. Vui lòng tải lại và tính giá lại.");

      const now = Date.now();
      const nextQuote = {
        inputKey,
        quoteId: "qt_" + now,
        totalPrice: data.finalPrice,
        expiresAt: data.quoteExpiresAt || new Date(now + quoteExpireSeconds * 1000).toISOString(),
        raw: data,
      };

      setQuote(nextQuote);

      if (typeof window !== "undefined" && window.fbq) {
        window.fbq("track", "Search", {
          content_category: "Trip Quote",
          content_type: "service",
          car_type: carType,
          trip_direction: direction,
          distance_km: Number(distanceKm),
          value: Number(data.finalPrice || 0),
          currency: "VND",
        });
      }

      setToast({
        open: true,
        severity: "success",
        message: "Tính giá thành công.",
      });

      setTimeout(() => {
        try {
          quoteSummaryRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        } catch {
          // ignore
        }

        setTimeout(() => {
          try {
            createTripButtonRef.current?.focus();
          } catch {
            // ignore
          }
        }, 350);
      }, 50);
    } catch (e) {
      if (quoteInputKeyRef.current !== inputKey) return;
      setToast({
        open: true,
        severity: "error",
        message: e?.message || "Tính giá thất bại.",
      });
    } finally {
      setIsEstimating(false);
    }
  };

  const buildTripPayload = () => {
    if (!pickupPeriod || (direction === "ROUND_TRIP" && !returnPeriod)) {
      throw new Error("Vui lòng chọn buổi sáng hoặc chiều/tối cho giờ đón và giờ về.");
    }
    if (!hasValidPickupSelection || hasUnselectedPickup) {
      throw new Error(ADDRESS_SELECTION_WARNING);
    }

    const selectedStops = stops
      .map((text, idx) => ({
        text: String(text || "").trim(),
        place: stopPlaces[idx] || null,
      }))
      .filter((item) => item.text);

    if (selectedStops.length === 0) {
      throw new Error("Vui lòng nhập ít nhất 1 điểm đến.");
    }

    if (selectedStops.length > maxStops) {
      throw new Error(`Số điểm đến vượt quá giới hạn ${maxStops} điểm.`);
    }

    const hasInvalidStop = selectedStops.some(
      (item) =>
        !item.place?.placeId ||
        !Number.isFinite(Number(item.place?.lat)) ||
        !Number.isFinite(Number(item.place?.lng)),
    );

    if (hasInvalidStop) {
      throw new Error("Vui lòng chọn đầy đủ các điểm đến từ danh sách gợi ý.");
    }

    if (isPickupTimeInPast) {
      throw new Error("Không được chọn thời gian đón trong quá khứ.");
    }

    if (!isDistanceValid) {
      throw new Error(
        `Quãng đường phải từ ${minDistanceKm} km đến ${maxDistanceKm} km.`,
      );
    }

    const cleanedStops = selectedStops
      .map((item) => item.place?.fullAddress || item.text)
      .filter(Boolean);

    const pickupFullAddress =
      pickupPlace?.fullAddress || String(pickupAddress || "").trim();

    const dropoffAddress = cleanedStops[cleanedStops.length - 1] || "";
    const finalNote = note?.trim() || null;

    const safeTotalDriveMinutes = Number(driveMinutes);
    const safeOutboundDriveMinutes =
      direction === "ROUND_TRIP"
        ? Number(outboundDriveMinutes)
        : Number(driveMinutes);

    const safeReturnDriveMinutes =
      direction === "ROUND_TRIP" ? Number(returnDriveMinutes) : 0;

    const safeEstimatedDurationMinutes =
      direction === "ROUND_TRIP"
        ? Number(estimatedTripMinutes)
        : Number(driveMinutes);

    return {
      pickupAddress: pickupFullAddress,
      dropoffAddress,
      stops: cleanedStops,
      pickupTime: pickupPeriod ? combineDateTime(pickupDate, pickupTimeOnly) : "",
      returnTime:
        direction === "ROUND_TRIP"
          ? (returnPeriod ? combineDateTime(returnDate, returnTimeOnly) : "")
          : null,
      direction,
      carType,
      fuelPreference,
      distanceKm: Number(distanceKm),

      totalDriveMinutes: safeTotalDriveMinutes,
      driveMinutes: safeTotalDriveMinutes,

      outboundDriveMinutes: safeOutboundDriveMinutes,
      returnDriveMinutes: safeReturnDriveMinutes,

      estimatedDurationMinutes: safeEstimatedDurationMinutes,

      destinationServiceMode: packageMode, destinationAnchorAddress: serviceAnchor,
      routePricingPoints: quoteRoutePoints,
      ...(additionalPickups.length ? { additionalPickups } : {}),
      regionalPricingSignature: quote.raw?.regionalPricingSignature,
      destinationServiceSignature: quote.raw?.destinationServiceSignature,
      fareEstimate: quote.totalPrice,
      quoteToken: quote?.raw?.quoteToken,
      bookingRequestId: quote?.raw?.quoteToken || quote?.quoteId,
      quoteHistoryToken: quote.raw?.quoteHistoryToken,
      riderName,
      riderPhone,
      note: finalNote,
    };
  };

  const guestVerifiedTokenRef = useRef("");
  const guestVerifiedUserRef = useRef(null);
  const guestOtpVerified=Boolean(guestVerifiedTokenRef.current);
  const resetOtpDialogState = () => {
    guestVerifiedTokenRef.current="";
    guestVerifiedUserRef.current=null;
    setOtpDialogOpen(false);
    setOtpSessionId("");
    setOtpCode("");
    setOtpExpiresAt(null);
    setOtpNowTs(Date.now());
    setOtpLoading(false);
    setOtpErrorMsg("");
    setPendingTripPayload(null);
  };

  const handleOpenGuestOtpDialog = async (payload) => {
    try {
      setOtpLoading(true);
      setOtpErrorMsg("");
      setPendingTripPayload(payload);

      const res = await requestOtp(riderPhone.trim());

      const fallbackExpiresAt = new Date(Date.now() + 180 * 1000).toISOString();

      const nextExpiresAt =
        res?.expiresAt ||
        res?.expires_at ||
        (res?.expiresIn
          ? new Date(Date.now() + Number(res.expiresIn) * 1000).toISOString()
          : null) ||
        (res?.ttlSeconds
          ? new Date(Date.now() + Number(res.ttlSeconds) * 1000).toISOString()
          : null) ||
        fallbackExpiresAt;

      setOtpSessionId(res.session_id || "");
      setOtpExpiresAt(nextExpiresAt);
      setOtpNowTs(Date.now());
      setOtpCode("");
      setOtpDialogOpen(true);
    } catch (e) {
      setToast({
        open: true,
        severity: "error",
        message: e?.message || "Không gửi được OTP.",
      });
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyGuestOtpAndCreateTrip = async () => {
    let authenticated=false;
    try {
      setOtpLoading(true);
      setOtpErrorMsg("");

      if (!pendingTripPayload)throw new Error("Thiếu dữ liệu chuyến đi. Vui lòng thao tác lại.");
      if(!guestVerifiedTokenRef.current){
        if(!otpSessionId)throw new Error("Thiếu phiên OTP. Vui lòng yêu cầu mã mới.");
        if(isOtpExpired)throw new Error("Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.");
        if(!otpCode.trim())throw new Error("Vui lòng nhập mã OTP.");
        const verifyRes=await verifyOtp(otpSessionId,otpCode.trim());
        if(!verifyRes?.access_token)throw new Error("Không nhận được phiên đăng nhập.");
        // Save before getMe/createTrip: this OTP is consumed even if either request fails.
        guestVerifiedTokenRef.current=verifyRes.access_token;
        guestVerifiedUserRef.current=verifyRes.user?.id ? verifyRes.user : null;
      }
      const token=guestVerifiedTokenRef.current;
      const me = guestVerifiedUserRef.current || await getMe(token);
      login(token, me);
      authenticated=true;
      const payload=pendingTripPayload;
      resetOtpDialogState();
      if(!quote || Date.now()>=new Date(quote.expiresAt).getTime() || quoteInputKeyRef.current!==quote.inputKey){
        setQuote(null);
        setToast({open:true,severity:"warning",message:"Đã xác thực số điện thoại. Vui lòng tính lại giá và xác nhận đặt chuyến; không cần nhập OTP lại."});
        return;
      }
      setIsCreating(true);
      const res = await createTrip(payload);

      const tripId =
        res?.trip?.id ||
        res?.tripId ||
        res?.data?.trip?.id ||
        res?.data?.tripId ||
        "";

      try { trackGoogleAdsConversion(); } catch { /* Booking succeeded even if conversion reporting fails. */ }

      if (typeof window !== "undefined" && window.fbq) {
        try { window.fbq("track", "Lead", {
          value: quote.totalPrice,
          currency: "VND",
        }); } catch { /* Do not interrupt navigation after booking. */ }
      }

      finishCreatedTrip(tripId);

      resetOtpDialogState();
    } catch (e) {
      if(authenticated){
        setToast({open:true,severity:"error",message:e?.message || "Chưa tạo được chuyến. Vui lòng kiểm tra lại."});
      }else setOtpErrorMsg(e?.message || "Chưa tải được tài khoản. Bấm xác nhận để thử lại; không cần OTP mới.");
    } finally {
      setOtpLoading(false);
      setIsCreating(false);
    }
  };

  const handleCreateTrip = async () => {
    if (isCreating || otpLoading) return;

    setSubmitTouched(true);

    if (!quote || isQuoteExpired || quote.inputKey !== quoteInputKey || routeReadyKey !== routeInputKey || isRouteLoading) {
      setToast({
        open: true,
        severity: "warning",
        message: "Giá đã hết hạn hoặc chưa tính giá. Vui lòng tính lại.",
      });
      return;
    }

    if (!isNameValid) {
      focusField(riderNameRef);
      return;
    }

    if (!isPhoneValid) {
      focusField(riderPhoneRef);
      return;
    }

    let payload = null;

    try {
      payload = buildTripPayload();
    } catch (e) {
      setToast({
        open: true,
        severity: "warning",
        message: e?.message || "Dữ liệu chuyến đi chưa hợp lệ.",
      });
      return;
    }

    if (!user && !partner) {
      await handleOpenGuestOtpDialog(payload);
      return;
    }

    setIsCreating(true);
    try {
      const res = await (partner ? partner.createTrip({...payload,riderName:"",riderPhone:""}) : createTrip(payload));

      const tripId =
        res?.trip?.id ||
        res?.tripId ||
        res?.data?.trip?.id ||
        res?.data?.tripId ||
        "";

      try { trackGoogleAdsConversion(); } catch { /* Booking succeeded even if conversion reporting fails. */ }

      if (typeof window !== "undefined" && window.fbq) {
        try { window.fbq("track", "Lead", {
          value: quote.totalPrice,
          currency: "VND",
        }); } catch { /* Do not interrupt navigation after booking. */ }
      }

      finishCreatedTrip(tripId);
    } catch (e) {
      setToast({
        open: true,
        severity: "error",
        message: e?.message || "Tạo chuyến thất bại.",
      });
    } finally {
      setIsCreating(false);
    }
  };

  // ✅ Back to top: nghe scroll của scroll container, không nghe window
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const scroller = getScrollEl();
    if (!scroller) return;

    const onScroll = () => {
      setShowBackToTop(scroller.scrollTop > 300);
    };

    scroller.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    return () => scroller.removeEventListener("scroll", onScroll);
  }, []);

  const handleBackToTop = () => {
    const scroller = getScrollEl();
    if (!scroller) return;
    scroller.scrollTo({ top: 0, behavior: "smooth" });
  };

  function finishCreatedTrip(tripId) {
    resetFormAfterSuccess();
    // Embedded Admin booking opens the created trip without leaving its selected company.
    if (partner?.onCreated) { partner.onCreated(tripId); return; }
    partner?.onSuccessClosed?.();
    const basePath=partner ? partner.successPath || '/chuyen-xe' : '/ho-so';
    const destination=tripId ? (basePath==='/chuyen-xe' ? `${basePath}/${encodeURIComponent(tripId)}` : `${basePath}?focusTripId=${encodeURIComponent(tripId)}&justCreated=1`) : basePath;
    navigate(destination,{replace:true,state:{focusTripId:tripId,justCreated:true}});
  }

  return (
    <Container maxWidth={false} sx={{ px: 0 }}>
      <Box sx={{ maxWidth: 900, mx: "auto", px: { xs: 2, sm: 3 }, py: 3 }}>
        <Card
          elevation={0}
          sx={{
            borderRadius: 3,
            bgcolor: "white",
            border: "1px solid rgba(0,0,0,0.08)",
            boxShadow: "0 16px 50px rgba(0,0,0,0.10)",
          }}
        >
          <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                }}
              >
                <Typography sx={{ fontWeight: 900, fontSize: 18 }}>
                  Đặt xe
                </Typography>

                {isLoadingConfig && (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <CircularProgress size={16} />
                    <Typography variant="body2" sx={{ opacity: 0.7 }}>
                      Đang tải cấu hình...
                    </Typography>
                  </Stack>
                )}
              </Box>

              {location.state?.source === "seo-route" &&
                location.state?.routeFrom &&
                location.state?.routeTo && (
                  <Alert severity="info">
                    Bạn đang xem tuyến {location.state.routeFrom} →{" "}
                    {location.state.routeTo}. Hãy chọn địa chỉ đón và trả cụ thể
                    từ danh sách gợi ý để hệ thống tính giá chính xác.
                  </Alert>
                )}

              {/* 1) Lộ trình */}
              <Stack spacing={1.2}>
                <Typography
                  sx={{ fontWeight: 800, fontSize: 13, opacity: 0.85 }}
                >
                  Lộ trình
                </Typography>

                <Stack direction="row" alignItems="center" justifyContent="space-between">
                  <Typography sx={{ fontWeight: 800, fontSize: 13 }}>Điểm đón</Typography>
                  <Button
                    startIcon={<AddIcon />}
                    size="small"
                    disabled={!canAddPickup}
                    sx={{ textTransform: "none", fontWeight: 900 }}
                    onClick={() => {
                      const id = nextPickupId.current++;
                      setAdditionalPickupRows(rows => [...rows, { id, address: "", place: null }]);
                    }}
                  >
                    Thêm điểm đón
                  </Button>
                </Stack>

                <Stack direction="row" spacing={1} alignItems="flex-start">
                <Autocomplete
                  fullWidth
                  freeSolo
                  options={pickupOptions}
                  getOptionKey={option => option?.placeId || option}
                  loading={pickupLoading}
                  value={pickupPlace}
                  inputValue={pickupAddress}
                  onInputChange={(_, value, reason) => {
                    if (reason === "input") {
                      pickupSelectionRequestRef.current += 1;
                      setPickupAddress(value);
                      setPickupPlace(null);
                      setDistanceKm("");
                      setDriveMinutes("");
                      setOutboundDriveMinutes("");
                    }

                    if (reason === "clear") {
                      pickupSelectionRequestRef.current += 1;
                      setPickupAddress("");
                      setPickupPlace(null);
                      setPickupOptions([]);
                      setDistanceKm("");
                      setDriveMinutes("");
                      setOutboundDriveMinutes("");
                    }
                  }}
                  onChange={handleSelectPickupPlace}
                  getOptionLabel={(option) => {
                    if (typeof option === "string") return option;
                    return (
                      option?.fullAddress ||
                      option?.description ||
                      option?.name ||
                      ""
                    );
                  }}
                  filterOptions={(x) => x}
                  noOptionsText={
                    pickupAddress.trim().length < 3
                      ? "Nhập ít nhất 3 ký tự để tìm địa chỉ"
                      : "Không có gợi ý phù hợp"
                  }
                  loadingText="Đang tìm địa chỉ..."
                  isOptionEqualToValue={(option, value) =>
                    option?.placeId === value?.placeId
                  }
                  renderOption={(props, option) => (
                    <Box component="li" {...props}>
                      <Stack spacing={0.25}>
                        <Typography sx={{ fontWeight: 800, fontSize: 14 }}>
                          {option.name ||
                            option.shortAddress ||
                            option.fullAddress}
                        </Typography>
                        {!!option.maskedAddress && (
                          <Typography variant="body2" sx={{ opacity: 0.75 }}>
                            {option.maskedAddress}
                          </Typography>
                        )}
                      </Stack>
                    </Box>
                  )}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label={pickupCount > 1 ? "Điểm đón 1" : "Điểm đón"}
                      fullWidth
                      size="small"
                      inputRef={pickupInputRef}
                      placeholder="Nhập địa chỉ đón chính xác"
                      error={Boolean(pickupAddress.trim()) && !hasValidPickupSelection}
                      helperText={pickupAddress.trim() && !hasValidPickupSelection ? ADDRESS_SELECTION_WARNING : undefined}
                    />
                  )}
                />
                  <PickupOrderButtons index={0} count={pickupCount} onMove={handleMovePickup} disabled={isCreating} />
                </Stack>

                {additionalPickupRows.map((row, index) => (
                  <AdditionalPickupField
                    key={row.id}
                    row={row}
                    number={index + 2}
                    gps={gpsLocation}
                    normalizePlace={normalizeSelectedPlace}
                    orderControls={<PickupOrderButtons index={index + 1} count={pickupCount} onMove={handleMovePickup} disabled={isCreating} />}
                    onChange={value => setAdditionalPickupRows(rows =>
                      rows.map(item => item.id === row.id ? { ...item, ...value } : item))}
                    onRemove={() => setAdditionalPickupRows(rows => rows.filter(item => item.id !== row.id))}
                  />
                ))}

                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                >
                  <Typography sx={{ fontWeight: 800, fontSize: 13 }}>
                    Điểm đến
                  </Typography>

                  <Button
                    onClick={handleAddStop}
                    startIcon={<AddIcon />}
                    size="small"
                    disabled={stops.length >= maxStops || pickupCount + stops.length >= MAX_OUTBOUND_POINTS}
                    sx={{
                      textTransform: "none",
                      fontWeight: 900,
                      borderRadius: 2,
                    }}
                  >
                    Thêm điểm đến
                  </Button>
                </Stack>

                {filledStopCount > 2 && (
                  <Typography variant="body2" sx={{ opacity: 0.75 }}>
                    Tổng số điểm đến: <b>{filledStopCount}</b>
                  </Typography>
                )}

                <Box>
                  <Stack spacing={1}>
                    {stops.map((s, idx) => (
                      <Stack
                        key={idx}
                        direction="row"
                        spacing={1}
                        alignItems="flex-start"
                      >
                        <Autocomplete
                          freeSolo
                          disablePortal
                          options={stopOptions[idx] || []}
                          loading={!!stopLoadingMap[idx]}
                          value={stopPlaces[idx] || null}
                          inputValue={s}
                          onChange={(_, option) =>
                            handleSelectStopPlace(idx, option)
                          }
                          getOptionLabel={(option) => {
                            if (typeof option === "string") return option;
                            return (
                              option?.fullAddress ||
                              option?.description ||
                              option?.name ||
                              ""
                            );
                          }}
                          filterOptions={(x) => x}
                          noOptionsText={
                            String(s || "").trim().length < 3
                              ? "Nhập ít nhất 3 ký tự để tìm địa chỉ"
                              : "Không có gợi ý phù hợp"
                          }
                          loadingText="Đang tìm địa chỉ..."
                          getOptionKey={option => option?.placeId || option}
                          isOptionEqualToValue={(option, value) =>
                            option?.placeId === value?.placeId
                          }
                          fullWidth
                          renderOption={(props, option) => (
                            <Box component="li" {...props}>
                              <Stack spacing={0.25}>
                                <Typography
                                  sx={{ fontWeight: 800, fontSize: 14 }}
                                >
                                  {option.name ||
                                    option.shortAddress ||
                                    option.fullAddress}
                                </Typography>
                                {!!option.maskedAddress && (
                                  <Typography
                                    variant="body2"
                                    sx={{ opacity: 0.75 }}
                                  >
                                    {option.maskedAddress}
                                  </Typography>
                                )}
                              </Stack>
                            </Box>
                          )}
                          renderInput={(params) => (
                            <TextField
                              {...params}
                              label={`Điểm đến ${idx + 1}`}
                              fullWidth
                              size="small"
                              placeholder="Nhập địa chỉ đến chính xác"
                              inputProps={{
                                ...params.inputProps,
                                autoComplete: "new-password",
                              }}
                              onChange={(e) => {
                                const value = e.target.value;
                                handleChangeStop(idx, value);

                                if (!value.trim()) {
                                  setStopOptions((prev) =>
                                    prev.map((items, i) =>
                                      i === idx ? [] : items,
                                    ),
                                  );
                                }
                              }}
                            />
                          )}
                        />

                        {stops.length > 1 && (
                          <Stack spacing={0}>
                            {[-1, 1].map((offset) => (
                              <IconButton key={offset} size="small"
                                aria-label={`Chuyển điểm đến ${idx + 1} ${offset < 0 ? "lên" : "xuống"}`}
                                title={offset < 0 ? "Chuyển lên" : "Chuyển xuống"}
                                disabled={idx + offset < 0 || idx + offset >= stops.length}
                                onClick={() => handleMoveStop(idx, offset)}
                                sx={{ minWidth: 32, minHeight: 32 }}>
                                {offset < 0 ? "↑" : "↓"}
                              </IconButton>
                            ))}
                          </Stack>
                        )}

                        <IconButton
                          onClick={() => handleRemoveStop(idx)}
                          disabled={stops.length === 1}
                          size="small"
                          aria-label="Xóa điểm"
                          sx={{ mt: 0.5 }}
                        >
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    ))}
                  </Stack>
                </Box>

                <Stack spacing={0.6}>
                  <Typography variant="body2" sx={{ opacity: 0.78 }}>
                    {BOOKING_ADDRESS_HINT}
                  </Typography>

                  {showAddressSelectionWarning && (
                    <Typography
                      variant="body2"
                      sx={{ color: "warning.main", fontWeight: 800 }}
                    >
                      {ADDRESS_SELECTION_WARNING}
                    </Typography>
                  )}
                </Stack>

                {direction === "ROUND_TRIP" && (
                  <Chip
                    label={returnPickupNotice(pickupCount)}
                    size="small"
                    sx={{ fontWeight: 800, alignSelf: "flex-start", maxWidth: "100%", height: "auto",
                      "& .MuiChip-label": { whiteSpace: "normal", py: 0.5 } }}
                  />
                )}
              </Stack>

              <Divider />

              {/* 2) Thời gian + Loại chuyến */}
              <Stack spacing={1.2}>
                <Typography
                  sx={{ fontWeight: 800, fontSize: 13, opacity: 0.85 }}
                >
                  Thời gian & Loại chuyến
                </Typography>

                <ToggleButtonGroup
                  value={direction}
                  exclusive
                  onChange={(_, v) => v && setDirection(v)}
                  size="small"
                  sx={{
                    bgcolor: "rgba(0,0,0,0.04)",
                    borderRadius: 2,
                    "& .MuiToggleButton-root": {
                      textTransform: "none",
                      border: 0,
                      px: 1.6,
                      fontWeight: 900,
                    },
                  }}
                >
                  <ToggleButton value="ONE_WAY">Một chiều</ToggleButton>
                  <ToggleButton value="ROUND_TRIP">Khứ hồi</ToggleButton>
                </ToggleButtonGroup>

                <LocalizationProvider
                  dateAdapter={AdapterDayjs}
                  adapterLocale="vi"
                >
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1.2}>
                    <DatePicker
                      label="Ngày đón khách"
                      value={pickupDate}
                      format="DD/MM/YYYY"
                      dayOfWeekFormatter={formatWeekdayHeader}
                      onChange={(newValue) => setPickupDate(newValue)}
                      slotProps={{
                        textField: { fullWidth: true, size: "small" },
                      }}
                    />
                    <BookingTimeSelect label="Giờ đón"
                      value={pickupTimeOnly} onChange={setPickupTimeOnly}
                      period={pickupPeriod} onPeriodChange={setPickupPeriod} />
                  </Stack>
                  {pickupDate && pickupTimeOnly && isPickupTimeInPast && (
                    <Typography
                      variant="body2"
                      sx={{ color: "error.main", fontWeight: 800 }}
                    >
                      Không được chọn thời gian đón trong quá khứ.
                    </Typography>
                  )}
                </LocalizationProvider>

                {direction === "ROUND_TRIP" && (
                  <LocalizationProvider
                    dateAdapter={AdapterDayjs}
                    adapterLocale="vi"
                  >
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      spacing={1.2}
                    >
                      <DatePicker
                        label="Ngày quay về"
                        value={returnDate}
                        format="DD/MM/YYYY"
                        dayOfWeekFormatter={formatWeekdayHeader}
                        onChange={(newValue) => setReturnDate(newValue)}
                        slotProps={{
                          textField: { fullWidth: true, size: "small" },
                        }}
                      />
                    <BookingTimeSelect label="Giờ bắt đầu quay về"
                      value={returnTimeOnly} onChange={setReturnTimeOnly}
                      period={returnPeriod} onPeriodChange={setReturnPeriod} />
                    </Stack>
                  </LocalizationProvider>
                )}

                {direction === "ROUND_TRIP" &&
                  pickupDate &&
                  pickupTimeOnly &&
                  (!returnDate || !returnTimeOnly) && (
                    <Typography
                      variant="body2"
                      sx={{ color: "error.main", fontWeight: 800 }}
                    >
                      Vui lòng chọn thời gian quay về để tính giá khứ hồi
                    </Typography>
                  )}

                {direction === "ROUND_TRIP" &&
                  pickupDate &&
                  pickupTimeOnly &&
                  returnDate &&
                  returnTimeOnly && pickupPeriod && returnPeriod &&
                  !isReturnTimeValid && (
                    <Typography
                      variant="body2"
                      sx={{ color: "error.main", fontWeight: 800 }}
                    >
                      Giờ quay về phải sau thời điểm xe dự kiến đã tới điểm đến.
                    </Typography>
                  )}
              </Stack>

              <Divider />

              {/* 3) Loại xe */}
              <Stack spacing={1.2}>
                <Typography
                  sx={{ fontWeight: 800, fontSize: 13, opacity: 0.85 }}
                >
                  Loại xe
                </Typography>
                <FormControl fullWidth size="small">
                  <InputLabel>Chọn loại xe</InputLabel>
                  <Select
                    disabled={isLoadingConfig || !carTypeOptions.length}
                    label="Chọn loại xe"
                    value={carType}
                    onChange={(e) => setCarType(e.target.value)}
                  >
                    {carTypeOptions.map((item) => (
                      <MenuItem key={item.value} value={item.value}>
                        {item.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {!isLoadingConfig && !carTypeOptions.length && <Alert severity="info">Hiện chưa có loại xe nhận đặt. Vui lòng thử lại sau hoặc liên hệ hỗ trợ.</Alert>}
                <FormControl fullWidth size="small">
                  <InputLabel>Loại nhiên liệu</InputLabel>
                  <Select
                    label="Loại nhiên liệu"
                    value={fuelPreference}
                    onChange={(e) => setFuelPreference(e.target.value)}
                  >
                    {FUEL_PREFERENCE_OPTIONS.map((item) => (
                      <MenuItem key={item.value} value={item.value}>
                        {item.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <Typography variant="caption" sx={{ opacity: 0.7 }}>
                  Chọn “Không yêu cầu” để có nhiều tài xế phù hợp hơn.
                </Typography>
              </Stack>

              <Divider />

              {/* 3.5) Thông tin quãng đường (read-only) */}
              <Stack spacing={1.2}>
                <Typography
                  sx={{ fontWeight: 800, fontSize: 13, opacity: 0.85 }}
                >
                  Thông tin quãng đường
                </Typography>

                {distanceKm && driveMinutes ? (
                  <Stack spacing={0.5}>
                    <Typography sx={{ fontWeight: 700 }}>
                      Quãng đường dự kiến: {distanceKm} km
                    </Typography>

                    <Typography sx={{ fontWeight: 700 }}>
                      Thời gian chuyến đi dự kiến:{" "}
                      {estimatedTripDurationLabel ||
                        formatDurationMinutes(driveMinutes)}
                    </Typography>

                    <Typography variant="body2" sx={{ opacity: 0.65 }}>
                      Thông tin được hệ thống tính tự động từ lộ trình bản đồ và
                      loại chuyến bạn đã chọn.
                    </Typography>

                    {direction === "ROUND_TRIP" &&
                      !!returnDate &&
                      !!returnTimeOnly && (
                        <Typography variant="body2" sx={{ opacity: 0.6 }}>
                          Đối với chuyến khứ hồi, hệ thống ước tính tổng thời
                          gian theo lộ trình và giờ quay về bạn đã chọn.
                        </Typography>
                      )}
                  </Stack>
                ) : (
                  <Typography variant="body2" sx={{ opacity: 0.7 }}>
                    Chọn điểm đón và ít nhất 1 điểm đến từ gợi ý để hệ thống tự
                    tính quãng đường.
                  </Typography>
                )}

                {isRouteLoading && (
                  <Typography
                    variant="body2"
                    sx={{ opacity: 0.75, fontWeight: 700 }}
                  >
                    Đang tính lộ trình...
                  </Typography>
                )}
              </Stack>

              <Divider />

              {/* 4) Thông tin khách */}
              <Stack spacing={1.2}>
                <Typography
                  sx={{ fontWeight: 800, fontSize: 13, opacity: 0.85 }}
                >
                  {partner ? "Ghi chú điều phối" : "Thông tin khách"}
                </Typography>

                {!partner && <TextField
                  label="Tên khách hàng"
                  value={riderName}
                  onChange={(e) => setRiderName(e.target.value)}
                  fullWidth
                  size="small"
                  placeholder="Ví dụ: Nguyễn Văn A"
                  inputRef={riderNameRef}
                  error={showNameError}
                  helperText={
                    showNameError
                      ? "Vui lòng nhập tên (tối thiểu 2 ký tự)."
                      : ""
                  }
                />}

                {!partner && <TextField
                  label="Số điện thoại"
                  value={riderPhone}
                  onChange={(e) =>
                    setRiderPhone(e.target.value.replace(/[^\d]/g, ""))
                  }
                  fullWidth
                  size="small"
                  placeholder="Ví dụ: 0901234567"
                  inputProps={{ inputMode: "numeric" }}
                  inputRef={riderPhoneRef}
                  error={showPhoneError}
                  helperText={
                    showPhoneError ? "Vui lòng nhập đúng số điện thoại." : ""
                  }
                />}

                <TextField
                  label="Ghi chú (tuỳ chọn)"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  fullWidth
                  size="small"
                  multiline
                  minRows={3}
                  placeholder={
                    tripConfig?.riderBookingNotePlaceholder ||
                    DEFAULT_PUBLIC_CONFIG.tripConfig.riderBookingNotePlaceholder
                  }
                />
              </Stack>

              <Divider />

<DestinationService config={tripConfig.destinationServiceConfig} direction={direction} pickup={servicePickup} returnTime={serviceReturn} outboundMinutes={outboundDriveMinutes} anchor={serviceAnchor} onAnchor={setDestinationAnchorAddress} mode={packageMode} onMode={setDestinationServiceMode} />
              {/* Actions */}
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.2}
                justifyContent="space-between"
              >
                <Button
                  variant="contained"
                  disabled={!canEstimate || isEstimating}
                  onClick={handleEstimate}
                  sx={{
                    textTransform: "none",
                    borderRadius: 2.5,
                    fontWeight: 900,
                    px: 3,
                    py: 1.1,
                  }}
                >
                  {isEstimating ? "Đang tính giá..." : "Tính giá"}
                </Button>
                {!canEstimate && (
                  <Stack spacing={0.4}>
                    {[
                      hasUnselectedPickup && "Vui lòng chọn địa chỉ cho từng điểm đón, hoặc xóa ô chưa dùng.",
                      showAddressSelectionWarning &&
                        "Vui lòng chọn địa chỉ từ danh sách gợi ý.",
                      (!pickupDate || !pickupTimeOnly || !pickupPeriod) &&
                        "Vui lòng chọn thời gian đón khách.",
                      direction === "ROUND_TRIP" &&
                        (!returnDate || !returnTimeOnly || !returnPeriod) &&
                        "Vui lòng chọn thời gian quay về.",
                      isPickupTimeInPast &&
                        "Không được chọn thời gian trong quá khứ.",
                      !isDistanceValid &&
                        `Quãng đường phải tối thiểu ${minDistanceKm} km.`,
                      !isNameValid && "Vui lòng nhập tên khách hàng.",
                      !isPhoneValid && "Vui lòng nhập đúng số điện thoại.",
                    ]
                      .filter((msg) => typeof msg === "string")
                      .map((msg) => (
                        <Typography
                          key={msg}
                          variant="body2"
                          sx={{
                            color: "error.main",
                            fontWeight: 800,
                          }}
                        >
                          • {msg}
                        </Typography>
                      ))}
                  </Stack>
                )}
                {quote && isQuoteExpired && (
                  <Typography
                    variant="body2"
                    sx={{ color: "error.main", fontWeight: 800 }}
                  >
                    Giá đã hết hạn, vui lòng tính lại
                  </Typography>
                )}
              </Stack>
            </Stack>
          </CardContent>
        </Card>

        {/* Sticky CTA: chỉ hiện sau khi có quote hợp lệ */}
        {quote && !isQuoteExpired && (
          <Box
            ref={quoteSummaryRef}
            sx={{
              mt: 2,
              p: 2,
              borderRadius: 3,
              bgcolor: "white",
              border: "1px solid rgba(0,0,0,0.08)",
              boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
              scrollMarginTop: { xs: 90, sm: 110 },
            }}
          >
            <Stack spacing={1}>
              <Typography sx={{ fontWeight: 900 }}>Giá cuối</Typography>

              <Typography sx={{ fontWeight: 900, fontSize: 20 }}>
                {formatVND(quote.totalPrice)}
              </Typography>

              {Number(quote.raw?.fuelSurchargeAmount || 0) > 0 && (
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  Đã gồm phụ thu xe xăng {quote.raw?.fuelSurchargePercent}%: {formatVND(quote.raw?.fuelSurchargeAmount)}
                </Typography>
              )}

              {Number(quote.raw?.holidaySurchargePercent || 0) > 0 && (
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    Đã gồm phụ thu lễ, Tết{quote.raw.holidaySurcharge?.breakdown?.length > 1 ? "" : " "+quote.raw.holidaySurchargePercent+"%"}: {formatVND(quote.raw.holidaySurchargeAmount)}
                  </Typography>
                  {quote.raw.holidaySurcharge?.details?.length ? (
                    [...quote.raw.holidaySurcharge.details, ...(quote.raw.holidaySurcharge.notes || [])].map((line,i) => (
                      <Typography key={i} variant="body2" color="text.secondary" sx={{mt:0.5}}>{line}</Typography>
                    ))
                  ) : <Typography variant="body2" color="text.secondary">{quote.raw.holidaySurchargeDescription}</Typography>}
                </Box>
              )}

              <ServiceSummary snapshot={quote.raw?.destinationService} quote config={tripConfig.destinationServiceConfig} />
              <Box sx={{ mt: 0.5, mb: 1.5 }}>


                <Typography
                  variant="body2"
                  sx={{ opacity: 0.75, fontWeight: 600 }}
                >
                  💡 Đi càng xa, giá mỗi km càng rẻ
                </Typography>
              </Box>

              <Button
                variant="contained"
                disabled={!canCreateTrip || otpLoading}
                onClick={handleCreateTrip}
                ref={createTripButtonRef}
                sx={{
                  mt: 1,
                  textTransform: "none",
                  borderRadius: 2.5,
                  fontWeight: 900,
                  py: 1.2,
                }}
              >
                {isCreating
                  ? "Đang tạo..."
                  : otpLoading
                    ? "Đang gửi OTP..."
                    : "Đặt chuyến ngay"}
              </Button>

              {!!missingCreateTripHint && (
                <Typography
                  variant="caption"
                  sx={{ opacity: 0.75, fontWeight: 800 }}
                >
                  {missingCreateTripHint}
                </Typography>
              )}

              <Typography
                variant="caption"
                sx={{ opacity: 0.65, fontWeight: 700 }}
              >
                ⏳ Giữ giá trong {quoteCountdownLabel}
              </Typography>
            </Stack>
          </Box>
        )}

        {/* Tải ứng dụng: đặt sau luồng booking để không cạnh tranh với CTA chính */}
        {!partner && <Box
          component="section"
          aria-labelledby="booking-app-download-title"
          sx={{
            mt: 2,
            p: { xs: 2, sm: 2.5 },
            borderRadius: 3,
            color: "white",
            background:
              "linear-gradient(135deg, #18263a 0%, #243b55 55%, #ff6b00 145%)",
            border: "1px solid rgba(255,255,255,0.10)",
            boxShadow: "0 12px 32px rgba(24,38,58,0.18)",
          }}
        >
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={{ xs: 1.75, sm: 2.5 }}
            alignItems={{ xs: "stretch", sm: "center" }}
            justifyContent="space-between"
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography
                id="booking-app-download-title"
                sx={{ fontWeight: 900, fontSize: { xs: 18, sm: 20 } }}
              >
                Đặt xe nhanh hơn trên ứng dụng
              </Typography>
              <Typography
                variant="body2"
                sx={{ mt: 0.5, color: "rgba(255,255,255,0.78)" }}
              >
                Theo dõi chuyến đi, nhận thông báo và quản lý lịch sử đặt xe.
              </Typography>
            </Box>

            <Stack
              direction="row"
              spacing={1}
              sx={{ flexShrink: 0, width: { xs: "100%", sm: "auto" } }}
            >
              <Button
                component="a"
                href={appStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="outlined"
                startIcon={<AppleIcon />}
                aria-label="Tải GoViet247 trên App Store"
                sx={{
                  flex: { xs: 1, sm: "initial" },
                  minWidth: 0,
                  minHeight: 46,
                  px: { xs: 1, sm: 2 },
                  color: "white",
                  borderColor: "#22c55e",
                  bgcolor: "rgba(255,255,255,0.10)",
                  textTransform: "none",
                  whiteSpace: "nowrap",
                  borderRadius: 2.5,
                  fontWeight: 900,
                  "&:hover": {
                    borderColor: "#4ade80",
                    bgcolor: "rgba(255,255,255,0.18)",
                  },
                }}
              >
                App Store
              </Button>

              <Button
                component="a"
                href={playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="outlined"
                startIcon={<AndroidIcon />}
                aria-label="Tải GoViet247 trên Google Play"
                sx={{
                  flex: { xs: 1, sm: "initial" },
                  minWidth: 0,
                  minHeight: 46,
                  px: { xs: 1, sm: 2 },
                  color: "white",
                  borderColor: "#22c55e",
                  bgcolor: "rgba(255,255,255,0.10)",
                  textTransform: "none",
                  whiteSpace: "nowrap",
                  borderRadius: 2.5,
                  fontWeight: 900,
                  "&:hover": {
                    borderColor: "#4ade80",
                    bgcolor: "rgba(255,255,255,0.18)",
                  },
                }}
              >
                Google Play
              </Button>
            </Stack>
          </Stack>
        </Box>}
      </Box>

      {/* Back to top button */}
      {showBackToTop && (
        <Tooltip title="Lên đầu trang" placement="left">
          <IconButton
            onClick={handleBackToTop}
            sx={{
              position: "fixed",
              right: 18,
              bottom:
                (quote && !isQuoteExpired ? 120 : 70) +
                ZALO_BTN_HEIGHT +
                ZALO_BTN_MARGIN,
              zIndex: 1600,
              bgcolor: "rgba(255,255,255,0.92)",
              border: "1px solid rgba(0,0,0,0.10)",
              boxShadow: "0 10px 24px rgba(0,0,0,0.18)",
              "&:hover": { bgcolor: "white" },
            }}
            aria-label="Lên đầu trang"
          >
            <KeyboardArrowUpIcon />
          </IconButton>
        </Tooltip>
      )}



      <Dialog
        open={otpDialogOpen}
        onClose={() => {
          if (otpLoading) return;
          resetOtpDialogState();
        }}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle sx={{ fontWeight: 900 }}>
          Xác thực số điện thoại
        </DialogTitle>

        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            <Typography sx={{ opacity: 0.85 }}>
              Vui lòng nhập mã OTP để hoàn tất đặt chuyến.
            </Typography>

            <TextField
              label="Số điện thoại"
              value={riderPhone}
              fullWidth
              disabled
              size="small"
            />

            {!!otpErrorMsg && (
              <Alert severity="error" variant="filled">
                {otpErrorMsg}
              </Alert>
            )}

            {guestOtpVerified ? (<Alert severity="success">Số điện thoại đã xác thực. Bấm Tiếp tục đặt chuyến, không cần OTP mới.</Alert>) : !isOtpExpired ? (
              <Alert severity="success">
                OTP đã được gửi. Nhập mã trong {otpCountdownLabel}.
              </Alert>
            ) : (
              <Alert severity="warning">
                OTP đã hết hạn. Vui lòng gửi lại mã.
              </Alert>
            )}

            <TextField
              label="Nhập mã OTP"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/[^\d]/g, ""))}
              fullWidth
              size="small"
              placeholder="6 chữ số"
              inputProps={{ inputMode: "numeric" }}
              disabled={otpLoading || isOtpExpired || guestOtpVerified}
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 2.5, pb: 2 }}>
          <Button
            onClick={() => {
              resetOtpDialogState();
            }}
            disabled={otpLoading}
            sx={{ textTransform: "none", fontWeight: 800 }}
          >
            Huỷ
          </Button>

          {isOtpExpired && !guestOtpVerified && (
            <Button
              variant="outlined"
              onClick={() => handleOpenGuestOtpDialog(pendingTripPayload)}
              disabled={otpLoading}
              sx={{ textTransform: "none", fontWeight: 800 }}
            >
              {otpLoading ? "Đang gửi..." : "Gửi lại mã"}
            </Button>
          )}

          <Button
            variant="contained"
            onClick={handleVerifyGuestOtpAndCreateTrip}
            disabled={otpLoading || (isOtpExpired && !guestOtpVerified)}
            sx={{ textTransform: "none", fontWeight: 900 }}
          >
            {otpLoading ? "Đang xác nhận..." : guestOtpVerified ? "Tiếp tục đặt chuyến" : "Xác nhận OTP"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Toast */}
      <Snackbar
        open={toast.open}
        autoHideDuration={3500}
        onClose={() => setToast((t) => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
        style={{
          top: HEADER_H + 10,
          zIndex: 20000,
        }}
      >
        <Alert
          onClose={() => setToast((t) => ({ ...t, open: false }))}
          severity={toast.severity}
          variant="filled"
          sx={{ fontWeight: 800 }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Container>
  );
}
