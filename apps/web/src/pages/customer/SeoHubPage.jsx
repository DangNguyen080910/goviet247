// Path: goviet247/apps/web/src/pages/customer/SeoHubPage.jsx

import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import {
  Box,
  Button,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { useSeoRouteCatalog } from "../../hooks/useSeoRouteCatalog";
import { getPublicSystemConfig } from "../../api/systemConfig";

/*
 * Các route tổng quát này được dùng làm Hub SEO.
 * Không hiển thị chúng như một tuyến xe con trong danh sách.
 */
const GENERIC_ROUTE_KEYS = new Set([
  "xe-lien-tinh",
  "xe-tu-tp-hcm-di-cac-tinh",
  "xe-tu-cac-tinh-ve-tp-hcm",
  "thue-xe-di-tinh",
  "xe-di-tinh",
  "taxi-di-tinh",
  "taxi-duong-dai",
  "xe-rieng-di-tinh",
  "xe-tien-chuyen",
  "xe-rieng-gia-tien-chuyen",
  "xe-ve-que",
]);

/*
 * Số tuyến hiển thị trên mỗi trang.
 *
 * Không nên đưa toàn bộ hơn 6.000 URL vào cùng một trang vì:
 * - DOM sẽ quá lớn
 * - Trang tải chậm
 * - Google khó đánh giá cấu trúc
 *
 * Mỗi trang 120 link là đủ mạnh cho internal link và vẫn nhẹ.
 */
const ROUTES_PER_PAGE = 120;

/*
 * Các tên thường dùng để chỉ TP.HCM.
 */
const HCM_NAMES = new Set([
  "tp.hcm",
  "tp hcm",
  "tphcm",
  "hcm",
  "sài gòn",
  "sai gon",
  "thành phố hồ chí minh",
  "ho chi minh",
]);

const HUB_CONFIGS = {
  "inter-province": {
    path: "/xe-lien-tinh",

    badge: "GoViet247 • Xe liên tỉnh",

    title: "Xe liên tỉnh, xe riêng đưa đón tận nơi",

    description:
      "Danh sách các tuyến xe liên tỉnh của GoViet247, bao gồm TP.HCM đi các tỉnh, các tỉnh về TP.HCM và nhiều tuyến tỉnh đi tỉnh theo nhu cầu.",

    heading: "Danh sách tuyến xe liên tỉnh",

    intro:
      "Chọn tuyến phù hợp để xem thông tin hành trình, thời gian di chuyển tham khảo và đặt xe riêng. GoViet247 hỗ trợ xe 5 chỗ, 7 chỗ và 16 chỗ, không ghép khách.",

    emptyText: "Hiện chưa tìm thấy tuyến xe liên tỉnh phù hợp.",

    filter: () => true,
  },

  "from-hcm": {
    path: "/tp-hcm-di-cac-tinh",

    badge: "GoViet247 • TP.HCM đi tỉnh",

    title: "Xe từ TP.HCM đi các tỉnh, xe riêng giá rõ ràng",

    description:
      "Tổng hợp các tuyến xe từ TP.HCM, HCM và Sài Gòn đi các tỉnh, thành phố, khu du lịch, sân bay, khu công nghiệp và địa điểm nổi bật.",

    heading: "Các tuyến từ TP.HCM đi tỉnh",

    intro:
      "GoViet247 hỗ trợ đón tận nơi tại TP.HCM, biết giá trước khi đặt, không cần đặt cọc và thanh toán sau khi hoàn thành chuyến.",

    emptyText: "Hiện chưa tìm thấy tuyến từ TP.HCM đi tỉnh phù hợp.",

    filter: (route) => isHcmLocation(route.from),
  },

  "to-hcm": {
    path: "/cac-tinh-di-tp-hcm",

    badge: "GoViet247 • Tỉnh về TP.HCM",

    title: "Xe từ các tỉnh về TP.HCM, đón tận nơi",

    description:
      "Tổng hợp các tuyến xe từ tỉnh, thành phố, khu du lịch và sân bay về TP.HCM. Xe riêng không ghép khách, hỗ trợ đưa đón tận nơi.",

    heading: "Các tuyến từ tỉnh về TP.HCM",

    intro:
      "Chọn điểm khởi hành để xem tuyến xe về TP.HCM. Giá được báo trước khi đặt và có thể lựa chọn xe 5 chỗ, 7 chỗ hoặc 16 chỗ.",

    emptyText: "Hiện chưa tìm thấy tuyến từ tỉnh về TP.HCM phù hợp.",

    filter: (route) => isHcmLocation(route.to),
  },

  rental: {
    path: "/thue-xe-di-tinh",

    badge: "GoViet247 • Thuê xe đi tỉnh",

    title: "Thuê xe đi tỉnh, xe riêng 5 chỗ, 7 chỗ, 16 chỗ",

    description:
      "Danh sách các tuyến thuê xe đi tỉnh, thuê xe riêng đường dài, thuê xe một chiều, khứ hồi, xe có tài xế và xe đưa đón tận nơi.",

    heading: "Các tuyến thuê xe đi tỉnh",

    intro:
      "GoViet247 hỗ trợ thuê xe riêng đi du lịch, công tác, thăm người thân hoặc về quê. Không ghép khách, không đặt cọc và thanh toán sau chuyến đi.",

    emptyText: "Hiện chưa tìm thấy tuyến thuê xe đi tỉnh phù hợp.",

    filter: (route) => {
      const searchableText = [
        route.key,
        route.path,
        route.title,
        route.description,
        route.routeText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        searchableText.includes("thuê xe") ||
        searchableText.includes("thue-xe") ||
        searchableText.includes("xe riêng") ||
        searchableText.includes("xe-rieng")
      );
    },
  },

  "car-5-seat": {
    path: "/xe-5-cho",

    badge: "GoViet247 • Xe 5 chỗ đi tỉnh",

    title: "Xe 5 chỗ đi tỉnh, xe riêng đưa đón tận nơi",

    description:
      "Tổng hợp các tuyến xe 5 chỗ đi tỉnh dành cho cá nhân, cặp đôi, gia đình nhỏ và khách công tác. Xe riêng không ghép khách, biết giá trước khi đặt.",

    heading: "Danh sách tuyến xe 5 chỗ đi tỉnh",

    intro:
      "Xe 5 chỗ phù hợp hành trình liên tỉnh cần sự riêng tư, linh hoạt và thoải mái. GoViet247 hỗ trợ đưa đón tận nơi, không đặt cọc và thanh toán sau chuyến đi.",

    emptyText: "Hiện chưa tìm thấy tuyến xe 5 chỗ phù hợp.",

    filter: (route) => {
      const searchableText = [
        route.key,
        route.path,
        route.title,
        route.description,
        route.routeText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        searchableText.includes("5 chỗ") ||
        searchableText.includes("5 cho") ||
        searchableText.includes("xe-5-cho")
      );
    },
  },

  "car-7-seat": {
    path: "/xe-7-cho",

    badge: "GoViet247 • Xe 7 chỗ đi tỉnh",

    title: "Xe 7 chỗ đi tỉnh, phù hợp gia đình và nhóm nhỏ",

    description:
      "Tổng hợp các tuyến xe 7 chỗ đi tỉnh dành cho gia đình, nhóm bạn và khách có nhiều hành lý. Xe riêng, không ghép khách và đưa đón tận nơi.",

    heading: "Danh sách tuyến xe 7 chỗ đi tỉnh",

    intro:
      "Xe 7 chỗ mang lại không gian rộng rãi cho hành trình đường dài, du lịch, công tác hoặc về quê. Khách biết giá trước khi đặt và chủ động lịch trình.",

    emptyText: "Hiện chưa tìm thấy tuyến xe 7 chỗ phù hợp.",

    filter: (route) => {
      const searchableText = [
        route.key,
        route.path,
        route.title,
        route.description,
        route.routeText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        searchableText.includes("7 chỗ") ||
        searchableText.includes("7 cho") ||
        searchableText.includes("xe-7-cho")
      );
    },
  },

  "car-16-seat": {
    path: "/xe-16-cho",

    badge: "GoViet247 • Xe 16 chỗ đi tỉnh",

    title: "Xe 16 chỗ đi tỉnh, phù hợp nhóm và đoàn khách",

    description:
      "Tổng hợp các tuyến xe 16 chỗ đi tỉnh phục vụ nhóm bạn, gia đình đông người, công ty và đoàn du lịch. Xe riêng có tài xế, lịch trình linh hoạt.",

    heading: "Danh sách tuyến xe 16 chỗ đi tỉnh",

    intro:
      "Xe 16 chỗ phù hợp hành trình du lịch, công tác, team building, sự kiện và đưa đón đoàn khách. GoViet247 hỗ trợ đón trả tận nơi và hoạt động 24/7.",

    emptyText: "Hiện chưa tìm thấy tuyến xe 16 chỗ phù hợp.",

    filter: (route) => {
      const searchableText = [
        route.key,
        route.path,
        route.title,
        route.description,
        route.routeText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        searchableText.includes("16 chỗ") ||
        searchableText.includes("16 cho") ||
        searchableText.includes("xe-16-cho")
      );
    },
  },

  tourism: {
    path: "/xe-di-du-lich",

    badge: "GoViet247 • Xe riêng đi du lịch",

    title: "Xe đi du lịch, xe riêng đưa đón tận nơi",

    description:
      "Tổng hợp các tuyến xe riêng đi du lịch dành cho gia đình, nhóm bạn và đoàn khách. Không ghép khách, chủ động lịch trình và biết giá trước khi đặt.",

    heading: "Danh sách tuyến xe đi du lịch",

    intro:
      "Dịch vụ phù hợp cho khách đi biển, nghỉ dưỡng, tham quan và khám phá các điểm đến nổi tiếng. Hỗ trợ xe 5 chỗ, 7 chỗ và 16 chỗ.",

    emptyText: "Hiện chưa tìm thấy tuyến xe du lịch phù hợp.",

    filter: (route) => {
      const searchableText = [
        route.key,
        route.path,
        route.title,
        route.description,
        route.routeText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        searchableText.includes("du lịch") ||
        searchableText.includes("du lich") ||
        searchableText.includes("tham quan") ||
        searchableText.includes("nghỉ dưỡng") ||
        searchableText.includes("nghi duong")
      );
    },
  },

  business: {
    path: "/xe-di-cong-tac",

    badge: "GoViet247 • Xe riêng đi công tác",

    title: "Xe đi công tác, đưa đón đúng giờ và tận nơi",

    description:
      "Tổng hợp các tuyến xe riêng phục vụ khách đi công tác, gặp đối tác, làm việc tại khu công nghiệp hoặc di chuyển liên tỉnh trong ngày.",

    heading: "Danh sách tuyến xe đi công tác",

    intro:
      "Xe riêng giúp khách chủ động thời gian, không phải chờ ghép khách và thuận tiện khi cần di chuyển nhiều địa điểm trong hành trình.",

    emptyText: "Hiện chưa tìm thấy tuyến xe công tác phù hợp.",

    filter: (route) => {
      const searchableText = [
        route.key,
        route.path,
        route.title,
        route.description,
        route.routeText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        searchableText.includes("công tác") ||
        searchableText.includes("cong tac") ||
        searchableText.includes("gặp đối tác") ||
        searchableText.includes("gap doi tac") ||
        searchableText.includes("khu công nghiệp") ||
        searchableText.includes("khu cong nghiep")
      );
    },
  },

  airport: {
    path: "/xe-dua-don-san-bay",

    badge: "GoViet247 • Xe đưa đón sân bay",

    title: "Xe đưa đón sân bay Tân Sơn Nhất đi tỉnh | Xe riêng 5, 7, 16 chỗ",

    description:
      "Đặt xe riêng đưa đón sân bay Tân Sơn Nhất đi tỉnh và từ các tỉnh về sân bay. Xem giá trước, chọn đúng nhà ga, không ghép khách, không đặt cọc.",

    heading: "Danh sách tuyến xe đưa đón sân bay",

    intro:
      "Chọn nhà ga Tân Sơn Nhất theo vé máy bay, địa chỉ đón trả và loại xe phù hợp. Danh sách bên dưới cũng hỗ trợ tìm các tuyến sân bay khác.",

    emptyText: "Hiện chưa tìm thấy tuyến xe sân bay phù hợp.",

    filter: (route) => {
      const searchableText = [
        route.key,
        route.path,
        route.from,
        route.to,
        route.title,
        route.description,
        route.routeText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        searchableText.includes("sân bay") ||
        searchableText.includes("san bay") ||
        searchableText.includes("tân sơn nhất") ||
        searchableText.includes("tan son nhat") ||
        searchableText.includes("cam ranh") ||
        searchableText.includes("long thành") ||
        searchableText.includes("long thanh")
      );
    },
  },

  resort: {
    path: "/xe-dua-don-resort",

    badge: "GoViet247 • Xe đưa đón resort",

    title: "Xe đưa đón resort, khách sạn và khu nghỉ dưỡng",

    description:
      "Tổng hợp các tuyến xe riêng đưa đón khách sạn, resort và khu nghỉ dưỡng. Phù hợp gia đình, nhóm bạn và khách cần hành trình riêng tư.",

    heading: "Danh sách tuyến xe đưa đón resort",

    intro:
      "GoViet247 hỗ trợ đón tận nhà và trả tận resort, khách sạn hoặc khu nghỉ dưỡng tại Hồ Tràm, Mũi Né, Đà Lạt, Nha Trang và nhiều điểm đến khác.",

    emptyText: "Hiện chưa tìm thấy tuyến xe resort phù hợp.",

    filter: (route) => {
      const searchableText = [
        route.key,
        route.path,
        route.from,
        route.to,
        route.title,
        route.description,
        route.routeText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        searchableText.includes("resort") ||
        searchableText.includes("khách sạn") ||
        searchableText.includes("khach san") ||
        searchableText.includes("nghỉ dưỡng") ||
        searchableText.includes("nghi duong")
      );
    },
  },
};

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function isHcmLocation(value) {
  return HCM_NAMES.has(normalizeText(value));
}

function isUsefulRoute(route) {
  if (!route?.key || !route?.path) return false;

  if (GENERIC_ROUTE_KEYS.has(route.key)) return false;

  const from = normalizeText(route.from);
  const to = normalizeText(route.to);

  const genericLocations = new Set([
    "",
    "các tỉnh",
    "cac tinh",
    "theo nhu cầu",
    "theo nhu cau",
    "liên tỉnh",
    "lien tinh",
  ]);

  if (genericLocations.has(from)) return false;
  if (genericLocations.has(to)) return false;

  return true;
}

function removeDuplicatePaths(routes) {
  const seenPaths = new Set();

  return routes.filter((route) => {
    if (seenPaths.has(route.path)) return false;

    seenPaths.add(route.path);
    return true;
  });
}

function sortRoutes(routes) {
  return [...routes].sort((a, b) => {
    const fromCompare = String(a.from || "").localeCompare(
      String(b.from || ""),
      "vi",
    );

    if (fromCompare !== 0) return fromCompare;

    return String(a.to || "").localeCompare(String(b.to || ""), "vi");
  });
}

function getPageNumber(search) {
  const searchParams = new URLSearchParams(search);
  const requestedPage = Number(searchParams.get("page"));

  if (!Number.isInteger(requestedPage) || requestedPage < 1) {
    return 1;
  }

  return requestedPage;
}

const AIRPORT_PHOTOS = [
  {
    "name": "Nhà ga T3",
    "alt": "Tòa nhà ga T3 Tân Sơn Nhất tháng 1 năm 2025",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Tan_Son_Nhat_Terminal_3_Jan_25%2C_2025.jpg/960px-Tan_Son_Nhat_Terminal_3_Jan_25%2C_2025.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Tan_Son_Nhat_Terminal_3_Jan_25%2C_2025.jpg",
    "author": "Biodin",
    "license": "CC BY 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
    "note": "Ảnh tư liệu trước khi khai thác; kiểm tra nhà ga trên vé hoặc với hãng bay."
  },
  {
    "name": "Nhà ga quốc tế T2",
    "alt": "Nhà ga quốc tế T2 Tân Sơn Nhất tháng 8 năm 2026",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Tan_Son_Nhat_International_Terminal_%2808.2026%29.jpg/960px-Tan_Son_Nhat_International_Terminal_%2808.2026%29.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Tan_Son_Nhat_International_Terminal_%2808.2026%29.jpg",
    "author": "Hwi.padam",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Khi đón khách quốc tế, dự phòng thời gian nhập cảnh và nhận hành lý."
  },
  {
    "name": "Sảnh đi nhà ga T3",
    "alt": "Tầng 3 nhà ga T3 Tân Sơn Nhất năm 2025",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/T%E1%BA%A7ng_3_Nh%C3%A0_Ga_T3_S%C3%A2n_Bay_T%C3%A2n_S%C6%A1n_Nh%E1%BA%A5t.jpg/960px-T%E1%BA%A7ng_3_Nh%C3%A0_Ga_T3_S%C3%A2n_Bay_T%C3%A2n_S%C6%A1n_Nh%E1%BA%A5t.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:T%E1%BA%A7ng_3_Nh%C3%A0_Ga_T3_S%C3%A2n_Bay_T%C3%A2n_S%C6%A1n_Nh%E1%BA%A5t.jpg",
    "author": "MinhVN123",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Khi ra sân bay, chọn đúng sảnh đi; điểm đón khách đến có thể khác sảnh đi."
  }
];
const AIRPORT_FAQS = [
  [
    "Tôi cần chọn T1, T2 hay T3?",
    "Kiểm tra nhà ga ghi trên vé, ứng dụng hoặc thông báo của hãng bay; chọn đúng nhà ga và chiều đón hoặc trả trên bản đồ."
  ],
  [
    "Máy bay đến trễ thì làm sao?",
    "Báo hỗ trợ hoặc tài xế sớm khi biết thay đổi; thống nhất giờ đón và kiểm tra điều kiện chờ nếu có."
  ],
  [
    "Đón khách quốc tế nên hẹn giờ nào?",
    "Dự phòng thời gian làm thủ tục nhập cảnh, nhận hành lý và ra điểm gặp xe. Không mặc định giờ hạ cánh là giờ có thể lên xe."
  ],
  [
    "Có thể đi thẳng từ sân bay về tỉnh không?",
    "Chọn nhà ga và địa chỉ cuối tại tỉnh để xem tuyến và giá; không cần ghép khách."
  ],
  [
    "Có cần đặt cọc không?",
    "Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến. Xem giá theo địa chỉ, loại xe và lịch đi trước khi đặt."
  ]
];

function AirportTravelGuide() {
  return (
    <Box component="section" sx={{ bgcolor: "#fff", border: "1px solid #e2e8f0", borderRadius: 3, p: { xs: 2, md: 3 }, my: 3 }}>
      <h2 style={styles.sectionTitle}>Hướng dẫn đưa đón sân bay Tân Sơn Nhất</h2>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" }, gap: 2 }}>
        {AIRPORT_PHOTOS.map((photo) => (
          <Box component="figure" key={photo.name} sx={{ m: 0, border: "1px solid #e2e8f0", borderRadius: 3, overflow: "hidden" }}>
            <Box component="img" src={photo.src} alt={photo.alt} loading="lazy" decoding="async" referrerPolicy="no-referrer"
              sx={{ width: "100%", display: "block", aspectRatio: "4/3", objectFit: "cover" }} />
            <Box component="figcaption" sx={{ p: 1.5, fontSize: 12, color: "#475569" }}>
              Ảnh tư liệu · <a href={photo.source}>{photo.author}</a> · <a href={photo.licenseUrl}>{photo.license}</a>
            </Box>
            <Box sx={{ px: 2, pb: 2 }}>
              <Typography component="h3" fontWeight={800}>{photo.name}</Typography>
              <Typography sx={{ mt: 1 }}>{photo.note}</Typography>
            </Box>
          </Box>
        ))}
      </Box>
      <h3>Đặt xe ra sân bay hoặc đón sau chuyến bay</h3>
      <ul>
        <li>Ra sân bay: nhập địa chỉ đón, nhà ga trên vé và giờ cần có mặt; dự phòng giao thông và thời gian làm thủ tục.</li>
        <li>Đón tại sân bay: gửi số chuyến bay, nhà ga, số hành khách và hành lý cho tài xế hoặc hỗ trợ; hẹn điểm gặp tại khu vực xe được phép đón.</li>
        <li>Nếu đi thẳng về tỉnh, chọn địa chỉ trả cuối cùng; nếu ghé thêm điểm, khai báo trước khi tính giá.</li>
      </ul>
      <h3>Xem giá và chọn loại xe</h3>
      <p>Giá phụ thuộc địa chỉ đón trả, loại xe, lịch đi và điểm ghé. Kiểm tra thời gian chờ nếu chuyến bay thay đổi. Nhập hành trình trên GoViet247 để xem giá trước khi xác nhận.</p>
      <ul>
        <li>Xe 5 chỗ: nhóm nhỏ ít hành lý.</li>
        <li>Xe 7 chỗ: gia đình hoặc khách có nhiều vali, tùy sức chứa thực tế.</li>
        <li>Xe 16 chỗ: đoàn đông, cần trao đổi trước số người và hành lý.</li>
      </ul>
      <h3>Câu hỏi thường gặp</h3>
      {AIRPORT_FAQS.map(([question, answer]) => (
        <Box key={question} sx={{ borderTop: "1px solid #e2e8f0", py: 1.5 }}>
          <Typography component="h4" fontWeight={800}>{question}</Typography>
          <Typography sx={{ mt: 0.5 }}>{answer}</Typography>
        </Box>
      ))}
      <p>Kiểm tra nhà ga và hướng dẫn hành khách tại <a href="https://airportsgn.com/" target="_blank" rel="noopener noreferrer">website sân bay Tân Sơn Nhất</a>.</p>
      <h3>Tuyến sân bay đi tỉnh phổ biến</h3>
      <ul>
        <li><Link to="/thue-xe-tu-san-bay-tan-son-nhat-di-can-tho">Xe sân bay Tân Sơn Nhất đi Cần Thơ</Link></li>
        <li><Link to="/xe-tu-nha-ga-t3-di-vung-tau">Xe nhà ga T3 đi Vũng Tàu</Link></li>
        <li><Link to="/phan-thiet-di-san-bay-tan-son-nhat">Xe Phan Thiết về sân bay Tân Sơn Nhất</Link></li>
      </ul>
      <Button component={Link} to="/dat-xe" variant="contained">Xem giá xe sân bay</Button>
    </Box>
  );
}

export default function SeoHubPage({ hubType }) {
  const SEO_ROUTES = useSeoRouteCatalog();
  const location = useLocation();
  const navigate = useNavigate();

  const [zaloPhone, setZaloPhone] = useState("0326184628");

  const appStoreUrl = "https://apps.apple.com/vn/app/goviet247/id6767422059";

  const playStoreUrl =
    "https://play.google.com/store/apps/details?id=com.goviet247.rider";

  const config = HUB_CONFIGS[hubType] || HUB_CONFIGS["inter-province"];

  const goToBookingPage = () => {
    navigate("/dat-xe", {
      state: {
        focusField: "pickup",
        source: "seo-hub",
      },
    });
  };

  const fakeInputSx = {
    flex: 1,
    minWidth: {
      xs: "100%",
      md: 220,
    },

    "& .MuiOutlinedInput-root": {
      height: 54,
      borderRadius: 2.5,
      bgcolor: "#ffffff",
      cursor: "pointer",
      transition: "transform 160ms ease, box-shadow 160ms ease",

      "& fieldset": {
        borderColor: "#fed7aa",
      },

      "&:hover": {
        transform: "translateY(-1px)",
        boxShadow: "0 8px 22px rgba(15,23,42,0.10)",
      },

      "&:hover fieldset": {
        borderColor: "#f97316",
      },
    },

    "& .MuiInputBase-input": {
      cursor: "pointer",
      fontWeight: 700,
    },
  };

  const filteredRoutes = useMemo(() => {
    const routes = SEO_ROUTES.filter(isUsefulRoute).filter(config.filter);

    return sortRoutes(removeDuplicatePaths(routes));
  }, [SEO_ROUTES, config]);

  const requestedPage = getPageNumber(location.search);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRoutes.length / ROUTES_PER_PAGE),
  );

  const currentPage = Math.min(requestedPage, totalPages);

  const currentRoutes = useMemo(() => {
    const startIndex = (currentPage - 1) * ROUTES_PER_PAGE;
    const endIndex = startIndex + ROUTES_PER_PAGE;

    return filteredRoutes.slice(startIndex, endIndex);
  }, [filteredRoutes, currentPage]);

  useEffect(() => {
    async function loadPublicConfig() {
      try {
        const cfg = await getPublicSystemConfig();

        setZaloPhone(
          cfg?.supportPhoneRider || cfg?.supportPhone || "0326184628",
        );
      } catch (error) {
        console.error("Load SEO Hub system config failed:", error);
      }
    }

    loadPublicConfig();
  }, []);

  /*
   * Cập nhật title, description, canonical và ItemList schema.
   */
  useEffect(() => {
    const pageSuffix = currentPage > 1 ? ` - Trang ${currentPage}` : "";

    document.title = `${config.title}${pageSuffix} | GoViet247`;

    let metaDescription = document.querySelector('meta[name="description"]');

    if (!metaDescription) {
      metaDescription = document.createElement("meta");
      metaDescription.setAttribute("name", "description");
      document.head.appendChild(metaDescription);
    }

    metaDescription.setAttribute(
      "content",
      `${config.description}${currentPage > 1 ? ` Trang ${currentPage}.` : ""}`,
    );

    let canonical = document.querySelector('link[rel="canonical"]');

    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }

    const canonicalUrl =
      currentPage > 1
        ? `https://goviet247.com${config.path}?page=${currentPage}`
        : `https://goviet247.com${config.path}`;

    canonical.setAttribute("href", canonicalUrl);

    const oldSchema = document.getElementById("seo-hub-item-list-schema");

    if (oldSchema) {
      oldSchema.remove();
    }

    const schema = {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${config.title}${pageSuffix}`,
      description: config.description,
      url: canonicalUrl,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: currentRoutes.length,
        itemListElement: currentRoutes.map((route, index) => ({
          "@type": "ListItem",
          position: (currentPage - 1) * ROUTES_PER_PAGE + index + 1,
          name: route.title || `${route.from} đi ${route.to}`,
          url: `https://goviet247.com/${route.path}`,
        })),
      },
    };

    const script = document.createElement("script");
    script.id = "seo-hub-item-list-schema";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(schema);

    document.head.appendChild(script);

    return () => {
      const currentSchema = document.getElementById("seo-hub-item-list-schema");

      if (currentSchema) {
        currentSchema.remove();
      }
    };
  }, [config, currentPage, currentRoutes]);

  return (
    <main style={styles.page}>
      <section style={styles.hero}>
        <p style={styles.badge}>{config.badge}</p>

        <h1 style={styles.title}>{config.title}</h1>

        <p style={styles.description}>{config.description}</p>

        <p style={styles.description}>{config.intro}</p>

        <div style={styles.benefits}>
          <span style={styles.benefit}>Xe riêng, không ghép khách</span>
          <span style={styles.benefit}>Biết giá trước khi đặt</span>
          <span style={styles.benefit}>Không đặt cọc</span>
          <span style={styles.benefit}>Thanh toán sau chuyến đi</span>
          <span style={styles.benefit}>Đưa đón tận nơi</span>
          <span style={styles.benefit}>Hỗ trợ 24/7</span>
        </div>

        {/* ===================================================== */}
        {/* KHỐI NHẬP HÀNH TRÌNH */}
        {/* ===================================================== */}

        <Box sx={styles.routeSearchBox}>
          <Typography sx={styles.routeSearchTitle}>Bạn muốn đi đâu?</Typography>

          <Stack
            direction={{
              xs: "column",
              md: "row",
            }}
            spacing={1.2}
            sx={{
              width: "100%",
            }}
          >
            <TextField
              fullWidth
              placeholder="Nhập điểm đón"
              value=""
              onClick={goToBookingPage}
              onFocus={goToBookingPage}
              slotProps={{
                input: {
                  readOnly: true,
                  startAdornment: (
                    <InputAdornment position="start">
                      <LocationOnOutlinedIcon sx={{ color: "#1976d2" }} />
                    </InputAdornment>
                  ),
                },
                htmlInput: {
                  "aria-label": "Nhập điểm đón",
                },
              }}
              sx={fakeInputSx}
            />

            <TextField
              fullWidth
              placeholder="Nhập điểm đến"
              value=""
              onClick={goToBookingPage}
              onFocus={goToBookingPage}
              slotProps={{
                input: {
                  readOnly: true,
                  startAdornment: (
                    <InputAdornment position="start">
                      <FlagOutlinedIcon sx={{ color: "#f97316" }} />
                    </InputAdornment>
                  ),
                },
                htmlInput: {
                  "aria-label": "Nhập điểm đến",
                },
              }}
              sx={fakeInputSx}
            />

            <Button
              variant="contained"
              size="large"
              endIcon={<ArrowForwardRoundedIcon />}
              onClick={goToBookingPage}
              sx={styles.routeSearchButton}
            >
              Xem giá chuyến đi
            </Button>
          </Stack>

          <Typography sx={styles.routeSearchNote}>
            Nhập hành trình để xem quãng đường và nhận báo giá trước khi đặt xe.
          </Typography>
        </Box>

        <div style={styles.actions}>
          <a
            href={`https://zalo.me/${zaloPhone}`}
            target="_blank"
            rel="noopener noreferrer"
            style={styles.secondaryButton}
          >
            Nhắn Zalo hỗ trợ
          </a>

          <Link to="/" style={styles.secondaryButton}>
            Về trang chủ
          </Link>
        </div>

        <div style={styles.downloadAppBox}>
          <p style={styles.downloadTitle}>📱 Tải ứng dụng GoViet247</p>

          <div style={styles.downloadButtons}>
            <a
              href={appStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={styles.downloadButton}
            >
               App Store
            </a>

            <a
              href={playStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={styles.downloadButton}
            >
              🤖 Google Play
            </a>
          </div>
        </div>
      </section>

      {hubType === "airport" && currentPage === 1 && <AirportTravelGuide />}

      <nav style={styles.hubNavigation} aria-label="Danh mục tuyến xe">
        <Link
          to="/xe-lien-tinh"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "inter-province"
              ? styles.hubNavigationLinkActive
              : {}),
          }}
        >
          Xe liên tỉnh
        </Link>

        <Link
          to="/tp-hcm-di-cac-tinh"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "from-hcm" ? styles.hubNavigationLinkActive : {}),
          }}
        >
          TP.HCM đi các tỉnh
        </Link>

        <Link
          to="/cac-tinh-di-tp-hcm"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "to-hcm" ? styles.hubNavigationLinkActive : {}),
          }}
        >
          Các tỉnh về TP.HCM
        </Link>

        <Link
          to="/thue-xe-di-tinh"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "rental" ? styles.hubNavigationLinkActive : {}),
          }}
        >
          Thuê xe đi tỉnh
        </Link>
        <Link
          to="/xe-5-cho"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "car-5-seat" ? styles.hubNavigationLinkActive : {}),
          }}
        >
          Xe 5 chỗ
        </Link>

        <Link
          to="/xe-7-cho"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "car-7-seat" ? styles.hubNavigationLinkActive : {}),
          }}
        >
          Xe 7 chỗ
        </Link>

        <Link
          to="/xe-16-cho"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "car-16-seat"
              ? styles.hubNavigationLinkActive
              : {}),
          }}
        >
          Xe 16 chỗ
        </Link>
      </nav>
      <nav
        style={styles.purposeNavigation}
        aria-label="Danh mục xe theo nhu cầu"
      >
        <span style={styles.purposeNavigationLabel}>Chọn theo nhu cầu:</span>

        <Link
          to="/xe-di-du-lich"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "tourism" ? styles.hubNavigationLinkActive : {}),
          }}
        >
          Xe đi du lịch
        </Link>

        <Link
          to="/xe-di-cong-tac"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "business" ? styles.hubNavigationLinkActive : {}),
          }}
        >
          Xe đi công tác
        </Link>

        <Link
          to="/xe-dua-don-san-bay"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "airport" ? styles.hubNavigationLinkActive : {}),
          }}
        >
          Đưa đón sân bay
        </Link>

        <Link
          to="/xe-dua-don-resort"
          style={{
            ...styles.hubNavigationLink,
            ...(hubType === "resort" ? styles.hubNavigationLinkActive : {}),
          }}
        >
          Đưa đón resort
        </Link>
      </nav>

      <section style={styles.routesSection}>
        <div style={styles.sectionHeader}>
          <div>
            <p style={styles.smallBadge}>Danh mục tuyến xe</p>

            <h2 style={styles.sectionTitle}>{config.heading}</h2>
          </div>

          <p style={styles.routeCount}>
            Có {filteredRoutes.length.toLocaleString("vi-VN")} tuyến
          </p>
        </div>

        {currentRoutes.length > 0 ? (
          <div style={styles.grid}>
            {currentRoutes.map((route) => (
              <Link
                key={`${route.key}-${route.path}`}
                to={`/${route.path}`}
                style={styles.routeCard}
              >
                <strong style={styles.routeName}>
                  {route.from} → {route.to}
                </strong>

                <span style={styles.routeDuration}>
                  {route.duration || "Thời gian tùy hành trình"}
                </span>

                <span style={styles.routeAction}>Xem thông tin tuyến →</span>
              </Link>
            ))}
          </div>
        ) : (
          <div style={styles.emptyState}>{config.emptyText}</div>
        )}

        {totalPages > 1 && (
          <nav style={styles.pagination} aria-label="Phân trang tuyến xe">
            {currentPage > 1 ? (
              <Link
                to={`${config.path}${
                  currentPage - 1 > 1 ? `?page=${currentPage - 1}` : ""
                }`}
                style={styles.paginationButton}
              >
                ← Trang trước
              </Link>
            ) : (
              <span
                style={{
                  ...styles.paginationButton,
                  ...styles.paginationDisabled,
                }}
              >
                ← Trang trước
              </span>
            )}

            <span style={styles.paginationStatus}>
              Trang {currentPage}/{totalPages}
            </span>

            {currentPage < totalPages ? (
              <Link
                to={`${config.path}?page=${currentPage + 1}`}
                style={styles.paginationButton}
              >
                Trang sau →
              </Link>
            ) : (
              <span
                style={{
                  ...styles.paginationButton,
                  ...styles.paginationDisabled,
                }}
              >
                Trang sau →
              </span>
            )}
          </nav>
        )}
      </section>

      <section style={styles.cta}>
        <h2 style={styles.ctaTitle}>Chưa thấy đúng hành trình cần đi?</h2>

        <p style={styles.ctaText}>
          Bạn có thể nhập trực tiếp điểm đón và điểm đến để hệ thống kiểm tra
          hành trình và báo giá trước khi đặt.
        </p>

        <Link to="/dat-xe" style={styles.ctaButton}>
          Nhập hành trình và xem giá
        </Link>
      </section>
    </main>
  );
}

const styles = {
  page: {
    maxWidth: 1180,
    margin: "0 auto",
    padding: "32px 16px 64px",
    color: "#172033",
  },

  hero: {
    padding: 28,
    marginBottom: 18,
    borderRadius: 24,
    border: "1px solid #fed7aa",
    background: "linear-gradient(135deg, #fff7ed, #ffffff)",
  },

  badge: {
    display: "inline-block",
    margin: "0 0 12px",
    padding: "6px 12px",
    borderRadius: 999,
    background: "#ffedd5",
    color: "#c2410c",
    fontSize: 14,
    fontWeight: 800,
  },

  title: {
    margin: "0 0 16px",
    fontSize: "clamp(30px, 5vw, 48px)",
    lineHeight: 1.12,
    fontWeight: 900,
  },

  description: {
    maxWidth: 900,
    margin: "0 0 12px",
    color: "#475569",
    fontSize: 17,
    lineHeight: 1.75,
  },

  benefits: {
    display: "flex",
    flexWrap: "wrap",
    gap: 9,
    marginTop: 20,
  },

  benefit: {
    padding: "8px 12px",
    borderRadius: 999,
    background: "#ffffff",
    border: "1px solid #fed7aa",
    color: "#9a3412",
    fontSize: 14,
    fontWeight: 700,
  },

  routeSearchBox: {
    width: "100%",
    boxSizing: "border-box",
    mt: 2.5,
    p: {
      xs: 1.5,
      sm: 2,
    },
    borderRadius: 3,
    bgcolor: "#ffffff",
    border: "1px solid #fed7aa",
    boxShadow: "0 12px 30px rgba(15,23,42,0.07)",
  },

  routeSearchTitle: {
    mb: 1.2,
    color: "#172033",
    fontSize: {
      xs: 17,
      sm: 19,
    },
    fontWeight: 900,
  },

  routeSearchButton: {
    minWidth: {
      xs: "100%",
      md: 190,
    },
    minHeight: 54,
    px: 2.6,
    borderRadius: 2.5,
    textTransform: "none",
    fontSize: {
      xs: 15,
      md: 16,
    },
    fontWeight: 900,
    bgcolor: "#f97316",
    color: "#ffffff",
    boxShadow: "0 10px 24px rgba(249,115,22,0.28)",

    "&:hover": {
      bgcolor: "#ea580c",
      boxShadow: "0 12px 28px rgba(249,115,22,0.38)",
      transform: "translateY(-1px)",
    },
  },

  routeSearchNote: {
    mt: 1,
    color: "#64748b",
    fontSize: 13,
    fontWeight: 700,
  },

  downloadAppBox: {
    marginTop: 16,
  },

  downloadTitle: {
    margin: "0 0 10px",
    color: "#334155",
    fontSize: 14,
    fontWeight: 800,
  },

  downloadButtons: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
  },

  downloadButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "10px 16px",
    borderRadius: 999,
    background: "#172033",
    color: "#ffffff",
    textDecoration: "none",
    fontWeight: 800,
  },

  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 22,
  },

  primaryButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "12px 18px",
    borderRadius: 999,
    background: "#f97316",
    color: "#ffffff",
    textDecoration: "none",
    fontWeight: 800,
  },

  secondaryButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "12px 18px",
    borderRadius: 999,
    background: "#ffffff",
    color: "#c2410c",
    border: "1px solid #fdba74",
    textDecoration: "none",
    fontWeight: 800,
  },

  hubNavigation: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    padding: 16,
    marginBottom: 18,
    borderRadius: 20,
    background: "#ffffff",
    border: "1px solid #e2e8f0",
  },

  purposeNavigation: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    padding: 16,
    marginTop: 10,
    marginBottom: 18,
    borderRadius: 20,
    background: "#fff7ed",
    border: "1px solid #fed7aa",
  },

  purposeNavigationLabel: {
    marginRight: 2,
    color: "#9a3412",
    fontSize: 14,
    fontWeight: 900,
  },

  hubNavigationLink: {
    padding: "10px 14px",
    borderRadius: 999,
    background: "#f8fafc",
    color: "#334155",
    border: "1px solid #e2e8f0",
    textDecoration: "none",
    fontWeight: 800,
  },

  hubNavigationLinkActive: {
    background: "#f97316",
    color: "#ffffff",
    borderColor: "#f97316",
  },

  routesSection: {
    padding: 22,
    marginBottom: 18,
    borderRadius: 22,
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    boxShadow: "0 10px 30px rgba(15, 23, 42, 0.05)",
  },

  sectionHeader: {
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },

  smallBadge: {
    margin: "0 0 8px",
    color: "#ea580c",
    fontSize: 14,
    fontWeight: 800,
  },

  sectionTitle: {
    margin: 0,
    fontSize: "clamp(24px, 4vw, 34px)",
    lineHeight: 1.2,
    fontWeight: 900,
  },

  routeCount: {
    margin: 0,
    color: "#64748b",
    fontSize: 14,
    fontWeight: 700,
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: 12,
  },

  routeCard: {
    display: "flex",
    flexDirection: "column",
    gap: 9,
    minHeight: 112,
    padding: 16,
    borderRadius: 17,
    background: "#fff7ed",
    color: "#172033",
    border: "1px solid #fed7aa",
    textDecoration: "none",
  },

  routeName: {
    fontSize: 16,
    lineHeight: 1.45,
  },

  routeDuration: {
    color: "#64748b",
    fontSize: 14,
  },

  routeAction: {
    marginTop: "auto",
    color: "#c2410c",
    fontSize: 13,
    fontWeight: 800,
  },

  emptyState: {
    padding: 28,
    borderRadius: 16,
    background: "#f8fafc",
    color: "#64748b",
    textAlign: "center",
  },

  pagination: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 26,
  },

  paginationButton: {
    padding: "10px 15px",
    borderRadius: 999,
    background: "#fff7ed",
    color: "#c2410c",
    border: "1px solid #fed7aa",
    textDecoration: "none",
    fontWeight: 800,
  },

  paginationDisabled: {
    color: "#94a3b8",
    background: "#f8fafc",
    borderColor: "#e2e8f0",
  },

  paginationStatus: {
    color: "#475569",
    fontWeight: 800,
  },

  cta: {
    padding: 28,
    borderRadius: 24,
    background: "#172033",
    color: "#ffffff",
    textAlign: "center",
  },

  ctaTitle: {
    margin: "0 0 10px",
    fontSize: 28,
    fontWeight: 900,
  },

  ctaText: {
    maxWidth: 720,
    margin: "0 auto 18px",
    color: "#cbd5e1",
    fontSize: 16,
    lineHeight: 1.7,
  },

  ctaButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "12px 18px",
    borderRadius: 999,
    background: "#f97316",
    color: "#ffffff",
    textDecoration: "none",
    fontWeight: 800,
  },
};
