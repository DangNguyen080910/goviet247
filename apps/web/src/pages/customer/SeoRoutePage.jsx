// Path: goviet247/apps/web/src/pages/customer/SeoRoutePage.jsx
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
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
import { getPublicSystemConfig } from "../../api/systemConfig";
import { getSeoRouteByPath } from "../../api/seoRoutes";

/*
 * Các Hub SEO chính.
 *
 * Mỗi trang tuyến xe đều liên kết về các Hub để:
 * - Tạo cấu trúc Homepage → Hub → Route
 * - Giúp Google hiểu nhóm nội dung
 * - Tăng internal link cho các trang danh mục
 */
const SEO_HUB_LINKS = [
  {
    label: "Xe liên tỉnh",
    path: "/xe-lien-tinh",
  },
  {
    label: "TP.HCM đi các tỉnh",
    path: "/tp-hcm-di-cac-tinh",
  },
  {
    label: "Các tỉnh về TP.HCM",
    path: "/cac-tinh-di-tp-hcm",
  },
  {
    label: "Thuê xe đi tỉnh",
    path: "/thue-xe-di-tinh",
  },
  {
    label: "Xe 5 chỗ",
    path: "/xe-5-cho",
  },
  {
    label: "Xe 7 chỗ",
    path: "/xe-7-cho",
  },
  {
    label: "Xe 16 chỗ",
    path: "/xe-16-cho",
  },
];

/*
 * Các Hub SEO theo tỉnh hoặc điểm đến.
 *
 * aliases dùng để nhận diện tỉnh trong:
 * - route.from
 * - route.to
 * - route.title
 * - route.description
 * - route.routeText
 * - route.path
 */
const PROVINCE_HUB_LINKS = [
  {
    label: "Vũng Tàu",
    path: "/vung-tau",
    aliases: [
      "vũng tàu",
      "vung tau",
      "bà rịa - vũng tàu",
      "bà rịa vũng tàu",
      "ba ria vung tau",
    ],
  },
  {
    label: "Hồ Tràm",
    path: "/ho-tram",
    aliases: ["hồ tràm", "ho tram"],
  },
  {
    label: "Long Hải",
    path: "/long-hai",
    aliases: ["long hải", "long hai"],
  },
  {
    label: "Bình Châu",
    path: "/binh-chau",
    aliases: ["bình châu", "binh chau"],
  },
  {
    label: "Phan Thiết",
    path: "/phan-thiet",
    aliases: ["phan thiết", "phan thiet"],
  },
  {
    label: "Mũi Né",
    path: "/mui-ne",
    aliases: ["mũi né", "mui ne"],
  },
  {
    label: "Đà Lạt",
    path: "/da-lat",
    aliases: ["đà lạt", "da lat"],
  },
  {
    label: "Nha Trang",
    path: "/nha-trang",
    aliases: ["nha trang"],
  },
  {
    label: "Tây Ninh",
    path: "/tay-ninh",
    aliases: ["tây ninh", "tay ninh"],
  },
  {
    label: "Cần Thơ",
    path: "/can-tho",
    aliases: ["cần thơ", "can tho"],
  },
  {
    label: "Bến Tre",
    path: "/ben-tre",
    aliases: ["bến tre", "ben tre"],
  },
  {
    label: "Long An",
    path: "/long-an",
    aliases: ["long an"],
  },
  {
    label: "Tiền Giang",
    path: "/tien-giang",
    aliases: ["tiền giang", "tien giang"],
  },
  {
    label: "Vĩnh Long",
    path: "/vinh-long",
    aliases: ["vĩnh long", "vinh long"],
  },
  {
    label: "Đồng Tháp",
    path: "/dong-thap",
    aliases: ["đồng tháp", "dong thap"],
  },
  {
    label: "An Giang",
    path: "/an-giang",
    aliases: ["an giang"],
  },
  {
    label: "Kiên Giang",
    path: "/kien-giang",
    aliases: ["kiên giang", "kien giang"],
  },
];

function normalizeSeoText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function getRouteSearchableText(route) {
  return normalizeSeoText(
    [
      route?.from,
      route?.to,
      route?.title,
      route?.description,
      route?.routeText,
      route?.path,
      route?.key,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function getProvinceHubLinks(route) {
  const searchableText = getRouteSearchableText(route);

  return PROVINCE_HUB_LINKS.filter((hub) =>
    hub.aliases.some((alias) =>
      searchableText.includes(normalizeSeoText(alias)),
    ),
  );
}

/*
 * Hub thông minh theo nội dung của từng tuyến.
 *
 * Ví dụ:
 * - Tuyến có "5 chỗ" → link Hub xe 5 chỗ
 * - Tuyến có "du lịch" → link Hub xe đi du lịch
 * - Tuyến có "sân bay" → link Hub đưa đón sân bay
 */
const SMART_HUB_CONFIGS = [
  {
    key: "car-5-seat",
    label: "Xe 5 chỗ",
    path: "/xe-5-cho",
    keywords: ["5 chỗ", "5 cho", "xe-5-cho"],
  },
  {
    key: "car-7-seat",
    label: "Xe 7 chỗ",
    path: "/xe-7-cho",
    keywords: ["7 chỗ", "7 cho", "xe-7-cho"],
  },
  {
    key: "car-16-seat",
    label: "Xe 16 chỗ",
    path: "/xe-16-cho",
    keywords: ["16 chỗ", "16 cho", "xe-16-cho"],
  },
  {
    key: "tourism",
    label: "Xe đi du lịch",
    path: "/xe-di-du-lich",
    keywords: [
      "du lịch",
      "du lich",
      "tham quan",
      "nghỉ dưỡng",
      "nghi duong",
      "khám phá",
      "kham pha",
    ],
  },
  {
    key: "business",
    label: "Xe đi công tác",
    path: "/xe-di-cong-tac",
    keywords: [
      "công tác",
      "cong tac",
      "đối tác",
      "doi tac",
      "chuyên gia",
      "chuyen gia",
      "khu công nghiệp",
      "khu cong nghiep",
      "nhà máy",
      "nha may",
    ],
  },
  {
    key: "airport",
    label: "Xe đưa đón sân bay",
    path: "/xe-dua-don-san-bay",
    keywords: [
      "sân bay",
      "san bay",
      "tân sơn nhất",
      "tan son nhat",
      "cam ranh",
      "long thành",
      "long thanh",
    ],
  },
  {
    key: "resort",
    label: "Xe đưa đón resort",
    path: "/xe-dua-don-resort",
    keywords: [
      "resort",
      "khách sạn",
      "khach san",
      "khu nghỉ dưỡng",
      "khu nghi duong",
    ],
  },
  {
    key: "rental",
    label: "Thuê xe đi tỉnh",
    path: "/thue-xe-di-tinh",
    keywords: [
      "thuê xe",
      "thue xe",
      "thue-xe",
      "xe riêng",
      "xe rieng",
      "xe-rieng",
    ],
  },
];

function getSmartHubLinks(route) {
  const searchableText = getRouteSearchableText(route);

  return SMART_HUB_CONFIGS.filter((hub) =>
    hub.keywords.some((keyword) =>
      searchableText.includes(normalizeSeoText(keyword)),
    ),
  ).slice(0, 6);
}

const VUNG_TAU_PHOTOS = [
  {
    name: "Bãi Sau",
    alt: "Bãi Sau Vũng Tàu nhìn về phía Hòn Bà",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/%E1%BA%A2nh_%C4%91%E1%BA%B9p_V%C5%A9ng_T%C3%A0u_-_Bi%E1%BB%83n_b%C3%A3i_sau_-_G%E1%BA%A7n_H%C3%B2n_B%C3%A0.jpg/960px-%E1%BA%A2nh_%C4%91%E1%BA%B9p_V%C5%A9ng_T%C3%A0u_-_Bi%E1%BB%83n_b%C3%A3i_sau_-_G%E1%BA%A7n_H%C3%B2n_B%C3%A0.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Ảnh_đẹp_Vũng_Tàu_-_Biển_bãi_sau_-_Gần_Hòn_Bà.jpg",
    author: "Willyvu",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    note: "Phù hợp nghỉ biển và lưu trú gần đường Thùy Vân. Chọn địa chỉ khách sạn cụ thể khi đặt xe."
  },
  {
    name: "Bãi Trước",
    alt: "Bờ biển Bãi Trước Vũng Tàu nhìn từ Núi Lớn",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Bai_Truoc_Vung_Tau.jpg/960px-Bai_Truoc_Vung_Tau.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Bai_Truoc_Vung_Tau.jpg",
    author: "NDTK08",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    note: "Dạo biển, ngắm hoàng hôn và ghé trung tâm. Chốt điểm gặp thuận tiện nếu hẹn xe ở khu vực đông người."
  },
  {
    name: "Tượng Chúa Kitô",
    alt: "Tượng Chúa Kitô tại Vũng Tàu",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3e/Statue_of_Jesus_in_Vungtau.jpg/960px-Statue_of_Jesus_in_Vungtau.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Statue_of_Jesus_in_Vungtau.jpg",
    author: "Genghiskhanviet",
    license: "Public domain",
    licenseUrl: "https://commons.wikimedia.org/wiki/File:Statue_of_Jesus_in_Vungtau.jpg",
    note: "Điểm tham quan trên Núi Nhỏ. Nếu muốn ghé trong hành trình, thêm điểm đến trước khi xem giá."
  }
];

const DA_LAT_PHOTOS = [
  {
    name: "Hồ Xuân Hương",
    alt: "Phong cảnh Hồ Xuân Hương ở trung tâm Đà Lạt",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Da_Lat_-_Xuan_Huong_Lake.jpg/960px-Da_Lat_-_Xuan_Huong_Lake.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Da_Lat_-_Xuan_Huong_Lake.jpg",
    author: "P. Hughes",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    note: "Dạo quanh hồ, nghỉ tại khu vực trung tâm hoặc ghé chợ. Chọn đúng khách sạn và điểm gặp xe."
  },
  {
    name: "Ga Đà Lạt",
    alt: "Kiến trúc ga Đà Lạt",
    src: "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Da_Lat_-_Train_Station.jpg/960px-Da_Lat_-_Train_Station.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Da_Lat_-_Train_Station.jpg",
    author: "P. Hughes",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    note: "Tham quan công trình kiến trúc đặc trưng. Nếu muốn đi tàu tới Trại Mát, kiểm tra lịch vận hành trước."
  },
  {
    name: "Thác Datanla",
    alt: "Thác Datanla giữa rừng ở Đà Lạt",
    src: "https://upload.wikimedia.org/wikipedia/commons/d/da/Datanla_falls.jpg",
    source: "https://commons.wikimedia.org/wiki/File:Datanla_falls.jpg",
    author: "Mai Trung Dung",
    license: "Public domain",
    licenseUrl: "https://commons.wikimedia.org/wiki/File:Datanla_falls.jpg",
    note: "Điểm tham quan thiên nhiên. Dự phòng thời gian đi bộ và kiểm tra điều kiện tham quan phù hợp với cả nhóm."
  }
];

const PHAN_THIET_PHOTOS = [
  {
    "name": "Làng chài Mũi Né",
    "alt": "Toàn cảnh làng chài Mũi Né lúc bình minh",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/M%C5%A9i_N%C3%A9_Fishing_Village.jpg/960px-M%C5%A9i_N%C3%A9_Fishing_Village.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:M%C5%A9i_N%C3%A9_Fishing_Village.jpg",
    "author": "Woong Deewaa",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Nếu muốn ngắm thuyền cá buổi sớm, đặt giờ đón phù hợp và thống nhất điểm gặp xe."
  },
  {
    "name": "Bàu Trắng",
    "alt": "Đồi cát trắng ở khu vực Mũi Né",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Mui_Ne_-_White_sanddunes.JPG/960px-Mui_Ne_-_White_sanddunes.JPG",
    "source": "https://commons.wikimedia.org/wiki/File:Mui_Ne_-_White_sanddunes.JPG",
    "author": "Chris Blackhead",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Bàu Trắng nằm ngoài khu lưu trú ven biển; thêm điểm này vào hành trình nếu muốn ghé."
  },
  {
    "name": "Biển Mũi Né",
    "alt": "Bãi biển Mũi Né",
    "src": "https://upload.wikimedia.org/wikipedia/commons/3/3a/Mui_Ne_beach.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Mui_Ne_beach.jpg",
    "author": "Remi Duvergey",
    "license": "Public domain",
    "licenseUrl": "https://commons.wikimedia.org/wiki/File:Mui_Ne_beach.jpg",
    "note": "Chọn đúng tên và địa chỉ khách sạn hoặc resort; các khu lưu trú trải dài ven biển."
  }
];

const HO_TRAM_PHOTOS = [
  {
    "name": "Biển Hồ Tràm",
    "alt": "Quang cảnh biển Hồ Tràm tháng 12 năm 2024",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/Quang_c%E1%BA%A3nh_bi%E1%BB%83n_H%E1%BB%93_Tr%C3%A0m_211224.jpg/960px-Quang_c%E1%BA%A3nh_bi%E1%BB%83n_H%E1%BB%93_Tr%C3%A0m_211224.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Quang_c%E1%BA%A3nh_bi%E1%BB%83n_H%E1%BB%93_Tr%C3%A0m_211224.jpg",
    "author": "Xuanphuocle",
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "note": "Phù hợp chuyến nghỉ ngắn ngày. Chọn đúng địa chỉ lưu trú để xe đưa đến nơi."
  },
  {
    "name": "Cầu ngắm biển Hồ Tràm",
    "alt": "Cầu ngắm biển Hamptons Pier tại Hồ Tràm",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/C%E1%BA%A7u_ng%E1%BA%AFm_bi%E1%BB%83n_H%E1%BB%93_Tr%C3%A0m%2C_Th%C3%A1ng_6-2025.png/960px-C%E1%BA%A7u_ng%E1%BA%AFm_bi%E1%BB%83n_H%E1%BB%93_Tr%C3%A0m%2C_Th%C3%A1ng_6-2025.png",
    "source": "https://commons.wikimedia.org/wiki/File:C%E1%BA%A7u_ng%E1%BA%AFm_bi%E1%BB%83n_H%E1%BB%93_Tr%C3%A0m%2C_Th%C3%A1ng_6-2025.png",
    "author": "Hoang1708",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Nếu muốn ghé chụp ảnh, kiểm tra giờ hoạt động và thêm điểm dừng vào hành trình."
  },
  {
    "name": "Biển Hồ Cốc",
    "alt": "Doi cát và đầm nước ven biển Hồ Cốc",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Doi_c%C3%A1t_ven_bi%E1%BB%83n_H%E1%BB%93_C%E1%BB%91c%2C_th%C3%A1ng_11-2024.png/960px-Doi_c%C3%A1t_ven_bi%E1%BB%83n_H%E1%BB%93_C%E1%BB%91c%2C_th%C3%A1ng_11-2024.png",
    "source": "https://commons.wikimedia.org/wiki/File:Doi_c%C3%A1t_ven_bi%E1%BB%83n_H%E1%BB%93_C%E1%BB%91c%2C_th%C3%A1ng_11-2024.png",
    "author": "Hoang1708",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Hồ Cốc là điểm đi chơi lân cận; thống nhất điểm gặp xe và điều kiện tham quan trước khi đi."
  }
];

const CAN_THO_PHOTOS = [
  {
    "name": "Bến Ninh Kiều",
    "alt": "Bến Ninh Kiều bên sông Cần Thơ",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/54/Ninh_Kieu_Quay.jpg/960px-Ninh_Kieu_Quay.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Ninh_Kieu_Quay.jpg",
    "author": "Christophe95",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Chọn khách sạn hoặc điểm hẹn cụ thể gần bến để xe tiếp cận thuận tiện."
  },
  {
    "name": "Chợ nổi Cái Răng",
    "alt": "Ghe thuyền ở chợ nổi Cái Răng năm 2018",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/Cai_Rang_Floating_Market_1.jpg/960px-Cai_Rang_Floating_Market_1.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Cai_Rang_Floating_Market_1.jpg",
    "author": "Christophe95",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Chọn bến tàu và giờ khởi hành; xe đưa đến bến, không bao gồm dịch vụ thuyền."
  },
  {
    "name": "Cầu đi bộ Ninh Kiều",
    "alt": "Cầu đi bộ Ninh Kiều tại Cần Thơ",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Ninh_Ki%E1%BB%81u_walking_bridge.jpg/960px-Ninh_Ki%E1%BB%81u_walking_bridge.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Ninh_Ki%E1%BB%81u_walking_bridge.jpg",
    "author": "Christophe95",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Dạo bộ ven sông; hẹn tài xế tại vị trí xe được phép dừng."
  }
];

const TAY_NINH_PHOTOS = [
  {
    "name": "Núi Bà Đen",
    "alt": "Khung cảnh khu vực Tây Ninh nhìn về núi Bà Đen năm 2026",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/TP_T%C3%A2y_Ninh_c%C5%A9_2026.jpg/960px-TP_T%C3%A2y_Ninh_c%C5%A9_2026.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:TP_T%C3%A2y_Ninh_c%C5%A9_2026.jpg",
    "author": "Tkin VN014",
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "note": "Chọn cổng khu du lịch và điểm đón về; xe không đưa lên đỉnh núi."
  },
  {
    "name": "Tòa Thánh Cao Đài",
    "alt": "Kiến trúc Tòa Thánh Cao Đài tại Tây Ninh",
    "src": "https://upload.wikimedia.org/wikipedia/commons/3/38/Cao_Dai_temple_TayNInh.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Cao_Dai_temple_TayNInh.jpg",
    "author": "Nic saigon",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Kiểm tra giờ tham quan và quy định trang phục trước khi đến."
  },
  {
    "name": "Chùa Trung",
    "alt": "Khu vực chùa Trung tại núi Bà Đen năm 2025",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Ch%C3%B9a_Trung%2C_N%C3%BAi_B%C3%A0_%C4%90en%2C_2025.jpg/960px-Ch%C3%B9a_Trung%2C_N%C3%BAi_B%C3%A0_%C4%90en%2C_2025.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Ch%C3%B9a_Trung%2C_N%C3%BAi_B%C3%A0_%C4%90en%2C_2025.jpg",
    "author": "Kd289",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Dành thời gian cho hành trình lên núi và hẹn xe tại điểm gặp dưới chân núi."
  }
];

const NHA_TRANG_PHOTOS = [
  {
    "name": "Biển Nha Trang",
    "alt": "Bãi biển Nha Trang tháng 1 năm 2024",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Nha_trang_beach.jpg/960px-Nha_trang_beach.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Nha_trang_beach.jpg",
    "author": "Jeong seolah",
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "note": "Chọn khách sạn hoặc địa chỉ cụ thể ven biển để xem giá."
  },
  {
    "name": "Tháp Trầm Hương",
    "alt": "Tháp Trầm Hương Nha Trang năm 2009",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e5/Thap_Tram_Huong.JPG/960px-Thap_Tram_Huong.JPG",
    "source": "https://commons.wikimedia.org/wiki/File:Thap_Tram_Huong.JPG",
    "author": "Lưu Ly",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "note": "Nếu ghé quảng trường, thống nhất điểm dừng xe phù hợp."
  },
  {
    "name": "Tháp Bà Ponagar",
    "alt": "Cụm tháp Chăm Po Nagar tại Nha Trang",
    "src": "https://upload.wikimedia.org/wikipedia/commons/b/b5/Po_Nagar_Cham_Towers.jpeg",
    "source": "https://commons.wikimedia.org/wiki/File:Po_Nagar_Cham_Towers.jpeg",
    "author": "4pf3154f7",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Thêm điểm tham quan vào hành trình nếu cần xe phục vụ nhiều điểm."
  }
];

const BEN_TRE_PHOTOS = [
  {
    "name": "Sông Bến Tre",
    "alt": "Thuyền du lịch trên sông Bến Tre",
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/20190924_Ben_Tre_river_tourist_boats_docked-1.jpg/960px-20190924_Ben_Tre_river_tourist_boats_docked-1.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:20190924_Ben_Tre_river_tourist_boats_docked-1.jpg",
    "author": "Balon Greyjoy",
    "license": "CC0 1.0",
    "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "note": "Hẹn xe tại bến có đường ô tô; dịch vụ tàu đặt riêng."
  },
  {
    "name": "Vườn dừa ven sông",
    "alt": "Dừa bên bờ sông Mekong tại Bến Tre",
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/42/Coco%40MekongBank-BenTre-VNM.jpg/960px-Coco%40MekongBank-BenTre-VNM.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Coco%40MekongBank-BenTre-VNM.jpg",
    "author": "BacLuong",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Chọn địa chỉ nhà vườn hoặc điểm hẹn cụ thể."
  },
  {
    "name": "Cồn Phụng",
    "alt": "Tàu du lịch tại bến Cồn Phụng",
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3c/T%C3%A0u_du_l%E1%BB%8Bch_c%E1%BA%B7p_b%E1%BA%BFn_c%E1%BB%93n_Ph%E1%BB%A5ng.jpg/960px-T%C3%A0u_du_l%E1%BB%8Bch_c%E1%BA%B7p_b%E1%BA%BFn_c%E1%BB%93n_Ph%E1%BB%A5ng.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:T%C3%A0u_du_l%E1%BB%8Bch_c%E1%BA%B7p_b%E1%BA%BFn_c%E1%BB%93n_Ph%E1%BB%A5ng.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Dự phòng thời gian di chuyển đường thủy."
  }
];

const LONG_HAI_PHOTOS = [
  {
    "name": "Biển Long Hải",
    "alt": "Phong cảnh biển Long Hải",
    "src": "https://upload.wikimedia.org/wikipedia/commons/0/01/Bi%E1%BB%83n_Long_H%E1%BA%A3i.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Bi%E1%BB%83n_Long_H%E1%BA%A3i.jpg",
    "author": "Liftold at Vietnamese Wikipedia",
    "license": "CC BY 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by/3.0/",
    "note": "Chọn điểm đón trả phù hợp gần bãi biển."
  },
  {
    "name": "Dinh Cô",
    "alt": "Toàn cảnh Dinh Cô Long Hải",
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c4/Dinh_C%C3%B4_(to%C3%A0n_c%E1%BA%A3nh).jpg/960px-Dinh_C%C3%B4_(to%C3%A0n_c%E1%BA%A3nh).jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Dinh_C%C3%B4_(to%C3%A0n_c%E1%BA%A3nh).jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Hẹn vị trí xe được phép dừng khi đi lễ."
  },
  {
    "name": "Làng chài Long Hải",
    "alt": "Làng chài ven biển Long Hải",
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/L%C3%A0ng_ch%C3%A0i_Long_H%E1%BA%A3i.jpg/960px-L%C3%A0ng_ch%C3%A0i_Long_H%E1%BA%A3i.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:L%C3%A0ng_ch%C3%A0i_Long_H%E1%BA%A3i.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Nếu ghé làng chài, nhập điểm đến trước khi xem giá."
  }
];

const BINH_PHUOC_PHOTOS = [
  {
    "name": "Đồng Xoài",
    "alt": "Cổng chào Đồng Xoài trong ảnh tư liệu",
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/%C4%90%E1%BB%93ng_Xo%C3%A0i%2C_B%C3%ACnh_Ph%C6%B0%E1%BB%9Bc%2C_Vi%E1%BB%87t_Nam.jpg/960px-%C4%90%E1%BB%93ng_Xo%C3%A0i%2C_B%C3%ACnh_Ph%C6%B0%E1%BB%9Bc%2C_Vi%E1%BB%87t_Nam.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:%C4%90%E1%BB%93ng_Xo%C3%A0i%2C_B%C3%ACnh_Ph%C6%B0%E1%BB%9Bc%2C_Vi%E1%BB%87t_Nam.jpg",
    "author": "TuanUt",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Nhập địa chỉ hoặc ghim vị trí cụ thể, không dùng cổng chào làm điểm trả mặc định."
  },
  {
    "name": "Bù Gia Mập",
    "alt": "Ảnh tư liệu khu vực Bù Gia Mập",
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/B%C3%B9_Gia_M%E1%BA%ADp%2C_Binh_Phuoc_province%2C_Vietnam.jpg/960px-B%C3%B9_Gia_M%E1%BA%ADp%2C_Binh_Phuoc_province%2C_Vietnam.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:B%C3%B9_Gia_M%E1%BA%ADp%2C_Binh_Phuoc_province%2C_Vietnam.jpg",
    "author": "TuanUt",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Xác nhận đường tiếp cận và điểm hẹn trước khi đặt xe."
  }
];

const LA_GI_PHOTOS = [
  {
    "name": "Biển Cam Bình",
    "alt": "Bãi tắm Cam Bình trong ảnh tư liệu",
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bc/B%C3%A3i_T%E1%BA%AFm_Cam_B%C3%ACnh_-_panoramio.jpg/960px-B%C3%A3i_T%E1%BA%AFm_Cam_B%C3%ACnh_-_panoramio.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:B%C3%A3i_T%E1%BA%AFm_Cam_B%C3%ACnh_-_panoramio.jpg",
    "author": "Lam Tr Th",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Ghi tên nơi lưu trú hoặc lối vào bãi biển."
  },
  {
    "name": "Dinh Thầy Thím",
    "alt": "Chánh điện Dinh Thầy Thím tại La Gi",
    "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ac/Dinh_Th%E1%BA%A7y_Th%C3%ADm_%E1%BB%9F_La_Gi.jpg/960px-Dinh_Th%E1%BA%A7y_Th%C3%ADm_%E1%BB%9F_La_Gi.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Dinh_Th%E1%BA%A7y_Th%C3%ADm_%E1%BB%9F_La_Gi.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Thống nhất điểm đón ở khu vực cho phép xe dừng."
  }
];

const CHAU_DOC_PHOTOS = [
  {
    "name": "Miếu Bà Chúa Xứ Núi Sam",
    "alt": "Mặt tiền Miếu Bà Chúa Xứ Núi Sam ở Châu Đốc",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Mi%E1%BA%BFu_B%C3%A0_Ch%C3%BAa_X%E1%BB%A9_N%C3%BAi_Sam.jpg/960px-Mi%E1%BA%BFu_B%C3%A0_Ch%C3%BAa_X%E1%BB%A9_N%C3%BAi_Sam.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Mi%E1%BA%BFu_B%C3%A0_Ch%C3%BAa_X%E1%BB%A9_N%C3%BAi_Sam.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Chốt điểm xuống xe và điểm đón lại trước khi vào lễ."
  },
  {
    "name": "Chợ Châu Đốc",
    "alt": "Nhà lồng chợ Châu Đốc trong ảnh tư liệu",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Ch%E1%BB%A3_Ch%C3%A2u_%C4%90%E1%BB%91c.jpg/960px-Ch%E1%BB%A3_Ch%C3%A2u_%C4%90%E1%BB%91c.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Ch%E1%BB%A3_Ch%C3%A2u_%C4%90%E1%BB%91c.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Thêm chợ vào lộ trình nếu muốn ghé sau khi đi lễ."
  }
];

const VINH_LONG_PHOTOS = [
  {
    "name": "Văn Thánh Miếu Vĩnh Long",
    "alt": "Công trình Văn Thánh Miếu Vĩnh Long trong ảnh tư liệu",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/V%C4%83n_Th%C3%A1nh_Mi%E1%BA%BFu_V%C4%A9nh_Long.jpg/960px-V%C4%83n_Th%C3%A1nh_Mi%E1%BA%BFu_V%C4%A9nh_Long.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:V%C4%83n_Th%C3%A1nh_Mi%E1%BA%BFu_V%C4%A9nh_Long.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Chừa thời gian tham quan nếu còn lịch hẹn ở trung tâm."
  },
  {
    "name": "Chợ Vĩnh Long",
    "alt": "Mặt ngoài chợ Vĩnh Long trong ảnh tư liệu",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Ch%E1%BB%A3_V%C4%A9nh_Long.jpg/960px-Ch%E1%BB%A3_V%C4%A9nh_Long.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Ch%E1%BB%A3_V%C4%A9nh_Long.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Hẹn điểm xe dễ dừng gần chợ nếu mang nhiều đồ."
  }
];

const CA_MAU_PHOTOS = [
  {
    "name": "Chợ ven kênh Cà Mau",
    "alt": "Chợ ven kênh ở Cà Mau trong ảnh tư liệu",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Ch%E1%BB%A3_ven_k%C3%AAnh%2C_C%C3%A0_Mau.jpg/960px-Ch%E1%BB%A3_ven_k%C3%AAnh%2C_C%C3%A0_Mau.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Ch%E1%BB%A3_ven_k%C3%AAnh%2C_C%C3%A0_Mau.jpg",
    "author": "Dongson.vmvn",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Chọn địa chỉ cụ thể ở trung tâm khi xem giá."
  },
  {
    "name": "Tượng đài Mũi Cà Mau",
    "alt": "Tượng đài hình con thuyền tại Mũi Cà Mau",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7b/Tuongdaimuicamau.jpg/960px-Tuongdaimuicamau.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Tuongdaimuicamau.jpg",
    "author": "Thanhminh2000",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Thêm Đất Mũi vào hành trình nếu đi tiếp từ trung tâm."
  }
];

const BAC_LIEU_PHOTOS = [
  {
    "name": "Điện gió Bạc Liêu",
    "alt": "Các tuabin điện gió ở khu vực ven biển Bạc Liêu",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/%C4%90i%E1%BB%87n_gi%C3%B3_B%E1%BA%A1c_Li%C3%AAu%2C_TP._B%E1%BA%A1c_Li%C3%AAu%2C_B%E1%BA%A1c_Li%C3%AAu.jpg/960px-%C4%90i%E1%BB%87n_gi%C3%B3_B%E1%BA%A1c_Li%C3%AAu%2C_TP._B%E1%BA%A1c_Li%C3%AAu%2C_B%E1%BA%A1c_Li%C3%AAu.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:%C4%90i%E1%BB%87n_gi%C3%B3_B%E1%BA%A1c_Li%C3%AAu%2C_TP._B%E1%BA%A1c_Li%C3%AAu%2C_B%E1%BA%A1c_Li%C3%AAu.jpg",
    "author": "Huỳnh Hoàng Nhật Duy",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Xác nhận điểm vào và giờ tham quan trước khi chốt lịch."
  },
  {
    "name": "Nhà Công tử Bạc Liêu",
    "alt": "Mặt tiền Nhà Công tử Bạc Liêu trong ảnh tư liệu",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Nh%C3%A0_C%C3%B4ng_t%E1%BB%AD_B%E1%BA%A1c_Li%C3%AAu%2C_TX.B%E1%BA%A1c_Li%C3%AAu.jpg/960px-Nh%C3%A0_C%C3%B4ng_t%E1%BB%AD_B%E1%BA%A1c_Li%C3%AAu%2C_TX.B%E1%BA%A1c_Li%C3%AAu.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Nh%C3%A0_C%C3%B4ng_t%E1%BB%AD_B%E1%BA%A1c_Li%C3%AAu%2C_TX.B%E1%BA%A1c_Li%C3%AAu.jpg",
    "author": "Dongson.vmvn",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Ghim điểm đón lại nếu đoàn ghé tham quan."
  }
];

const TRA_VINH_PHOTOS = [
  {
    "name": "Ao Bà Om",
    "alt": "Mặt nước Ao Bà Om và hàng cây ven bờ tại Trà Vinh",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Ao_B%C3%A0_Om.jpg/960px-Ao_B%C3%A0_Om.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Ao_B%C3%A0_Om.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Thống nhất điểm xuống xe phù hợp với đoạn đường đi bộ."
  },
  {
    "name": "Chùa Âng",
    "alt": "Chùa Âng ở khu vực Ao Bà Om, Trà Vinh",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Ch%C3%B9a_%C3%82ng.jpg/960px-Ch%C3%B9a_%C3%82ng.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Ch%C3%B9a_%C3%82ng.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Chừa thời gian ghé chùa trước khi tiếp tục lịch trình."
  }
];

const MUI_NE_PHOTOS = [
  {
    "name": "Làng chài Mũi Né",
    "alt": "Toàn cảnh làng chài Mũi Né lúc bình minh",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/M%C5%A9i_N%C3%A9_Fishing_Village.jpg/960px-M%C5%A9i_N%C3%A9_Fishing_Village.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:M%C5%A9i_N%C3%A9_Fishing_Village.jpg",
    "author": "Woong Deewaa",
    "license": "CC BY-SA 4.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
    "note": "Ghim điểm ghé riêng nếu đoàn muốn dừng tham quan."
  },
  {
    "name": "Thuyền cá ở Mũi Né",
    "alt": "Thuyền đánh cá trên vùng nước ven làng chài Mũi Né",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/Fishing_village_%2814429033158%29.jpg/960px-Fishing_village_%2814429033158%29.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Fishing_village_%2814429033158%29.jpg",
    "author": "Erwin Verbruggen",
    "license": "CC BY-SA 2.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/",
    "note": "Chừa thời gian dừng trước giờ nhận phòng."
  }
];

const HA_TIEN_PORT_PHOTOS = [
  {
    "name": "Núi Tô Châu",
    "alt": "Núi Tô Châu nhìn từ khu vực bến tàu khách Hà Tiên trong ảnh tư liệu",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/N%C3%BAi_T%C3%B4_Ch%C3%A2u%2C_H%C3%A0_Ti%C3%AAn.jpg/960px-N%C3%BAi_T%C3%B4_Ch%C3%A2u%2C_H%C3%A0_Ti%C3%AAn.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:N%C3%BAi_T%C3%B4_Ch%C3%A2u%2C_H%C3%A0_Ti%C3%AAn.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Lấy địa chỉ trên vé làm điểm trả thực tế."
  },
  {
    "name": "Thạch Động",
    "alt": "Núi Thạch Động ở Hà Tiên nhìn từ xa",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Thachdong.jpg/500px-Thachdong.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Thachdong.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Nếu ghé tham quan, chừa đủ thời gian trước giờ tàu."
  }
];

const RACH_GIA_PHOTOS = [
  {
    "name": "Đền Nguyễn Trung Trực",
    "alt": "Đền thờ Nguyễn Trung Trực ở Rạch Giá trong ảnh tư liệu",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/%C4%90%E1%BB%81n_th%E1%BB%9D_Nguy%E1%BB%85n_Trung_Tr%E1%BB%B1c_%28R%E1%BA%A1ch_Gi%C3%A1%29.jpg/960px-%C4%90%E1%BB%81n_th%E1%BB%9D_Nguy%E1%BB%85n_Trung_Tr%E1%BB%B1c_%28R%E1%BA%A1ch_Gi%C3%A1%29.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:%C4%90%E1%BB%81n_th%E1%BB%9D_Nguy%E1%BB%85n_Trung_Tr%E1%BB%B1c_%28R%E1%BA%A1ch_Gi%C3%A1%29.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Thêm đền làm điểm ghé nếu đi tham quan."
  },
  {
    "name": "Tượng Nguyễn Trung Trực",
    "alt": "Tượng Nguyễn Trung Trực trong ảnh tư liệu Rạch Giá",
    "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/T%C6%B0%E1%BB%A3ng_Nguy%E1%BB%85n_Trung_Tr%E1%BB%B1c.jpg/960px-T%C6%B0%E1%BB%A3ng_Nguy%E1%BB%85n_Trung_Tr%E1%BB%B1c.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:T%C6%B0%E1%BB%A3ng_Nguy%E1%BB%85n_Trung_Tr%E1%BB%B1c.jpg",
    "author": "Bùi Thụy Đào Nguyên",
    "license": "CC BY-SA 3.0",
    "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
    "note": "Thống nhất nơi xe được phép dừng nếu hẹn đón trong trung tâm."
  }
];

const DESTINATION_GUIDES = {
  "sai-gon-di-dong-xoai": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Nga_tu_Dong_Xoai_-_Binh_Phuoc.jpg/960px-Nga_tu_Dong_Xoai_-_Binh_Phuoc.jpg",
      "alt": "Ngã tư Đồng Xoài, ảnh tư liệu năm 2016",
      "source": "https://commons.wikimedia.org/wiki/File:Nga_tu_Dong_Xoai_-_Binh_Phuoc.jpg",
      "author": "K1eprongbuon812",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "xe-di-go-cong": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5d/Dinh_%C4%90%E1%BB%91c_ph%E1%BB%A7_H%E1%BA%A3i_-_Tp.G%C3%B2_C%C3%B4ng.jpg/960px-Dinh_%C4%90%E1%BB%91c_ph%E1%BB%A7_H%E1%BA%A3i_-_Tp.G%C3%B2_C%C3%B4ng.jpg",
      "alt": "Dinh Đốc phủ Hải tại Gò Công, ảnh tư liệu năm 2024",
      "source": "https://commons.wikimedia.org/wiki/File:Dinh_%C4%90%E1%BB%91c_ph%E1%BB%A7_H%E1%BA%A3i_-_Tp.G%C3%B2_C%C3%B4ng.jpg",
      "author": "Nguyengc1712",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "xe-di-hon-rom": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/H%C3%B2n_R%C6%A1m.jpg/960px-H%C3%B2n_R%C6%A1m.jpg",
      "alt": "Cảnh Hòn Rơm, Mũi Né, ảnh tư liệu năm 2008",
      "source": "https://commons.wikimedia.org/wiki/File:H%C3%B2n_R%C6%A1m.jpg",
      "author": "Liftold",
      "license": "CC BY-SA 3.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
    }
  },
  "dat-xe-di-khu-du-lich-buu-long": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/H%E1%BB%93_Long_%E1%BA%A8n_-_10398247865.jpg/960px-H%E1%BB%93_Long_%E1%BA%A8n_-_10398247865.jpg",
      "alt": "Hồ Long Ẩn tại Bửu Long, ảnh tư liệu năm 2013",
      "source": "https://commons.wikimedia.org/wiki/File:H%E1%BB%93_Long_%E1%BA%A8n_-_10398247865.jpg",
      "author": "Bem photography:",
      "license": "CC BY 2.0",
      "licenseUrl": "https://creativecommons.org/licenses/by/2.0/"
    }
  },
  "thue-xe-tphcm-di-tan-chau-an-giang": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Binh_Minh_Bo_song_tan_chau%2C_tp._Tan_chau%2C_Angiang%2C29-10-2013_dyt_-_panoramio.jpg/960px-Binh_Minh_Bo_song_tan_chau%2C_tp._Tan_chau%2C_Angiang%2C29-10-2013_dyt_-_panoramio.jpg",
      "alt": "Bình minh bên bờ sông Tân Châu, ảnh tư liệu năm 2013",
      "source": "https://commons.wikimedia.org/wiki/File:Binh_Minh_Bo_song_tan_chau%2C_tp._Tan_chau%2C_Angiang%2C29-10-2013_dyt_-_panoramio.jpg",
      "author": "trungydang",
      "license": "CC BY 3.0",
      "licenseUrl": "https://creativecommons.org/licenses/by/3.0/"
    }
  },
  "xe-di-khu-du-lich-dai-nam": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Dai_nam_main_workship.jpg/960px-Dai_nam_main_workship.jpg",
      "alt": "Khu thờ chính Đại Nam Quốc Tự, ảnh tư liệu năm 2008",
      "source": "https://commons.wikimedia.org/wiki/File:Dai_nam_main_workship.jpg",
      "author": "Mekongforest",
      "license": "Public domain",
      "licenseUrl": "https://creativecommons.org/publicdomain/mark/1.0/"
    }
  },
  "thue-xe-tphcm-di-tan-an-long-an": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fb/Th%C3%A0nh_ph%E1%BB%91_T%C3%A2n_An.jpg/960px-Th%C3%A0nh_ph%E1%BB%91_T%C3%A2n_An.jpg",
      "alt": "Một góc khu đô thị Tân An, ảnh tư liệu năm 2020",
      "source": "https://commons.wikimedia.org/wiki/File:Th%C3%A0nh_ph%E1%BB%91_T%C3%A2n_An.jpg",
      "author": "Tantq1029",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "thue-xe-tphcm-di-tri-ton-an-giang": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Canhdongtapa.jpg/960px-Canhdongtapa.jpg",
      "alt": "Cánh đồng Tà Pạ tại Trị Tôn, ảnh tư liệu năm 2013",
      "source": "https://commons.wikimedia.org/wiki/File:Canhdongtapa.jpg",
      "author": "Hoangvantoanajc",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "thue-xe-tphcm-di-bien-ninh-chu": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/B%C3%A3i_bi%E1%BB%83n_Ninh_Ch%E1%BB%AF.JPG/960px-B%C3%A3i_bi%E1%BB%83n_Ninh_Ch%E1%BB%AF.JPG",
      "alt": "Bãi biển Ninh Chữ, ảnh tư liệu năm 2013",
      "source": "https://commons.wikimedia.org/wiki/File:B%C3%A3i_bi%E1%BB%83n_Ninh_Ch%E1%BB%AF.JPG",
      "author": "Phương Huy",
      "license": "Public domain",
      "licenseUrl": "https://creativecommons.org/publicdomain/mark/1.0/"
    }
  },
  "xe-di-pleiku": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Ho_T%27Nung_%282%29.jpg/960px-Ho_T%27Nung_%282%29.jpg",
      "alt": "Biển Hồ T’Nưng tại Pleiku, ảnh tư liệu năm 2012",
      "source": "https://commons.wikimedia.org/wiki/File:Ho_T%27Nung_%282%29.jpg",
      "author": "Phó Nháy",
      "license": "CC BY-SA 3.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
    }
  },
  "thue-xe-di-ho-tri-an": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/%C4%90%E1%BA%A3o_%C3%93_%E1%BB%9F_%C4%90%E1%BB%93ng_Nai_th9n2019_%28h%E1%BB%93_Tr%E1%BB%8B_An%29_%282%29.jpg/960px-%C4%90%E1%BA%A3o_%C3%93_%E1%BB%9F_%C4%90%E1%BB%93ng_Nai_th9n2019_%28h%E1%BB%93_Tr%E1%BB%8B_An%29_%282%29.jpg",
      "alt": "Cảnh mặt hồ Trị An và đảo Ó ở Đồng Nai, ảnh tư liệu năm 2019",
      "source": "https://commons.wikimedia.org/wiki/File:%C4%90%E1%BA%A3o_%C3%93_%E1%BB%9F_%C4%90%E1%BB%93ng_Nai_th9n2019_%28h%E1%BB%93_Tr%E1%BB%8B_An%29_%282%29.jpg",
      "author": "Phương Huy",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "thue-xe-di-thac-giang-dien": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Giang_Dien_Waterfall.JPG/960px-Giang_Dien_Waterfall.JPG",
      "alt": "Thác Giang Điền chảy qua những bậc đá giữa hàng cây",
      "source": "https://commons.wikimedia.org/wiki/File:Giang_Dien_Waterfall.JPG",
      "author": "Prenn",
      "license": "CC BY-SA 3.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
    }
  },
  "thue-xe-di-ho-dau-tieng": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Dau_Tieng_Reservoir_from_Black_Virgin_Mountain_2026-12-27_0421Z.jpg/960px-Dau_Tieng_Reservoir_from_Black_Virgin_Mountain_2026-12-27_0421Z.jpg",
      "alt": "Hồ Dầu Tiếng và đồng ruộng nhìn từ Núi Bà Đen",
      "source": "https://commons.wikimedia.org/wiki/File:Dau_Tieng_Reservoir_from_Black_Virgin_Mountain_2026-12-27_0421Z.jpg",
      "author": "Tkin VN014",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "xe-di-gia-nghia": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Gia_Ngh%C4%A9a%2C_%C4%90%C4%83k_N%C3%B4ng%2C_Vi%E1%BB%87t_Nam.jpg/960px-Gia_Ngh%C4%A9a%2C_%C4%90%C4%83k_N%C3%B4ng%2C_Vi%E1%BB%87t_Nam.jpg",
      "alt": "Cảnh hồ và cầu tại Gia Nghĩa, ảnh tư liệu năm 2011",
      "source": "https://commons.wikimedia.org/wiki/File:Gia_Ngh%C4%A9a%2C_%C4%90%C4%83k_N%C3%B4ng%2C_Vi%E1%BB%87t_Nam.jpg",
      "author": "TuanUt",
      "license": "CC BY-SA 3.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
    }
  },
  "xe-di-tuy-hoa": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Tuy_Ho%C3%A0_beach%2C_Ph%C3%BA_Y%C3%AAn.jpg/960px-Tuy_Ho%C3%A0_beach%2C_Ph%C3%BA_Y%C3%AAn.jpg",
      "alt": "Bãi biển Tuy Hòa với bờ cát dài và biển xanh",
      "source": "https://commons.wikimedia.org/wiki/File:Tuy_Ho%C3%A0_beach%2C_Ph%C3%BA_Y%C3%AAn.jpg",
      "author": "Baoothersks",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "thue-xe-di-phuoc-hai": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Bi%E1%BB%83n_Ph%C6%B0%E1%BB%9Bc_H%E1%BA%A3i_nh%C3%ACn_t%E1%BB%AB_n%C3%BAi_K%E1%BB%B3_V%C3%A2n.png/960px-Bi%E1%BB%83n_Ph%C6%B0%E1%BB%9Bc_H%E1%BA%A3i_nh%C3%ACn_t%E1%BB%AB_n%C3%BAi_K%E1%BB%B3_V%C3%A2n.png",
      "alt": "Toàn cảnh biển Phước Hải nhìn từ núi Kỳ Vân (Minh Đạm)",
      "source": "https://commons.wikimedia.org/wiki/File:Bi%E1%BB%83n_Ph%C6%B0%E1%BB%9Bc_H%E1%BA%A3i_nh%C3%ACn_t%E1%BB%AB_n%C3%BAi_K%E1%BB%B3_V%C3%A2n.png",
      "author": "Hoang1708",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "thue-xe-di-hai-dang-ke-ga": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Ke_Ga_Lighthouse_in_early_morning_of_Phan_Thiet%2C_Binh_Thuan%2C_Vietnam.jpg/960px-Ke_Ga_Lighthouse_in_early_morning_of_Phan_Thiet%2C_Binh_Thuan%2C_Vietnam.jpg",
      "alt": "Hải đăng Kê Gà trên đảo lúc bình minh",
      "source": "https://commons.wikimedia.org/wiki/File:Ke_Ga_Lighthouse_in_early_morning_of_Phan_Thiet%2C_Binh_Thuan%2C_Vietnam.jpg",
      "author": "Vietnam Photo Tours | An Bui",
      "license": "CC BY 2.0",
      "licenseUrl": "https://creativecommons.org/licenses/by/2.0/"
    }
  },
  "thue-xe-tphcm-di-vinh-vinh-hy": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Vinh_hy_bay.jpg/960px-Vinh_hy_bay.jpg",
      "alt": "Toàn cảnh vịnh Vĩnh Hy, tàu thuyền neo đậu giữa núi và biển",
      "source": "https://commons.wikimedia.org/wiki/File:Vinh_hy_bay.jpg",
      "author": "Karel Bilek",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "thue-xe-di-cho-noi-cai-be": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Cai_Be_2_bridge%2C_January-2022_%28Twilight%29.jpg/960px-Cai_Be_2_bridge%2C_January-2022_%28Twilight%29.jpg",
      "alt": "Hoàng hôn trên sông Cái Bè nhìn từ cầu Cái Bè 2, ảnh năm 2022",
      "source": "https://commons.wikimedia.org/wiki/File:Cai_Be_2_bridge%2C_January-2022_%28Twilight%29.jpg",
      "author": "Khả Vân Đại Hãn",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "sai-gon-di-duc-trong": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Pongour_Waterfall%2C_Dalat.jpg/960px-Pongour_Waterfall%2C_Dalat.jpg",
      "alt": "Thác Pongour với nhiều tầng đá tại khu vực Đức Trọng, Lâm Đồng",
      "source": "https://commons.wikimedia.org/wiki/File:Pongour_Waterfall%2C_Dalat.jpg",
      "author": "Rick McCharles",
      "license": "CC BY 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by/4.0/"
    }
  },
  "sai-gon-di-binh-chau": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/Su%E1%BB%91i_kho%C3%A1ng_n%C3%B3ng_B%C3%ACnh_Ch%C3%A2u.jpg/960px-Su%E1%BB%91i_kho%C3%A1ng_n%C3%B3ng_B%C3%ACnh_Ch%C3%A2u.jpg",
      "alt": "Khu suối khoáng nóng Bình Châu trong ảnh tư liệu",
      "source": "https://commons.wikimedia.org/wiki/File:Su%E1%BB%91i_kho%C3%A1ng_n%C3%B3ng_B%C3%ACnh_Ch%C3%A2u.jpg",
      "author": "Bùi Thụy Đào Nguyên",
      "license": "CC BY-SA 3.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
    }
  },
  "sai-gon-di-cam-ranh": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Bi%E1%BB%83n_Cam_Ranh.jpg/960px-Bi%E1%BB%83n_Cam_Ranh.jpg",
      "alt": "Khung cảnh biển Cam Ranh, Khánh Hòa",
      "source": "https://commons.wikimedia.org/wiki/File:Bi%E1%BB%83n_Cam_Ranh.jpg",
      "author": "GDAE",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "thue-xe-tphcm-di-cao-lanh-dong-thap": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/V%C4%83n_mi%E1%BA%BFu_Cao_L%C3%A3nh.jpg/960px-V%C4%83n_mi%E1%BA%BFu_Cao_L%C3%A3nh.jpg",
      "alt": "Văn Thánh miếu Cao Lãnh, Đồng Tháp",
      "source": "https://commons.wikimedia.org/wiki/File:V%C4%83n_mi%E1%BA%BFu_Cao_L%C3%A3nh.jpg",
      "author": "Bùi Thụy Đào Nguyên",
      "license": "CC BY-SA 3.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
    }
  },
  "thue-xe-di-nui-ba-den-tay-ninh": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/N%C3%BAi_B%C3%A0_%C4%90en_%2801%29.jpg/960px-N%C3%BAi_B%C3%A0_%C4%90en_%2801%29.jpg",
      "alt": "Một góc Núi Bà Đen, Tây Ninh",
      "source": "https://commons.wikimedia.org/wiki/File:N%C3%BAi_B%C3%A0_%C4%90en_%2801%29.jpg",
      "author": "Vietic2",
      "license": "CC BY 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by/4.0/"
    }
  },
  "thue-xe-di-vuon-quoc-gia-cat-tien": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Cat_Tien_Park%2C_Vietnam%2C_lowland_tropical_forest.jpg/960px-Cat_Tien_Park%2C_Vietnam%2C_lowland_tropical_forest.jpg",
      "alt": "Rừng nhiệt đới vùng thấp tại Vườn quốc gia Cát Tiên",
      "source": "https://commons.wikimedia.org/wiki/File:Cat_Tien_Park%2C_Vietnam%2C_lowland_tropical_forest.jpg",
      "author": "Vyacheslav Argenberg",
      "license": "CC BY 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by/4.0/"
    }
  },
  "dat-xe-di-bien-hoa": {
    "hero": {
      "src": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/21/V%C4%83n_Mi%E1%BA%BFu_M%C3%B4n.jpg/960px-V%C4%83n_Mi%E1%BA%BFu_M%C3%B4n.jpg",
      "alt": "Cổng Văn Miếu Trấn Biên ở Biên Hòa",
      "source": "https://commons.wikimedia.org/wiki/File:V%C4%83n_Mi%E1%BA%BFu_M%C3%B4n.jpg",
      "author": "Thuydaonguyen",
      "license": "CC BY-SA 3.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
    }
  },
  "sai-gon-di-ho-coc": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Doi_c%C3%A1t_ven_bi%E1%BB%83n_H%E1%BB%93_C%E1%BB%91c%2C_th%C3%A1ng_11-2024.png/960px-Doi_c%C3%A1t_ven_bi%E1%BB%83n_H%E1%BB%93_C%E1%BB%91c%2C_th%C3%A1ng_11-2024.png",
      "alt": "Doi cát bên bờ biển Hồ Cốc",
      "source": "https://commons.wikimedia.org/wiki/File:Doi_c%C3%A1t_ven_bi%E1%BB%83n_H%E1%BB%93_C%E1%BB%91c%2C_th%C3%A1ng_11-2024.png",
      "author": "Hoang1708",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "thue-xe-tp-hcm-di-phan-rang-thap-cham": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/01/Po_Klong_Garai%2C_Champa_Hindu_temples_complex_01.jpg/960px-Po_Klong_Garai%2C_Champa_Hindu_temples_complex_01.jpg",
      "alt": "Cụm tháp Chăm Pô Klông Garai tại Phan Rang – Tháp Chàm",
      "source": "https://commons.wikimedia.org/wiki/File:Po_Klong_Garai%2C_Champa_Hindu_temples_complex_01.jpg",
      "author": "Ms Sarah Welch",
      "license": "CC0 1.0",
      "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    }
  },
  "xe-di-buon-ma-thuot": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Buon_Ma_Thuot.jpg/960px-Buon_Ma_Thuot.jpg",
      "alt": "Ngã Sáu Ban Mê ở trung tâm Buôn Ma Thuột",
      "source": "https://commons.wikimedia.org/wiki/File:Buon_Ma_Thuot.jpg",
      "author": "Gorik Francois",
      "license": "CC BY-SA 2.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/"
    }
  },
  "xe-di-quy-nhon": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Quy_Nhon_Beach_Promenade.jpg/960px-Quy_Nhon_Beach_Promenade.jpg",
      "alt": "Đường dạo ven biển và bờ cát Quy Nhơn",
      "source": "https://commons.wikimedia.org/wiki/File:Quy_Nhon_Beach_Promenade.jpg",
      "author": "VeeWin",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "sai-gon-di-bao-loc": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Th%C3%A1c_%C4%90%E1%BA%A1m%27ri_B%E1%BA%A3o_L%E1%BB%99c.jpg/960px-Th%C3%A1c_%C4%90%E1%BA%A1m%27ri_B%E1%BA%A3o_L%E1%BB%99c.jpg",
      "alt": "Dòng thác Đambri đổ xuống giữa vách đá và cây xanh ở Bảo Lộc",
      "source": "https://commons.wikimedia.org/wiki/File:Th%C3%A1c_%C4%90%E1%BA%A1m%27ri_B%E1%BA%A3o_L%E1%BB%99c.jpg",
      "author": "Tramdungxanh",
      "license": "CC0 1.0",
      "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/"
    }
  },
  "thue-xe-tphcm-di-long-xuyen-an-giang": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Ch%E1%BB%A3_n%E1%BB%95i_Long_Xuy%C3%AAn.jpg/960px-Ch%E1%BB%A3_n%E1%BB%95i_Long_Xuy%C3%AAn.jpg",
      "alt": "Ghe hàng họp chợ nổi Long Xuyên trên sông Hậu",
      "source": "https://commons.wikimedia.org/wiki/File:Ch%E1%BB%A3_n%E1%BB%95i_Long_Xuy%C3%AAn.jpg",
      "author": "Bùi Thụy Đào Nguyên",
      "license": "CC BY-SA 3.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
    }
  },
  "thue-xe-tphcm-di-sa-dec-dong-thap": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Nh%C3%A0_c%E1%BB%95_Hu%E1%BB%B3nh_Th%E1%BB%A7y_L%C3%AA.jpg/960px-Nh%C3%A0_c%E1%BB%95_Hu%E1%BB%B3nh_Th%E1%BB%A7y_L%C3%AA.jpg",
      "alt": "Mặt tiền nhà cổ Huỳnh Thủy Lê ở Sa Đéc, Đồng Tháp",
      "source": "https://commons.wikimedia.org/wiki/File:Nh%C3%A0_c%E1%BB%95_Hu%E1%BB%B3nh_Th%E1%BB%A7y_L%C3%AA.jpg",
      "author": "Bùi Thụy Đào Nguyên",
      "license": "CC BY-SA 3.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/"
    }
  },
  "thue-xe-tphcm-di-soc-trang": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Ch%C3%B9a_D%C6%A1i_S%C3%B3c_Tr%C4%83ng_%2840553739771%29.jpg/960px-Ch%C3%B9a_D%C6%A1i_S%C3%B3c_Tr%C4%83ng_%2840553739771%29.jpg",
      "alt": "Kiến trúc chùa Dơi tại Sóc Trăng",
      "source": "https://commons.wikimedia.org/wiki/File:Ch%C3%B9a_D%C6%A1i_S%C3%B3c_Tr%C4%83ng_%2840553739771%29.jpg",
      "author": "Mai Lan",
      "license": "CC BY-SA 2.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/"
    }
  },
  "thue-xe-tu-tphcm-di-my-tho-tien-giang": {
    "hero": {
      "src": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/Ch%C3%B9a_V%C4%A9nh_Tr%C3%A0ng_%2801%29.jpg/960px-Ch%C3%B9a_V%C4%A9nh_Tr%C3%A0ng_%2801%29.jpg",
      "alt": "Kiến trúc mặt tiền chùa Vĩnh Tràng ở Mỹ Tho",
      "source": "https://commons.wikimedia.org/wiki/File:Ch%C3%B9a_V%C4%A9nh_Tr%C3%A0ng_%2801%29.jpg",
      "author": "GiaoThong2013",
      "license": "CC BY-SA 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/"
    }
  },
  "thue-xe-tphcm-di-chau-doc-an-giang": {
    name: "Châu Đốc",
    photos: CHAU_DOC_PHOTOS,
    hero: CHAU_DOC_PHOTOS[0],
    tourismUrl: CHAU_DOC_PHOTOS[0].source,
    tourismLabel: "Wikimedia Commons (ảnh tư liệu)",
  },
  "thue-xe-tphcm-di-thanh-pho-vinh-long": {
    name: "Vĩnh Long",
    photos: VINH_LONG_PHOTOS,
    hero: VINH_LONG_PHOTOS[0],
    tourismUrl: VINH_LONG_PHOTOS[0].source,
    tourismLabel: "Wikimedia Commons (ảnh tư liệu)",
  },
  "thue-xe-tphcm-di-binh-phuoc": {name: "Bình Phước", photos: BINH_PHUOC_PHOTOS, hero: BINH_PHUOC_PHOTOS[0], tourismUrl: "https://commons.wikimedia.org/wiki/Category:Dong_Xoai", tourismLabel: "Wikimedia Commons (ảnh tư liệu)"},
  "thue-xe-tphcm-di-la-gi": {name: "La Gi", photos: LA_GI_PHOTOS, hero: LA_GI_PHOTOS[0], tourismUrl: "https://commons.wikimedia.org/wiki/Category:La_Gi", tourismLabel: "Wikimedia Commons (ảnh tư liệu)"},
  "thue-xe-tphcm-di-ben-tre": {
    name: "Bến Tre", photos: BEN_TRE_PHOTOS, hero: BEN_TRE_PHOTOS[0],
    tourismUrl: "https://vietnam.travel/things-to-do/4-memorable-days-mekong-delta/"
  },
  "thue-xe-tphcm-di-long-hai": {
    name: "Long Hải", photos: LONG_HAI_PHOTOS, hero: LONG_HAI_PHOTOS[0],
    tourismUrl: "https://hello.hochiminhcity.gov.vn/vi/discover/dinh-co-long-hai",
    tourismLabel: "Cổng thông tin Du lịch TP.HCM"
  },
  "thue-xe-tphcm-di-tay-ninh": {
    name: "Tây Ninh",
    photos: TAY_NINH_PHOTOS,
    hero: TAY_NINH_PHOTOS[0],
    tourismUrl: "https://vietnam.travel/place-to-go/southeastern-vietnam/tay-ninh/"
  },
  "thue-xe-tphcm-di-nha-trang": {
    name: "Nha Trang",
    photos: NHA_TRANG_PHOTOS,
    hero: NHA_TRANG_PHOTOS[0],
    tourismUrl: "https://vietnam.travel/place-to-go/south-central-coast-central-highlands/nha-trang/"
  },
  "thue-xe-tphcm-di-can-tho": {
    name: "Cần Thơ",
    photos: CAN_THO_PHOTOS,
    hero: CAN_THO_PHOTOS[0],
    tourismUrl: "https://vietnam.travel/place-to-go/mekong-delta/can-tho/"
  },
  "thue-xe-tphcm-di-phan-thiet": {
    name: "Phan Thiết – Mũi Né",
    photos: PHAN_THIET_PHOTOS,
    hero: PHAN_THIET_PHOTOS[0],
    tourismUrl: "https://vietnam.travel/things-to-do/mui-ne-land-sand-dunes-and-water-sports/",
    tourismLabel: "Cổng thông tin Du lịch Việt Nam"
  },
  "thue-xe-tphcm-di-ho-tram": {
    name: "Hồ Tràm",
    photos: HO_TRAM_PHOTOS,
    hero: HO_TRAM_PHOTOS[0],
    tourismUrl: "https://hello.hochiminhcity.gov.vn/vi/discover/bien-ho-tram-ho-coc",
    tourismLabel: "Cổng thông tin Du lịch TP.HCM"
  },
  "thue-xe-tphcm-di-vung-tau": {
    name: "Vũng Tàu",
    photos: VUNG_TAU_PHOTOS,
    hero: VUNG_TAU_PHOTOS[1],
    tourismUrl: "https://vietnam.travel/things-to-do/vung-tau-mediterranean-getaway-east-sea/"
  },
  "thue-xe-tphcm-di-tp-ca-mau": {
    name: "Cà Mau",
    photos: CA_MAU_PHOTOS,
    hero: CA_MAU_PHOTOS[0],
    tourismUrl: CA_MAU_PHOTOS[0].source,
    tourismLabel: "Wikimedia Commons (ảnh tư liệu)",
  },
  "dat-xe-di-bac-lieu": {
    name: "Bạc Liêu",
    photos: BAC_LIEU_PHOTOS,
    hero: BAC_LIEU_PHOTOS[0],
    tourismUrl: BAC_LIEU_PHOTOS[0].source,
    tourismLabel: "Wikimedia Commons (ảnh tư liệu)",
  },
  "dat-xe-di-tra-vinh": {
    name: "Trà Vinh",
    photos: TRA_VINH_PHOTOS,
    hero: TRA_VINH_PHOTOS[0],
    tourismUrl: TRA_VINH_PHOTOS[0].source,
    tourismLabel: "Wikimedia Commons (ảnh tư liệu)",
  },
  "dat-xe-di-mui-ne": {
    name: "Mũi Né",
    photos: MUI_NE_PHOTOS,
    hero: MUI_NE_PHOTOS[0],
    tourismUrl: MUI_NE_PHOTOS[0].source,
    tourismLabel: "Wikimedia Commons (ảnh tư liệu)",
  },
  "sai-gon-di-cang-ha-tien": {
    name: "Hà Tiên",
    photos: HA_TIEN_PORT_PHOTOS,
    hero: HA_TIEN_PORT_PHOTOS[0],
    tourismUrl: HA_TIEN_PORT_PHOTOS[0].source,
    tourismLabel: "Wikimedia Commons (ảnh tư liệu)",
  },
  "sai-gon-di-rach-gia": {
    name: "Rạch Giá",
    photos: RACH_GIA_PHOTOS,
    hero: RACH_GIA_PHOTOS[0],
    tourismUrl: RACH_GIA_PHOTOS[0].source,
    tourismLabel: "Wikimedia Commons (ảnh tư liệu)",
  },
  "thue-xe-tphcm-di-da-lat": {
    name: "Đà Lạt",
    photos: DA_LAT_PHOTOS,
    hero: DA_LAT_PHOTOS[0],
    tourismUrl: "https://vietnam.travel/place-to-go/south-central-coast-central-highlands/dalat/"
  }
};

function DestinationPhoto({ photo, hero = false }) {
  return (
    <Box component="figure" sx={{ m: 0, overflow: "hidden", borderRadius: 3, bgcolor: "#f1f5f9" }}>
      <Box component="img"
        src={photo.src}
        alt={photo.alt}
        loading={hero ? "eager" : "lazy"}
        decoding="async"
        referrerPolicy="no-referrer"
        sx={{ width: "100%", display: "block", aspectRatio: hero ? { xs: "4/3", md: "16/7" } : "4/3", objectFit: "cover" }}
      />
      <Box component="figcaption" sx={{ p: 1.5, fontSize: 12, color: "#475569" }}>
        {hero ? photo.alt : photo.name} · <a href={photo.source}>{photo.author}</a> ·{" "}
        <a href={photo.licenseUrl}>{photo.license}</a> · Ảnh tư liệu
      </Box>
    </Box>
  );
}

function DestinationTravelGuide({ guide }) {
  return (
    <section style={styles.card}>
      <h2 style={styles.sectionTitle}>Khám phá {guide.name} theo hành trình của bạn</h2>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" }, gap: 2 }}>
        {guide.photos.map((photo) => (
          <Box key={photo.name} sx={{ border: "1px solid #e2e8f0", borderRadius: 3, overflow: "hidden" }}>
            <DestinationPhoto photo={photo} />
            <Box sx={{ p: 2 }}>
              <Typography component="h3" fontWeight={800} sx={{ mb: 1 }}>{photo.name}</Typography>
              <p style={styles.text}>{photo.note}</p>
            </Box>
          </Box>
        ))}
      </Box>
      <p style={{ ...styles.text, marginTop: 16 }}>
        Tham khảo thêm{" "}
        <a href={guide.tourismUrl} target="_blank" rel="noopener noreferrer">
          {guide.tourismLabel === "Wikimedia Commons (ảnh tư liệu)" ? `ảnh tư liệu ${guide.name} trên Wikimedia Commons` : `hướng dẫn ${guide.name} của ${guide.tourismLabel || "Cổng thông tin du lịch Việt Nam"}`}
        </a>.
      </p>
    </section>
  );
}

export default function SeoRoutePage({ routeKey }) {
  const navigate = useNavigate();
  const { seoPath } = useParams();
  const [zaloPhone, setZaloPhone] = useState("0326184628");
  const [remoteRoute, setRemoteRoute] = useState(null);
  const [remoteRelatedRoutes, setRemoteRelatedRoutes] = useState([]);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeNotFound, setRouteNotFound] = useState(false);
  const appStoreUrl = "https://apps.apple.com/vn/app/goviet247/id6767422059";
  const playStoreUrl =
    "https://play.google.com/store/apps/details?id=com.goviet247.rider";

  const requestedPath = routeKey || seoPath;
  const route = remoteRoute;
  const editorial = route?.editorial;
  const destinationGuide = DESTINATION_GUIDES[route?.path];

  useEffect(() => {
    if (!requestedPath) {
      setRemoteRoute(null);
      setRemoteRelatedRoutes([]);
      setRouteLoading(false);
      setRouteNotFound(false);
      return undefined;
    }

    const controller = new AbortController();
    setRouteLoading(true);
    setRouteNotFound(false);

    getSeoRouteByPath(requestedPath, { signal: controller.signal })
      .then((data) => {
        setRemoteRoute(data.route);
        setRemoteRelatedRoutes(data.relatedRoutes || []);
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setRemoteRoute(null);
        setRemoteRelatedRoutes([]);
        setRouteNotFound(error.status === 404);
        console.error("Load SEO route failed:", error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setRouteLoading(false);
      });

    return () => controller.abort();
  }, [requestedPath]);

  /*
   * Chuyển khách sang trang đặt xe và yêu cầu trang /dat-xe
   * tự cuộn tới, sau đó focus vào ô Điểm đón.
   */
  const goToBookingPage = () => {
    navigate("/dat-xe", {
      state: {
        focusField: "pickup",
        source: "seo-route",
        routeFrom: route?.from,
        routeTo: route?.to,
      },
    });
  };

  /*
   * Style dùng chung cho 2 ô nhập giả.
   * Hai ô này chỉ đóng vai trò CTA, khách bấm vào sẽ sang trang /dat-xe.
   */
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

      "&.Mui-focused fieldset": {
        borderColor: "#f97316",
        borderWidth: 2,
      },
    },

    "& .MuiInputBase-input": {
      cursor: "pointer",
      fontWeight: 700,
      fontSize: 15,
    },

    "& .MuiInputBase-input::placeholder": {
      color: "#64748b",
      opacity: 1,
      fontWeight: 600,
    },
  };

  useEffect(() => {
    async function loadConfig() {
      try {
        const cfg = await getPublicSystemConfig();
        const phone = cfg?.supportPhoneRider || "0326184628";
        setZaloPhone(String(phone).replace(/\D/g, ""));
      } catch (err) {
        console.error("Load SEO route system config failed:", err);
      }
    }

    loadConfig();
  }, []);

  useEffect(() => {
    if (!route) return;

    document.title = `${route.title} | GoViet247`;

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = `https://goviet247.com/${encodeURI(route.path)}`;

    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.appendChild(robots);
    }
    robots.content = route.indexable ? "index,follow" : "noindex,follow";

    const description = route.description;
    let meta = document.querySelector('meta[name="description"]');

    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }

    meta.setAttribute("content", description);

    return () => {
      if (canonical.isConnected) canonical.remove();
      if (robots.isConnected) robots.remove();
    };
  }, [route]);

  if (routeLoading) {
    return <main style={styles.page}>Đang tải thông tin tuyến xe...</main>;
  }

  if (!route || routeNotFound) {
    return <main style={styles.page}>Không tìm thấy tuyến xe.</main>;
  }

  const provinceHubLinks = getProvinceHubLinks(route);
  const smartHubLinks = getSmartHubLinks(route);

  const relatedRoutes = remoteRelatedRoutes
    .filter((item) => item.key !== route.key)
    .filter((item) => item.path !== route.path)
    .filter((item) => {
      const sameFrom = item.from === route.from;
      const sameTo = item.to === route.to;

      const reverseRoute = item.from === route.to && item.to === route.from;

      const sameArea =
        item.from === route.from ||
        item.to === route.from ||
        item.from === route.to ||
        item.to === route.to;

      const isUsefulRoute =
        !["các tỉnh", "theo nhu cầu"].includes(
          String(item.to || "").toLowerCase(),
        ) &&
        !["các tỉnh", "theo nhu cầu"].includes(
          String(item.from || "").toLowerCase(),
        );

      return isUsefulRoute && (sameFrom || sameTo || reverseRoute || sameArea);
    })
    .filter((item, index, arr) => {
      return arr.findIndex((x) => x.path === item.path) === index;
    })
    .slice(0, 12);

  return (
    <main style={styles.page}>
      {/* ===================================================== */}
      {/* BREADCRUMB */}
      {/* ===================================================== */}

      <nav style={styles.breadcrumb} aria-label="Breadcrumb">
        <Link to="/" style={styles.breadcrumbLink}>
          Trang chủ
        </Link>

        <span style={styles.breadcrumbSeparator}>›</span>

        <Link to="/xe-lien-tinh" style={styles.breadcrumbLink}>
          Xe liên tỉnh
        </Link>

        <span style={styles.breadcrumbSeparator}>›</span>

        <span style={styles.breadcrumbCurrent}>
          {route.from} → {route.to}
        </span>
      </nav>

      {/* ===================================================== */}
      {/* SEO HUB description */}
      {/* ===================================================== */}

      <section style={styles.hero}>
        {destinationGuide && (
          <Box sx={{ mb: 3 }}><DestinationPhoto photo={destinationGuide.hero} hero /></Box>
        )}
        <p style={styles.badge}>GoViet247 • Xe riêng đi tỉnh</p>

        <h1 style={styles.title}>{editorial?.h1 || route.title}</h1>

        {editorial ? (
          editorial.intro.map((paragraph) => (
            <p key={paragraph} style={styles.description}>{paragraph}</p>
          ))
        ) : (
          <>
        <p style={styles.description}>{route.description}</p>

        <p style={styles.description}>
          Hành trình tham khảo từ <strong>{route.from}</strong> đến{" "}
          <strong>{route.to}</strong>. Để xem giá cho chuyến đi của bạn, hãy chọn
          địa chỉ đón và trả cụ thể, thời gian khởi hành cùng loại xe. Hệ thống
          tính giá theo thông tin bạn nhập trước khi xác nhận đặt chuyến.
        </p>
          </>
        )}

        {/* ===================================================== */}
        {/* KHỐI NHẬP HÀNH TRÌNH */}
        {/* ===================================================== */}

        <Box sx={styles.routeSearchBox}>
          <Typography sx={styles.routeSearchTitle}>Bạn muốn đi đâu?</Typography>
          {destinationGuide && (
            <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 2 }}>
              {["Xe riêng 5 chỗ", "Xe riêng 7 chỗ", "Xe riêng 16 chỗ"].map((label) => (
                <Box key={label} sx={{ bgcolor: "#fff7ed", border: "1px solid #fed7aa", color: "#9a3412", px: 1.5, py: 0.75, borderRadius: 2, fontSize: 14, fontWeight: 700 }}>
                  {label}
                </Box>
              ))}
            </Stack>
          )}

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
              placeholder={`Chọn địa chỉ đón tại ${route.from}`}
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
              placeholder={`Chọn địa chỉ trả tại ${route.to}`}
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

      {destinationGuide?.photos?.length > 0 && <DestinationTravelGuide guide={destinationGuide} />}

      {editorial ? (
        <>
          {editorial.sections.map((section) => (
            <section key={section.heading} style={styles.card}>
              <h2 style={styles.sectionTitle}>{section.heading}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph} style={styles.text}>{paragraph}</p>
              ))}
              {section.items && (
                <ul style={styles.list}>
                  {section.items.map((item) => <li key={item}>{item}</li>)}
                </ul>
              )}
            </section>
          ))}
          <section style={styles.card}>
            <h2 style={styles.sectionTitle}>Câu hỏi về chuyến {route.from} đi {route.to}</h2>
            {editorial.faqs.map((faq) => (
              <div key={faq.question}>
                <h3>{faq.question}</h3>
                <p style={styles.text}>{faq.answer}</p>
              </div>
            ))}
          </section>
          <nav style={styles.card} aria-label="Thông tin liên quan đến chuyến đi">
            <h2 style={styles.sectionTitle}>Tham khảo trước khi đặt chuyến</h2>
            <ul style={styles.list}>
              {editorial.links.map((link) => (
                <li key={link.path}><Link to={link.path}>{link.label}</Link></li>
              ))}
            </ul>
          </nav>
        </>
      ) : (
        <>
      <section style={styles.card}>
        <h2 style={styles.sectionTitle}>
          Xem giá xe {route.from} đi {route.to}
        </h2>
        <p style={styles.note}>
          Trang này không có một mức giá cố định cho cả tuyến. Giá thực tế cần
          địa chỉ đón trả cụ thể, thời gian đi, loại xe, số điểm dừng và lựa chọn
          một chiều hoặc khứ hồi. Nhập các thông tin đó để xem giá trước khi
          quyết định đặt chuyến.
        </p>
      </section>
      <section style={styles.card}>
        <h2 style={styles.sectionTitle}>
          Thông tin tuyến {route.from} → {route.to}
        </h2>

        <p style={styles.text}>
          <strong>Lộ trình tham khảo:</strong> {route.routeText}.
        </p>

        <p style={styles.text}>
          <strong>Thời gian tham khảo:</strong> {route.duration}. Thời gian và
          đường đi thực tế phụ thuộc địa chỉ đón trả, thời điểm và tình trạng
          giao thông.
        </p>
      </section>
      <section style={styles.card}>
        <h2 style={styles.sectionTitle}>Chuẩn bị thông tin trước khi xem giá</h2>
        <ul style={styles.list}>
          <li>Chọn địa chỉ đón cụ thể, không chỉ tên tỉnh hoặc khu vực.</li>
          <li>Chọn địa chỉ trả cụ thể; thêm điểm dừng nếu cần.</li>
          <li>Chọn ngày giờ, loại xe và một chiều hoặc khứ hồi.</li>
          <li>Kiểm tra quãng đường và giá hệ thống tính trước khi xác nhận.</li>
        </ul>
      </section>

      {/* ===================================================== */}
      {/* SEO HUB NAVIGATION */}
      {/* ===================================================== */}

      <nav style={styles.hubNavigation} aria-label="Danh mục xe đi tỉnh">
        {SEO_HUB_LINKS.map((item) => (
          <Link key={item.path} to={item.path} style={styles.hubNavigationLink}>
            {item.label}
          </Link>
        ))}
      </nav>

      {provinceHubLinks.length > 0 && (
        <section style={styles.provinceHubSection}>
          <div style={styles.provinceHubHeader}>
            <div>
              <p style={styles.provinceHubBadge}>Khám phá theo điểm đến</p>

              <h2 style={styles.provinceHubTitle}>
                Xem thêm các tuyến xe cùng khu vực
              </h2>
            </div>
          </div>

          <div style={styles.provinceHubLinks}>
            {provinceHubLinks.map((hub) => (
              <Link key={hub.path} to={hub.path} style={styles.provinceHubLink}>
                Xe đi {hub.label}
                <span style={styles.provinceHubArrow}>→</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {smartHubLinks.length > 0 && (
        <section style={styles.smartHubSection}>
          <div style={styles.smartHubHeader}>
            <div>
              <p style={styles.smartHubBadge}>Gợi ý theo hành trình</p>

              <h2 style={styles.smartHubTitle}>
                Dịch vụ phù hợp với tuyến này
              </h2>
            </div>
          </div>

          <div style={styles.smartHubLinks}>
            {smartHubLinks.map((hub) => (
              <Link key={hub.key} to={hub.path} style={styles.smartHubLink}>
                <span>{hub.label}</span>
                <span style={styles.smartHubArrow}>→</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {/* ----------------------------- */}

      {relatedRoutes.length > 0 && (
        <section style={styles.popularRoutes}>
          <h2 style={styles.sectionTitle}>Tuyến liên quan</h2>

          <div style={styles.routeLinks}>
            {relatedRoutes.map((item) => (
              <Link
                key={item.key}
                to={`/${item.path}`}
                style={styles.routeLink}
              >
                {item.from} → {item.to}
              </Link>
            ))}
          </div>
        </section>
      )}
        </>
      )}

      <section style={styles.cta}>
        Đặt xe {route.from} → {route.to} ngay hôm nay
        <p>
          {editorial?.cta || "Nhập thông tin chuyến đi để nhận giá nhanh và đặt xe riêng cùng GoViet247."}
        </p>
        <Link
          to="/dat-xe"
          state={{
            focusField: "pickup",
            source: "seo-route",
            routeFrom: route.from,
            routeTo: route.to,
          }}
          style={styles.ctaButton}
        >
          Nhập địa chỉ để xem giá
        </Link>
      </section>
    </main>
  );
}

const styles = {
  page: {
    maxWidth: 1080,
    margin: "0 auto",
    padding: "32px 16px 56px",
    color: "#172033",
  },
  breadcrumb: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 14,
    color: "#64748b",
    fontSize: 14,
  },

  breadcrumbLink: {
    color: "#c2410c",
    textDecoration: "none",
    fontWeight: 700,
  },

  breadcrumbSeparator: {
    color: "#94a3b8",
  },

  breadcrumbCurrent: {
    color: "#475569",
    fontWeight: 700,
  },

  hubNavigation: {
    display: "flex",
    flexWrap: "wrap",
    gap: 9,
    padding: 14,
    marginBottom: 18,
    borderRadius: 18,
    background: "#ffffff",
    border: "1px solid #e2e8f0",
  },

  hubNavigationLink: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "9px 13px",
    borderRadius: 999,
    background: "#fff7ed",
    color: "#c2410c",
    border: "1px solid #fed7aa",
    textDecoration: "none",
    fontSize: 14,
    fontWeight: 800,
  },
  hero: {
    background: "linear-gradient(135deg, #fff7ed, #ffffff)",
    border: "1px solid #fed7aa",
    borderRadius: 24,
    padding: 28,
    marginBottom: 20,
  },
  badge: {
    display: "inline-block",
    margin: "0 0 12px",
    padding: "6px 12px",
    borderRadius: 999,
    background: "#ffedd5",
    color: "#c2410c",
    fontWeight: 700,
    fontSize: 14,
  },
  title: {
    margin: "0 0 16px",
    fontSize: "clamp(30px, 5vw, 48px)",
    lineHeight: 1.12,
    fontWeight: 800,
  },
  description: {
    margin: "0 0 12px",
    fontSize: 17,
    lineHeight: 1.7,
    color: "#475569",
  },
  routeSearchBox: {
    mt: 3,
    p: {
      xs: 1.5,
      sm: 2,
    },
    borderRadius: 3,
    background: "rgba(255,255,255,0.82)",
    border: "1px solid #fed7aa",
    boxShadow: "0 12px 30px rgba(15,23,42,0.08)",
  },

  routeSearchTitle: {
    mb: 1.3,
    fontSize: {
      xs: 17,
      sm: 19,
    },
    fontWeight: 900,
    color: "#172033",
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
    boxShadow: "0 10px 24px rgba(249,115,22,0.24)",

    "&:hover": {
      bgcolor: "#ea580c",
      boxShadow: "0 12px 28px rgba(249,115,22,0.34)",
      transform: "translateY(-1px)",
    },
  },

  routeSearchNote: {
    mt: 1.1,
    fontSize: {
      xs: 12,
      sm: 13,
    },
    fontWeight: 600,
    color: "#64748b",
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
    color: "#ea580c",
    textDecoration: "none",
    fontWeight: 800,
    border: "1px solid #fdba74",
  },
  provinceHubSection: {
    padding: 18,
    marginBottom: 18,
    borderRadius: 20,
    background: "linear-gradient(135deg, #fff7ed, #ffffff)",
    border: "1px solid #fed7aa",
  },

  smartHubSection: {
    padding: 18,
    marginBottom: 18,
    borderRadius: 20,
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.04)",
  },

  smartHubHeader: {
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },

  smartHubBadge: {
    margin: "0 0 5px",
    color: "#ea580c",
    fontSize: 13,
    fontWeight: 800,
  },

  smartHubTitle: {
    margin: 0,
    color: "#172033",
    fontSize: 20,
    lineHeight: 1.35,
    fontWeight: 900,
  },

  smartHubLinks: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 10,
  },

  smartHubLink: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: "12px 14px",
    borderRadius: 14,
    background: "#f8fafc",
    color: "#334155",
    border: "1px solid #e2e8f0",
    textDecoration: "none",
    fontWeight: 800,
  },

  smartHubArrow: {
    color: "#ea580c",
    fontSize: 17,
    lineHeight: 1,
  },

  provinceHubHeader: {
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },

  provinceHubBadge: {
    margin: "0 0 5px",
    color: "#ea580c",
    fontSize: 13,
    fontWeight: 800,
  },

  provinceHubTitle: {
    margin: 0,
    color: "#172033",
    fontSize: 20,
    lineHeight: 1.35,
    fontWeight: 900,
  },

  provinceHubLinks: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
  },

  provinceHubLink: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minWidth: 170,
    padding: "11px 14px",
    borderRadius: 14,
    background: "#ffffff",
    color: "#c2410c",
    border: "1px solid #fdba74",
    textDecoration: "none",
    fontWeight: 800,
  },

  provinceHubArrow: {
    fontSize: 17,
    lineHeight: 1,
  },
  card: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 20,
    padding: 22,
    marginBottom: 18,
    boxShadow: "0 10px 30px rgba(15, 23, 42, 0.06)",
  },
  sectionTitle: {
    margin: "0 0 14px",
    fontSize: 24,
    fontWeight: 800,
  },
  note: {
    margin: 0,
    lineHeight: 1.7,
    color: "#475569",
  },
  list: {
    margin: 0,
    paddingLeft: 22,
    lineHeight: 1.9,
    color: "#475569",
    fontSize: 16,
  },
  text: {
    margin: "0 0 10px",
    lineHeight: 1.8,
    color: "#475569",
    fontSize: 16,
  },
  popularRoutes: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 20,
    padding: 22,
    marginBottom: 18,
  },
  routeLinks: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
  },
  routeLink: {
    padding: "9px 12px",
    borderRadius: 999,
    background: "#fff7ed",
    color: "#c2410c",
    border: "1px solid #fed7aa",
    textDecoration: "none",
    fontWeight: 700,
  },
  cta: {
    textAlign: "center",
    background: "#172033",
    color: "#ffffff",
    borderRadius: 24,
    padding: 28,
  },
  ctaButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    padding: "12px 18px",
    borderRadius: 999,
    background: "#f97316",
    color: "#ffffff",
    textDecoration: "none",
    fontWeight: 800,
  },
  downloadAppBox: {
    marginTop: 18,
  },
  downloadTitle: {
    margin: "0 0 10px",
    fontWeight: 800,
    fontSize: 14,
    color: "#475569",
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
};
