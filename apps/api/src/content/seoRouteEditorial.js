// Hand-edited content for existing routes only. Never creates a route or changes indexing.
function routeEditorial({ title, description, h1, intro, trip, price, places, useCases, faqs, links, cta }) {
  return {
    title, description, h1, intro,
    sections: [
      { heading: trip.heading, paragraphs: trip.paragraphs, items: trip.items },
      { heading: "Giá và cách xem báo giá", paragraphs: [price] },
      { heading: "Điểm đón, điểm trả và nhu cầu phù hợp", items: [...places, ...useCases] },
      { heading: "Đặt chuyến cùng GoViet247", items: ["Chọn địa chỉ cụ thể, ngày giờ, loại xe và chiều đi để xem thông tin chuyến trước khi xác nhận.", "Nhắn Zalo trên trang nếu cần trao đổi về hành lý, giờ đón hoặc một điểm dừng chưa nhập được."] },
    ], faqs, links, cta,
  };
}

const editorialByPath = {
  "sai-gon-di-dong-xoai": routeEditorial({
    "title": "Thuê xe Sài Gòn đi Đồng Xoài | Xe riêng đón tận nơi",
    "description": "Đặt xe riêng TP.HCM đi Đồng Xoài, khu vực Bình Phước cũ. Phù hợp công tác, thăm gia đình, xem giá trước khi đặt.",
    "h1": "Thuê xe riêng TP.HCM đi Đồng Xoài",
    "intro": [
      "Với lịch công tác hay về thăm gia đình tại Đồng Xoài, xe riêng giúp khách đi từ địa chỉ xuất phát đến đúng nơi cần đến mà không phải trung chuyển hành lý.",
      "Nếu đến nhà máy, công trường hoặc văn phòng, nên cung cấp tên cơ sở và ghim cổng dành cho khách thay vì chỉ nhập tên khu vực."
    ],
    "trip": {
      "heading": "Lên kế hoạch chuyến xe tới Đồng Xoài",
      "paragraphs": [
        "Lịch họp sáng hoặc hẹn giao nhận nên có khoảng dự phòng cho giao thông và thủ tục ra vào cơ sở. Nếu cần ghé thêm điểm làm việc, nhập theo thứ tự hành trình.",
        "Khi đi cùng đồng nghiệp, chọn loại xe dựa trên cả số người và số kiện hành lý, nhất là khi mang mẫu hàng hoặc thiết bị."
      ],
      "items": [
        "Xác định người liên hệ và cổng đón trả tại điểm công tác.",
        "Chọn chiều đi hoặc khứ hồi tùy thời gian hoàn thành công việc."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe 5, 7 hoặc 16 chỗ, thời gian và lộ trình thực tế. Xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Xe riêng không ghép khách, không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc văn phòng ở TP.HCM.",
      "Trả tại địa chỉ ở Đồng Xoài, kể cả khu vực sử dụng tên Bình Phước cũ."
    ],
    "useCases": [
      "Công tác, thăm gia đình, đi dự sự kiện hoặc gặp đối tác."
    ],
    "faqs": [
      {
        "question": "Có xe đưa đón nhân viên đi gặp đối tác tại Đồng Xoài không?",
        "answer": "Có thể đặt xe riêng theo địa chỉ công ty và lịch hẹn."
      },
      {
        "question": "Nếu có nhiều điểm công tác thì đặt ra sao?",
        "answer": "Nhập các điểm ghé theo thứ tự trước khi xem giá."
      },
      {
        "question": "Có cần đặt khứ hồi khi chưa biết giờ về không?",
        "answer": "Có thể đặt một chiều trước, sau đó đặt chuyến về khi đã xác định giờ."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-binh-phuoc",
        "label": "Xe đi Bình Phước"
      },
      {
        "path": "/xe-di-khu-du-lich-dai-nam",
        "label": "Xe đi Đại Nam"
      }
    ],
    "cta": "Nhập địa chỉ công tác hoặc nhà riêng tại Đồng Xoài để xem giá xe."
  }),
  "xe-di-go-cong": routeEditorial({
    "title": "Thuê xe TP.HCM đi Gò Công | Xe riêng không ghép khách",
    "description": "Xem giá xe riêng từ TP.HCM đi Gò Công, khu vực Tiền Giang cũ. Đón tận nơi, chủ động lịch thăm nhà và tham quan.",
    "h1": "Thuê xe riêng TP.HCM đi Gò Công",
    "intro": [
      "Gò Công phù hợp cho chuyến về quê, dự đám tiệc hoặc khám phá các công trình lịch sử như Dinh Đốc phủ Hải. Xe riêng thuận tiện khi cả gia đình có chung một lịch trình.",
      "Tên Gò Công có thể chỉ nhiều địa chỉ khác nhau. Chọn đúng điểm đến cụ thể thay vì chỉ ghi tên khu vực, nhất là khi khách muốn đi tiếp về phía biển."
    ],
    "trip": {
      "heading": "Đi Gò Công thăm người thân hoặc tham quan",
      "paragraphs": [
        "Nếu đi dự tiệc, chọn giờ đón có dư thời gian để đến trước buổi lễ. Với chuyến tham quan, kiểm tra điều kiện mở cửa của địa điểm và bố trí điểm dừng xe phù hợp.",
        "Khi muốn kết hợp ghé Mỹ Tho hay các điểm ven biển, bổ sung địa chỉ từng điểm vào lịch trình để hệ thống tính theo hành trình thực tế."
      ],
      "items": [
        "Chốt địa chỉ nhà, nhà hàng hoặc cổng điểm tham quan.",
        "Nếu đi về trong ngày, thống nhất giờ đón lại sau buổi tiệc hoặc tham quan."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe 5, 7 hoặc 16 chỗ, thời gian và lộ trình thực tế. Xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Xe riêng không ghép khách, không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón ở TP.HCM theo địa chỉ đã nhập.",
      "Trả tại Gò Công hoặc điểm dừng ô tô tiếp cận được theo lịch đặt."
    ],
    "useCases": [
      "Về thăm nhà, dự tiệc, đi cùng gia đình và tìm hiểu di sản địa phương."
    ],
    "faqs": [
      {
        "question": "Có thể đi Gò Công dự tiệc rồi về ngay không?",
        "answer": "Có thể chọn khứ hồi và nhập giờ đón về phù hợp."
      },
      {
        "question": "Xe có đưa tới Dinh Đốc phủ Hải không?",
        "answer": "Nhập địa chỉ cụ thể để xác định điểm dừng xe phù hợp."
      },
      {
        "question": "Nếu khách mang quà và hành lý về quê thì sao?",
        "answer": "Chọn xe có sức chứa phù hợp và thông báo trước nếu có đồ cồng kềnh."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tu-tphcm-di-my-tho-tien-giang",
        "label": "Xe đi Mỹ Tho"
      },
      {
        "path": "/thue-xe-tphcm-di-tan-an-long-an",
        "label": "Xe đi Tân An"
      }
    ],
    "cta": "Chọn địa chỉ trả tại Gò Công và xem giá trước khi đặt."
  }),
  "xe-di-hon-rom": routeEditorial({
    "title": "Thuê xe TP.HCM đi Hòn Rơm, Mũi Né | Xe riêng",
    "description": "Đặt xe riêng đi Hòn Rơm từ TP.HCM, đưa đến resort, khách sạn hoặc bãi biển. Xem giá, chọn xe 5, 7 hoặc 16 chỗ.",
    "h1": "Thuê xe riêng TP.HCM đi Hòn Rơm, Mũi Né",
    "intro": [
      "Hòn Rơm ở khu vực Mũi Né là lựa chọn nghỉ biển cho gia đình và nhóm bạn. Khi mang vali, đồ bơi hoặc đồ dùng cho trẻ nhỏ, xe riêng giúp hạn chế đổi phương tiện và thuận tiện đến đúng nơi lưu trú.",
      "Tên Hòn Rơm có thể xuất hiện trong nhiều tên resort và bãi tắm. Hãy nhập địa chỉ hoặc gửi ghim chính xác để tránh đến nhầm cơ sở."
    ],
    "trip": {
      "heading": "Chuẩn bị chuyến nghỉ biển ở Hòn Rơm",
      "paragraphs": [
        "Đặt giờ khởi hành theo giờ nhận phòng và dự phòng thời gian nghỉ ăn uống. Nếu đi trong dịp lễ, nên sắp xếp kế hoạch sớm và xem báo giá theo ngày thực tế.",
        "Nếu muốn ghé đồi cát hoặc các điểm ở Mũi Né trước khi về resort, hãy nhập các điểm dừng vào lịch trình. Xe chỉ trả khách tại vị trí phương tiện được phép tiếp cận."
      ],
      "items": [
        "Kiểm tra tên resort và địa chỉ cổng đón trả.",
        "Cân nhắc sức chứa vali, đồ biển và số người trên xe."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe 5, 7 hoặc 16 chỗ, thời gian và lộ trình thực tế. Xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Xe riêng không ghép khách, không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tận địa chỉ tại TP.HCM.",
      "Trả tại resort, khách sạn hoặc điểm hẹn gần Hòn Rơm."
    ],
    "useCases": [
      "Nghỉ dưỡng cuối tuần, đi biển cùng gia đình, nhóm bạn và đoàn nhỏ."
    ],
    "faqs": [
      {
        "question": "Có thể đặt xe đi Hòn Rơm rồi về sau vài ngày không?",
        "answer": "Có thể chọn lịch khứ hồi hoặc đặt riêng chuyến về."
      },
      {
        "question": "Có ghé thêm điểm du lịch Mũi Né được không?",
        "answer": "Có, nhập điểm ghé theo thứ tự trước khi xem giá."
      },
      {
        "question": "Giá có bao gồm tiền phòng không?",
        "answer": "Báo giá xe là chi phí chuyến xe; lưu trú và dịch vụ tham quan đặt riêng."
      }
    ],
    "links": [
      {
        "path": "/dat-xe-di-mui-ne",
        "label": "Xe đi Mũi Né"
      },
      {
        "path": "/thue-xe-tphcm-di-phan-thiet",
        "label": "Xe đi Phan Thiết"
      }
    ],
    "cta": "Nhập tên resort hoặc địa chỉ tại Hòn Rơm để xem giá xe riêng."
  }),
  "dat-xe-di-khu-du-lich-buu-long": routeEditorial({
    "title": "Thuê xe TP.HCM đi Bửu Long, Đồng Nai | Xe riêng",
    "description": "Đặt xe riêng đi Khu du lịch Bửu Long từ TP.HCM. Đón tận nơi, phù hợp đi chơi trong ngày và xem giá trước.",
    "h1": "Thuê xe riêng TP.HCM đi Khu du lịch Bửu Long",
    "intro": [
      "Khu du lịch Bửu Long tại khu vực Biên Hòa nổi bật với hồ Long Ẩn và cảnh quan núi đá. Một chuyến đi riêng phù hợp với gia đình, nhóm bạn hoặc nhóm nhỏ có nhu cầu chụp ảnh và dã ngoại.",
      "Vì đoàn có thể mất thời gian đi bộ giữa các khu tham quan, nên thống nhất trước điểm đón lại và số điện thoại liên hệ."
    ],
    "trip": {
      "heading": "Lịch tham quan Bửu Long trong ngày",
      "paragraphs": [
        "Kiểm tra lịch hoạt động và giá vé trực tiếp với khu du lịch trước ngày đi. Chọn giờ đón về có dự phòng thời gian tập trung tại cổng.",
        "Nếu muốn kết hợp một điểm ăn uống ở Biên Hòa, nhập thêm địa chỉ vào lịch trình để báo giá xe phản ánh đúng tuyến đi."
      ],
      "items": [
        "Chọn cổng khu du lịch hoặc điểm đón trả ô tô được phép dừng.",
        "Với nhóm chụp ảnh, kiểm tra chỗ để trang phục và thiết bị."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe 5, 7 hoặc 16 chỗ, thời gian và lộ trình thực tế. Xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Xe riêng không ghép khách, không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc điểm hẹn tại TP.HCM.",
      "Trả tại cổng Bửu Long hoặc điểm xe được phép tiếp cận tại Biên Hòa."
    ],
    "useCases": [
      "Dã ngoại gia đình, chụp ảnh nhóm, đi chơi cuối tuần và nghỉ ngơi trong ngày."
    ],
    "faqs": [
      {
        "question": "Đi Bửu Long trong ngày có đặt khứ hồi được không?",
        "answer": "Có, chọn giờ đi và giờ đón về phù hợp."
      },
      {
        "question": "Giá xe có bao gồm vé vào cổng không?",
        "answer": "Vé tham quan và dịch vụ tại khu du lịch được thanh toán riêng."
      },
      {
        "question": "Có thể ghé ăn tại Biên Hòa trước khi về không?",
        "answer": "Có thể thêm điểm ăn uống vào lộ trình khi đặt xe."
      }
    ],
    "links": [
      {
        "path": "/dat-xe-di-bien-hoa",
        "label": "Xe đi Biên Hòa"
      },
      {
        "path": "/thue-xe-di-thac-giang-dien",
        "label": "Xe đi Thác Giang Điền"
      }
    ],
    "cta": "Chọn cổng Bửu Long, giờ đón và số người để xem giá xe."
  }),
  "thue-xe-tphcm-di-tan-chau-an-giang": routeEditorial({
    "title": "Thuê xe TP.HCM đi Tân Châu, An Giang | Xe riêng",
    "description": "Đặt xe riêng TP.HCM đi Tân Châu, An Giang, phù hợp về quê, thăm gia đình và công tác. Xem giá trước, đón tận nơi.",
    "h1": "Thuê xe riêng TP.HCM đi Tân Châu, An Giang",
    "intro": [
      "Tân Châu, An Giang nằm ở vùng sông nước miền Tây, phù hợp cho chuyến về thăm gia đình, công tác hoặc khám phá địa phương. Với hành trình dài, xe riêng giúp cả nhóm chủ động điểm đón trả và hành lý.",
      "Không nhầm Tân Châu, An Giang với Tân Châu, Tây Ninh. Khi đặt xe, ghi rõ tỉnh và địa chỉ, nhất là với nhà ở gần bến sông."
    ],
    "trip": {
      "heading": "Lên lịch từ TP.HCM đến Tân Châu",
      "paragraphs": [
        "Chọn giờ đi có dự phòng thời gian nghỉ và điều kiện giao thông; nếu tuyến có đoạn qua phà, thống nhất điểm đón trả và lộ trình phù hợp.",
        "Có thể kết hợp chuyến thăm Long Xuyên hoặc Châu Đốc; hãy đưa từng địa chỉ vào hành trình thay vì chỉ mô tả điểm ghé sau khi đã đặt."
      ],
      "items": [
        "Gửi ghim nhà, cơ sở lưu trú hoặc điểm họp nếu đường nhỏ khó tìm.",
        "Chọn ngày đi và về phù hợp lịch gia đình hoặc công tác."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe 5, 7 hoặc 16 chỗ, thời gian và lộ trình thực tế. Xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Xe riêng không ghép khách, không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà hoặc điểm hẹn ở TP.HCM.",
      "Trả tại địa chỉ ở Tân Châu, An Giang mà ô tô tiếp cận được."
    ],
    "useCases": [
      "Thăm gia đình, về quê, công tác dài ngày và du lịch miền Tây."
    ],
    "faqs": [
      {
        "question": "Đặt xe đi Tân Châu có cần ghi rõ tỉnh không?",
        "answer": "Có, ghi rõ An Giang để tránh nhầm với địa danh trùng tên ở Tây Ninh."
      },
      {
        "question": "Xe riêng có chở cả nhóm gia đình không?",
        "answer": "Chọn xe theo số người và hành lý, có các lựa chọn 5, 7 và 16 chỗ."
      },
      {
        "question": "Nếu muốn ghé Châu Đốc thì sao?",
        "answer": "Thêm điểm ghé vào lịch trình trước khi xem giá."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-chau-doc-an-giang",
        "label": "Xe đi Châu Đốc"
      },
      {
        "path": "/thue-xe-tphcm-di-long-xuyen-an-giang",
        "label": "Xe đi Long Xuyên"
      }
    ],
    "cta": "Chọn đúng Tân Châu, An Giang và địa chỉ trả để xem giá xe."
  }),
  "xe-di-khu-du-lich-dai-nam": routeEditorial({
    "title": "Thuê xe TP.HCM đi Đại Nam | Xe riêng đi chơi trong ngày",
    "description": "Đặt xe riêng từ TP.HCM đi Khu du lịch Đại Nam, đón tận nơi, chủ động giờ về và xem giá trước khi đặt.",
    "h1": "Thuê xe riêng TP.HCM đi Khu du lịch Đại Nam",
    "intro": [
      "Đại Nam là lựa chọn cho chuyến vui chơi gia đình, nhóm bạn hoặc đoàn nhỏ. Đặt xe riêng giúp cả nhóm đi cùng nhau, không phải chuyển xe giữa các điểm hẹn.",
      "Khi đặt chuyến, chọn đúng cổng khu du lịch và thống nhất nơi tài xế đón lại; các khu tham quan nằm trong một không gian rộng."
    ],
    "trip": {
      "heading": "Lên lịch tham quan Đại Nam trong ngày",
      "paragraphs": [
        "Trước ngày đi, kiểm tra lịch mở cửa và các khu dịch vụ hoạt động trực tiếp với khu du lịch. Chọn giờ về có dự phòng thời gian đi bộ ra cổng và tập trung cả đoàn.",
        "Nếu có trẻ nhỏ hoặc người lớn tuổi, ưu tiên khung giờ phù hợp và dành chỗ cho hành lý, xe đẩy."
      ],
      "items": [
        "Gửi ghim cổng đón trả thay vì chọn một điểm tham quan bên trong.",
        "Chốt lịch đi và về, số khách cùng hành lý."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe 5, 7 hoặc 16 chỗ, thời gian và lộ trình thực tế. Xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Xe riêng không ghép khách, không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc điểm hẹn ở TP.HCM.",
      "Trả ở cổng Đại Nam hoặc điểm xe được phép tiếp cận."
    ],
    "useCases": [
      "Du lịch gia đình, chuyến đi trong ngày, nhóm bạn hoặc đoàn nhỏ."
    ],
    "faqs": [
      {
        "question": "Có thể đi Đại Nam và về cùng ngày không?",
        "answer": "Có thể chọn khứ hồi với giờ đón về theo lịch tham quan."
      },
      {
        "question": "Giá xe bao gồm vé tham quan không?",
        "answer": "Báo giá xe là chi phí vận chuyển; vé khu du lịch và dịch vụ tham quan xác nhận riêng."
      },
      {
        "question": "Đoàn có trẻ em cần lưu ý gì?",
        "answer": "Chọn xe theo số người và đồ mang theo, thông báo trước nhu cầu đặc biệt."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-di-ho-dau-tieng",
        "label": "Xe đi Hồ Dầu Tiếng"
      },
      {
        "path": "/thue-xe-di-thac-giang-dien",
        "label": "Xe đi Thác Giang Điền"
      }
    ],
    "cta": "Chọn cổng Đại Nam, giờ đón và loại xe để xem giá."
  }),
  "thue-xe-tphcm-di-tan-an-long-an": routeEditorial({
    "title": "Thuê xe TP.HCM đi Tân An (Long An cũ) | Xe riêng",
    "description": "Xem giá xe riêng TP.HCM đi Tân An, khu vực Long An cũ. Đón tận địa chỉ, phù hợp công tác, thăm người thân và đi về trong ngày.",
    "h1": "Thuê xe riêng TP.HCM đi Tân An",
    "intro": [
      "Tân An là điểm đến phù hợp cho lịch gặp đối tác, về thăm nhà hoặc giải quyết công việc trong khu vực Long An cũ. Xe riêng giúp chủ động giờ xuất phát và điểm đến thay vì phụ thuộc điểm trả cố định.",
      "Nếu địa chỉ còn dùng tên thành phố hoặc phường cũ, hãy nhập địa chỉ hiện hành và gửi vị trí cụ thể để tài xế dễ tìm."
    ],
    "trip": {
      "heading": "Sắp xếp chuyến công tác hoặc thăm người thân tại Tân An",
      "paragraphs": [
        "Nếu đi họp hoặc làm hồ sơ, chọn thời điểm khởi hành có dư thời gian để đến trước cuộc hẹn. Với nhiều địa chỉ cần đến, nhập các điểm dừng theo đúng thứ tự.",
        "Nếu chưa chốt giờ về, cân nhắc đặt chiều đi trước rồi đặt chiều về khi có lịch; nếu đã biết giờ thì xem phương án khứ hồi."
      ],
      "items": [
        "Chọn đúng địa chỉ cơ quan, nhà riêng hoặc khách sạn.",
        "Xác nhận thời gian chờ và điểm ghé trước khi đặt."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe 5, 7 hoặc 16 chỗ, thời gian và lộ trình thực tế. Xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Xe riêng không ghép khách, không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại địa chỉ ở TP.HCM.",
      "Trả tại Tân An hoặc địa chỉ làm việc quanh khu vực, theo điểm đã đặt."
    ],
    "useCases": [
      "Công tác, thăm gia đình, đi khám hoặc giải quyết công việc cá nhân."
    ],
    "faqs": [
      {
        "question": "Có đón tại nhà rồi trả thẳng tới cơ quan ở Tân An không?",
        "answer": "Có, nhập đầy đủ địa chỉ đón và trả để xem báo giá theo lộ trình."
      },
      {
        "question": "Có thể ghé nhiều địa chỉ trong ngày không?",
        "answer": "Thêm các điểm ghé vào lịch trình để dự tính giá và thời gian phù hợp."
      },
      {
        "question": "Tôi dùng địa chỉ hành chính cũ được không?",
        "answer": "Nên đối chiếu với tên hiện hành và gửi ghim bản đồ nếu địa chỉ chưa được cập nhật đồng nhất."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tu-tphcm-di-my-tho-tien-giang",
        "label": "Xe đi Mỹ Tho"
      },
      {
        "path": "/thue-xe-tphcm-di-tay-ninh",
        "label": "Xe đi Tây Ninh"
      }
    ],
    "cta": "Nhập địa chỉ cần đến tại Tân An để xem giá xe riêng."
  }),
  "thue-xe-tphcm-di-tri-ton-an-giang": routeEditorial({
    "title": "Thuê xe TP.HCM đi Trị Tôn, An Giang | Xe riêng",
    "description": "Thuê xe riêng đi Trị Tôn từ TP.HCM, đến khu vực Tà Pạ, điểm lưu trú hoặc nhà người thân. Xem giá trước, đón tận nơi.",
    "h1": "Thuê xe riêng TP.HCM đi Trị Tôn, An Giang",
    "intro": [
      "Trị Tôn thuộc vùng Bảy Núi, nổi bật với cảnh đồng ruộng và núi Tà Pạ. Chuyến đi có thể kết hợp nghỉ ngơi, thăm người thân hoặc tham quan cảnh quan địa phương.",
      "Với những điểm nằm trên đường nhỏ, hãy gửi ghim nơi ô tô có thể dừng; xe không mặc định vào đường mòn hoặc khu vực hạn chế phương tiện."
    ],
    "trip": {
      "heading": "Lên lịch khám phá Trị Tôn và vùng Bảy Núi",
      "paragraphs": [
        "Nếu dự định ghé Tà Pạ, hãy xác nhận điểm dừng phù hợp và thời gian đi bộ. Có thể chọn nghỉ một đêm để tránh dồn quá nhiều điểm vào cùng một ngày.",
        "Nếu kết hợp Châu Đốc hoặc Long Xuyên, nhập các điểm ghé theo thứ tự thực tế để tránh báo giá thiếu chặng."
      ],
      "items": [
        "Mang hành lý phù hợp sức chứa xe và số người.",
        "Thống nhất giờ đón về và vị trí tập trung nếu cả nhóm đi bộ tham quan."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe 5, 7 hoặc 16 chỗ, thời gian và lộ trình thực tế. Xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Xe riêng không ghép khách, không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà hoặc khách sạn ở TP.HCM.",
      "Trả tại nhà người thân, nơi lưu trú hoặc điểm xe tiếp cận được ở Trị Tôn."
    ],
    "useCases": [
      "Du lịch vùng Bảy Núi, thăm gia đình, nhiếp ảnh cảnh quan và nghỉ cuối tuần."
    ],
    "faqs": [
      {
        "question": "Xe có đưa đến Tà Pạ không?",
        "answer": "Xe đưa đến vị trí ô tô đi được theo địa chỉ đặt; phần đường đi bộ tự sắp xếp."
      },
      {
        "question": "Đi Trị Tôn kết hợp Châu Đốc được không?",
        "answer": "Có thể thêm Châu Đốc vào hành trình trước khi xem giá."
      },
      {
        "question": "Đi hai ngày đặt như thế nào?",
        "answer": "Chọn ngày giờ chiều đi và chiều về hoặc đặt hai chuyến một chiều riêng."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-chau-doc-an-giang",
        "label": "Xe đi Châu Đốc"
      },
      {
        "path": "/thue-xe-tphcm-di-long-xuyen-an-giang",
        "label": "Xe đi Long Xuyên"
      }
    ],
    "cta": "Chọn nơi đón ở TP.HCM và điểm trả ở Trị Tôn để xem giá."
  }),
  "thue-xe-tphcm-di-bien-ninh-chu": routeEditorial({
    "title": "Thuê xe TP.HCM đi biển Ninh Chữ | Xe riêng",
    "description": "Đặt xe riêng TP.HCM đi biển Ninh Chữ, đón tận nhà và trả tại resort hoặc khách sạn. Xem giá một chiều, khứ hồi trước khi đặt.",
    "h1": "Thuê xe riêng TP.HCM đi biển Ninh Chữ",
    "intro": [
      "Biển Ninh Chữ phù hợp kỳ nghỉ với gia đình, nhóm bạn hoặc chuyến nghỉ dưỡng bên biển. Xe riêng đưa khách tới đúng nơi lưu trú, không phải đổi phương tiện khi mang nhiều hành lý.",
      "Khu vực bờ biển có nhiều khách sạn và lối vào khác nhau. Dùng tên cơ sở lưu trú kèm địa chỉ cụ thể để tránh nhầm điểm trả."
    ],
    "trip": {
      "heading": "Chuẩn bị lịch nghỉ biển Ninh Chữ",
      "paragraphs": [
        "Chọn giờ khởi hành phù hợp giờ nhận phòng và dự trù các điểm nghỉ trên đường. Nếu có lịch nhận phòng muộn, hãy thống nhất với khách sạn trước khi đi.",
        "Có thể kết hợp Vĩnh Hy hoặc Phan Rang nếu lịch trình còn thời gian; nhập thêm điểm ghé để chuyến xe phản ánh đúng nhu cầu."
      ],
      "items": [
        "Chọn xe đủ chỗ cho hành lý nghỉ biển.",
        "Ghi giờ đón trả theo lịch nhận và trả phòng."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe 5, 7 hoặc 16 chỗ, thời gian và lộ trình thực tế. Xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Xe riêng không ghép khách, không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc nơi hẹn ở TP.HCM.",
      "Trả tại khu nghỉ dưỡng, khách sạn hoặc điểm dừng hợp lệ ở Ninh Chữ."
    ],
    "useCases": [
      "Nghỉ dưỡng biển, du lịch gia đình, đưa đón khách lưu trú và chuyến đi nhiều ngày."
    ],
    "faqs": [
      {
        "question": "Có trả tận resort Ninh Chữ không?",
        "answer": "Có thể chọn địa chỉ resort làm điểm trả nếu ô tô tiếp cận được."
      },
      {
        "question": "Có thể đi Vĩnh Hy cùng chuyến không?",
        "answer": "Có thể thêm điểm ghé Vĩnh Hy theo lịch thực tế để xem giá."
      },
      {
        "question": "Đặt xe về sau vài ngày thế nào?",
        "answer": "Nhập ngày và giờ đón về, hoặc đặt một chuyến về riêng khi đã chốt lịch."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tp-hcm-di-phan-rang-thap-cham",
        "label": "Xe đi Phan Rang"
      },
      {
        "path": "/thue-xe-tphcm-di-vinh-vinh-hy",
        "label": "Xe đi Vĩnh Hy"
      }
    ],
    "cta": "Nhập tên resort hoặc khách sạn ở Ninh Chữ và chọn giờ đón."
  }),
  "xe-di-pleiku": routeEditorial({
    "title": "Thuê xe TP.HCM đi Pleiku, Gia Lai | Xe riêng đường dài",
    "description": "Thuê xe riêng từ TP.HCM đi Pleiku, Gia Lai cho công tác, thăm nhà hoặc du lịch Biển Hồ. Đón tận nơi, xem giá trước khi đặt.",
    "h1": "Thuê xe riêng TP.HCM đi Pleiku",
    "intro": [
      "Pleiku là điểm đến cao nguyên cho người đi công tác, thăm gia đình và du lịch. Đây là hành trình dài; xe riêng giúp chủ động điểm nghỉ, hành lý và nơi trả tại địa chỉ cần đến.",
      "Nên xác định trước giờ cần có mặt và dành khoảng dự phòng cho thời gian di chuyển, nghỉ ăn uống và điều kiện giao thông."
    ],
    "trip": {
      "heading": "Chuẩn bị hành trình đường dài đến Pleiku",
      "paragraphs": [
        "Nếu đi để gặp đối tác hoặc dự sự kiện, tránh đặt lịch hẹn quá sát giờ đến dự kiến. Thống nhất điểm nghỉ với tài xế và ưu tiên lịch trình phù hợp cho việc lái xe an toàn.",
        "Nếu tham quan Biển Hồ, có thể thêm điểm ghé sau khi đến Pleiku hoặc lên lịch chuyến riêng. Nhập đúng địa chỉ nơi lưu trú để tính quãng đường thực tế."
      ],
      "items": [
        "Chọn xe phù hợp cả số người lẫn vali.",
        "Chốt ngày về và các điểm dừng nếu đi khứ hồi."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe 5, 7 hoặc 16 chỗ, thời gian và lộ trình thực tế. Xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Xe riêng không ghép khách, không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà hoặc khách sạn ở TP.HCM.",
      "Trả tại địa chỉ làm việc, nơi lưu trú hoặc nhà người thân ở Pleiku."
    ],
    "useCases": [
      "Công tác dài ngày, du lịch cao nguyên, thăm người thân và đưa đón nhóm khách."
    ],
    "faqs": [
      {
        "question": "Có thể nghỉ ăn uống giữa đường không?",
        "answer": "Có thể trao đổi điểm nghỉ phù hợp với lịch trình; các điểm ghé phát sinh cần được thống nhất."
      },
      {
        "question": "Có thể đặt chiều về sau vài ngày không?",
        "answer": "Có thể xem lịch khứ hồi hoặc đặt riêng chuyến chiều về khi biết giờ."
      },
      {
        "question": "Có đưa đến Biển Hồ không?",
        "answer": "Nhập địa chỉ điểm đón trả mà ô tô có thể tiếp cận; nếu ghé thêm, đưa vào lộ trình đặt xe."
      }
    ],
    "links": [
      {
        "path": "/xe-di-buon-ma-thuot",
        "label": "Xe đi Buôn Ma Thuột"
      },
      {
        "path": "/xe-di-gia-nghia",
        "label": "Xe đi Gia Nghĩa"
      }
    ],
    "cta": "Chọn địa chỉ trả tại Pleiku, số khách và giờ đón để xem giá xe."
  }),
  "thue-xe-di-ho-tri-an": routeEditorial({
    "title": "Thuê xe TP.HCM đi Hồ Trị An | Xe riêng cắm trại",
    "description": "Thuê xe riêng TP.HCM đi Hồ Trị An, Đồng Nai, đến bãi cắm trại, homestay hoặc bến thuyền. Đón tận nơi, xem giá trước khi đặt.",
    "h1": "Thuê xe riêng TP.HCM đi Hồ Trị An",
    "intro": [
      "Hồ Trị An là điểm hẹn cho chuyến picnic, cắm trại hoặc nghỉ bên mặt hồ cùng gia đình và bạn bè. Hồ rộng, nhiều bãi nằm ở các đường vào khác nhau, vì vậy nên gửi ghim chính xác của bãi đã đặt.",
      "Nếu mang theo lều, thùng đồ ăn hay nhiều hành lý, hãy chọn xe phù hợp cả số khách và sức chứa hành lý."
    ],
    "trip": {
      "heading": "Lên lịch đi Hồ Trị An trong ngày hoặc nghỉ qua đêm",
      "paragraphs": [
        "Chuyến trong ngày nên chốt thời gian thu dọn đồ trước giờ xe đón về. Nếu cắm trại qua đêm, nhập ngày giờ chiều về riêng và thống nhất điểm hẹn với tài xế.",
        "Hỏi nơi lưu trú về đường ô tô vào bãi, chỗ đỗ và điều kiện thời tiết. Nếu tham quan đảo bằng thuyền, xe chỉ đưa đến vị trí đón khách trên bờ."
      ],
      "items": [
        "Dùng vị trí cổng bãi, không chọn điểm giữa hồ.",
        "Xác nhận quy định bãi cắm trại và dịch vụ thuyền trước chuyến đi."
      ]
    },
    "price": "Giá xe tính theo điểm đón trả, loại xe, chiều đi và các điểm ghé thực tế. Xe riêng không ghép khách; xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc điểm hẹn ở TP.HCM.",
      "Trả tại bãi cắm trại, homestay hoặc bến thuyền mà ô tô tiếp cận được."
    ],
    "useCases": [
      "Picnic cuối tuần, chuyến đi nhóm bạn, nghỉ bên hồ và cắm trại gia đình."
    ],
    "faqs": [
      {
        "question": "Xe vào tận bãi cắm trại được không?",
        "answer": "Tùy đường vào và loại xe. Hãy hỏi chủ bãi rồi gửi ghim điểm dừng phù hợp."
      },
      {
        "question": "Đi cắm trại hai ngày đặt xe thế nào?",
        "answer": "Chọn ngày giờ chiều đi và chiều về theo lịch nhận và trả bãi. Có thể xem giá một chiều hoặc khứ hồi."
      },
      {
        "question": "Mang nhiều đồ cắm trại nên chọn xe mấy chỗ?",
        "answer": "Hãy tính cả số khách và kích thước hành lý để chọn xe 5, 7 hoặc 16 chỗ phù hợp."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-di-thac-giang-dien",
        "label": "Thuê xe đi Thác Giang Điền"
      },
      {
        "path": "/thue-xe-di-vuon-quoc-gia-cat-tien",
        "label": "Thuê xe đi Vườn quốc gia Cát Tiên"
      }
    ],
    "cta": "Nhập địa chỉ bãi cắm trại ở Hồ Trị An và giờ đón để xem giá xe."
  }),
  "thue-xe-di-thac-giang-dien": routeEditorial({
    "title": "Thuê xe TP.HCM đi Thác Giang Điền | Xe riêng",
    "description": "Đặt xe riêng TP.HCM đi Thác Giang Điền, Đồng Nai. Đón tận nơi, xem giá trước, chọn lịch đi về trong ngày cho gia đình và nhóm bạn.",
    "h1": "Thuê xe riêng TP.HCM đi Thác Giang Điền",
    "intro": [
      "Thác Giang Điền có cảnh thác nước và không gian xanh, phù hợp chuyến đổi gió trong ngày. Với nhóm gia đình, chọn một điểm đón chung hoặc nhập các địa chỉ đón bổ sung để lên lịch thuận tiện.",
      "Hãy dùng đúng cổng khu du lịch, tránh nhầm địa chỉ trên bản đồ với điểm nhìn thác ở bên trong."
    ],
    "trip": {
      "heading": "Lên kế hoạch vui chơi tại Thác Giang Điền",
      "paragraphs": [
        "Kiểm tra giờ mở cửa, dịch vụ và quy định tham quan trực tiếp với khu du lịch trước ngày đi, đặc biệt nếu muốn tham gia hoạt động gần thác.",
        "Nếu đi về trong ngày, chọn giờ đón về có dự phòng thời gian ăn uống, thay đồ và tập trung cả nhóm. Thêm các điểm ghé nếu muốn kết hợp một địa chỉ khác ở Đồng Nai."
      ],
      "items": [
        "Chốt số khách, hành lý và chỗ đón tại cổng khu du lịch.",
        "Vé vào cửa và dịch vụ tại khu du lịch không mặc định nằm trong giá xe."
      ]
    },
    "price": "Báo giá phụ thuộc địa chỉ, giờ đi về, loại xe và lộ trình đã chọn. Xe riêng không ghép khách; xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón ở TP.HCM tại nhà hoặc địa chỉ đã hẹn.",
      "Trả tại cổng khu du lịch Thác Giang Điền hoặc địa chỉ liên hệ mà ô tô tới được."
    ],
    "useCases": [
      "Du lịch gia đình, dã ngoại nhóm nhỏ, chuyến đi trong ngày."
    ],
    "faqs": [
      {
        "question": "Có thể đặt xe đi và về trong ngày không?",
        "answer": "Có thể nhập cả hai chiều, giờ đón về dự kiến và loại xe để xem giá."
      },
      {
        "question": "Giá có bao gồm vé vào khu du lịch không?",
        "answer": "Báo giá xe là chi phí vận chuyển; vé tham quan và dịch vụ tại khu du lịch xác nhận riêng."
      },
      {
        "question": "Nhóm đông người có xe 16 chỗ không?",
        "answer": "Có thể chọn xe 16 chỗ khi xem giá và đặt chuyến, tùy khả năng phục vụ tại thời điểm đặt."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-di-ho-tri-an",
        "label": "Thuê xe đi Hồ Trị An"
      },
      {
        "path": "/dat-xe-di-bien-hoa",
        "label": "Đặt xe đi Biên Hòa"
      }
    ],
    "cta": "Chọn ngày đi, địa chỉ đón và cổng khu du lịch Giang Điền để xem giá."
  }),
  "thue-xe-di-ho-dau-tieng": routeEditorial({
    "title": "Thuê xe TP.HCM đi Hồ Dầu Tiếng | Xe riêng",
    "description": "Đặt xe TP.HCM đi Hồ Dầu Tiếng, đón tận nơi đến điểm cắm trại ven hồ. Chọn giờ đi về và xem giá xe trước khi đặt.",
    "h1": "Thuê xe riêng TP.HCM đi Hồ Dầu Tiếng",
    "intro": [
      "Hồ Dầu Tiếng trải dài qua nhiều khu vực, với khung cảnh mặt nước và những bãi ven hồ thích hợp cho chuyến ngắm cảnh. Vị trí cắm trại cụ thể quan trọng hơn tên hồ khi đặt xe.",
      "Với nhóm bạn đi dã ngoại, hãy thống nhất trước bãi được phép sử dụng, nơi ô tô có thể dừng và hành lý cần mang."
    ],
    "trip": {
      "heading": "Chọn điểm hẹn ven Hồ Dầu Tiếng",
      "paragraphs": [
        "Có thể đi trong ngày hoặc ở qua đêm nếu bãi cắm trại cho phép. Hỏi nơi tổ chức về điều kiện đường vào, mực nước, thời tiết và giờ nhận khách.",
        "Nếu kết hợp khu Núi Bà Đen hoặc một điểm tại Tây Ninh, hãy nhập thứ tự điểm ghé và giờ về mong muốn. Không mặc định chuyến đi thẳng đã bao gồm các điểm bổ sung."
      ],
      "items": [
        "Không dùng ghim giữa mặt hồ hoặc bãi không tiếp cận bằng ô tô.",
        "Xác nhận giờ đón trở lại trước khi kết thúc lịch tham quan."
      ]
    },
    "price": "Giá thay đổi theo điểm đón, điểm trả, thời gian, loại xe và các điểm ghé đã khai báo. Xe riêng không ghép khách; xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà hoặc khách sạn ở TP.HCM.",
      "Trả tại cổng bãi cắm trại, homestay hoặc điểm hẹn ven Hồ Dầu Tiếng."
    ],
    "useCases": [
      "Dã ngoại cuối tuần, chụp ảnh phong cảnh, nghỉ ngơi cùng gia đình."
    ],
    "faqs": [
      {
        "question": "Có đón ở bãi cắm trại chiều về không?",
        "answer": "Chọn đúng điểm đón có đường ô tô, hỏi chủ bãi về lối vào và nhập ngày giờ về."
      },
      {
        "question": "Có thể đi Hồ Dầu Tiếng rồi ghé Núi Bà Đen không?",
        "answer": "Nhập cả hai điểm trong hành trình trước khi xem giá; thời gian tham quan và điểm trả cần thống nhất."
      },
      {
        "question": "Chi phí bãi cắm trại có nằm trong giá xe không?",
        "answer": "Không mặc định; phí sử dụng bãi, đồ ăn và dịch vụ tại nơi đến nên xác nhận riêng."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-tay-ninh",
        "label": "Thuê xe TP.HCM đi Tây Ninh"
      },
      {
        "path": "/thue-xe-di-nui-ba-den-tay-ninh",
        "label": "Thuê xe đi Núi Bà Đen"
      }
    ],
    "cta": "Chọn vị trí bãi ven Hồ Dầu Tiếng và lịch đi về để xem giá."
  }),
  "xe-di-gia-nghia": routeEditorial({
    "title": "Xe đi Gia Nghĩa | Thuê xe riêng tận nơi",
    "description": "Đặt xe riêng đi Gia Nghĩa, khu vực Tây Nguyên, phù hợp về quê, công tác hoặc du lịch. Xem giá trước khi đặt, chọn xe 5, 7, 16 chỗ.",
    "h1": "Thuê xe riêng đi Gia Nghĩa",
    "intro": [
      "Gia Nghĩa là điểm đến của khách về thăm gia đình, công tác hoặc khám phá khu vực cao nguyên. Nếu xuất phát từ TP.HCM, hãy nhập địa chỉ ở nhà, khách sạn hay điểm hẹn cụ thể để xem giá chuyến.",
      "Các điểm lưu trú, nhà riêng ở vùng ven và trung tâm Gia Nghĩa có thể nằm cách nhau. Nếu muốn kết hợp cảnh quan Tà Đùng, hãy nhập điểm ghé riêng thay vì chỉ chọn Gia Nghĩa làm địa chỉ đến."
    ],
    "trip": {
      "heading": "Lên lịch về quê hoặc nghỉ dưỡng tại Gia Nghĩa",
      "paragraphs": [
        "Khi đi đường dài, chọn loại xe theo số khách và vali, dự phòng thời gian nghỉ giữa đường. Khách về quê dịp lễ Tết nên chủ động chọn giờ đi và ngày về.",
        "Nếu chuyến có ghé nhiều địa chỉ hoặc điểm du lịch quanh khu vực, thống nhất thứ tự ghé trước khi xem giá, đồng thời xác nhận thời gian hoạt động của điểm tham quan."
      ],
      "items": [
        "Gửi ghim nhà riêng hoặc sảnh nơi lưu trú mà ô tô tới được.",
        "Tính thời gian nghỉ dọc đường, đặc biệt khi có trẻ nhỏ hoặc người lớn tuổi."
      ]
    },
    "price": "Báo giá phụ thuộc lộ trình, chiều đi, loại xe và ngày giờ đã chọn. Xe riêng không ghép khách; xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại địa chỉ khởi hành thực tế, bao gồm TP.HCM nếu phù hợp.",
      "Trả tại Gia Nghĩa, địa chỉ nhà riêng, khách sạn hoặc điểm hẹn đã xác nhận."
    ],
    "useCases": [
      "Về quê, thăm thân, công tác và hành trình khám phá Tây Nguyên."
    ],
    "faqs": [
      {
        "question": "Đi Gia Nghĩa rồi quay lại sau vài ngày đặt sao?",
        "answer": "Chọn ngày giờ chiều về khi đặt khứ hồi, hoặc xem giá từng chiều nếu lịch chưa chắc chắn."
      },
      {
        "question": "Có thể ghé Tà Đùng trên hành trình không?",
        "answer": "Có thể khai báo địa chỉ ghé khi xem giá; thời gian và lộ trình phụ thuộc điểm thực tế."
      },
      {
        "question": "Giá có thay đổi trong dịp Tết không?",
        "answer": "Xem báo giá theo ngày giờ đã nhập trên app hoặc website trước khi đặt."
      }
    ],
    "links": [
      {
        "path": "/xe-di-buon-ma-thuot",
        "label": "Xe đi Buôn Ma Thuột"
      },
      {
        "path": "/sai-gon-di-bao-loc",
        "label": "Xe Sài Gòn đi Bảo Lộc"
      }
    ],
    "cta": "Nhập nơi xuất phát, địa chỉ Gia Nghĩa và lịch đi để xem giá xe riêng."
  }),
  "xe-di-tuy-hoa": routeEditorial({
    "title": "Xe đi Tuy Hòa | Thuê xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng đi Tuy Hòa, khu vực Phú Yên, đón tận nơi đến khách sạn, nhà riêng hoặc sân bay. Xem giá trước khi đặt.",
    "h1": "Thuê xe riêng đi Tuy Hòa",
    "intro": [
      "Tuy Hòa là điểm đến cho khách về quê, thăm người thân hoặc nghỉ biển. Nếu khởi hành từ Sài Gòn, hãy chọn địa chỉ đón cụ thể và địa chỉ trả ở Tuy Hòa để hệ thống tính báo giá theo hành trình.",
      "Gia đình đi nhiều ngày nên chọn xe theo số người, vali và thời gian nghỉ dọc đường. Nếu có lịch đến sân bay hoặc nhận phòng, hãy dành thời gian dự phòng."
    ],
    "trip": {
      "heading": "Đi Tuy Hòa nghỉ biển hoặc về quê dịp lễ",
      "paragraphs": [
        "Khách nghỉ biển có thể chọn khách sạn, nhà nghỉ hoặc điểm hẹn dọc biển làm nơi trả. Nếu muốn ghé Tháp Nghinh Phong, núi Nhạn hoặc một điểm tham quan khác, nhập thêm địa chỉ ghé trước khi xem giá.",
        "Chuyến đi nối với máy bay cần chọn đúng sân bay Tuy Hòa và tính thời gian theo lịch bay. Chuyến về quê nhiều ngày có thể chọn chiều về riêng hoặc khứ hồi nếu đã chốt lịch."
      ],
      "items": [
        "Phân biệt địa chỉ nhà ở, khách sạn và sân bay.",
        "Chuẩn bị thời gian nghỉ trên đường và xác nhận các điểm ghé."
      ]
    },
    "price": "Giá xe phụ thuộc điểm đón trả, loại xe, thời điểm, chiều đi và các điểm ghé. Xe riêng không ghép khách; xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc địa chỉ xuất phát thực tế.",
      "Trả tại Tuy Hòa, sân bay, nơi lưu trú hoặc điểm hẹn ô tô tiếp cận được."
    ],
    "useCases": [
      "Du lịch biển, về quê, thăm thân và công tác."
    ],
    "faqs": [
      {
        "question": "Đặt xe Sài Gòn đi Tuy Hòa một chiều được không?",
        "answer": "Chọn một chiều, nhập địa chỉ đón trả cụ thể và xem giá trước khi xác nhận chuyến."
      },
      {
        "question": "Muốn đi Tuy Hòa rồi ghé Gành Đá Đĩa có được không?",
        "answer": "Nhập điểm ghé theo lộ trình mong muốn; xem lại báo giá và thời gian phù hợp."
      },
      {
        "question": "Có thể chọn xe riêng đón về sau kỳ nghỉ không?",
        "answer": "Có thể đặt lịch chiều về theo ngày giờ và địa chỉ đón lại, tùy khả năng phục vụ."
      }
    ],
    "links": [
      {
        "path": "/xe-di-quy-nhon",
        "label": "Xe đi Quy Nhơn"
      },
      {
        "path": "/thue-xe-tphcm-di-nha-trang",
        "label": "Thuê xe TP.HCM đi Nha Trang"
      }
    ],
    "cta": "Chọn nơi xuất phát, địa chỉ tại Tuy Hòa và lịch đi để xem giá."
  }),
  "thue-xe-di-phuoc-hai": routeEditorial({
    "title": "Thuê xe TP.HCM đi Phước Hải | Xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng TP.HCM đi biển Phước Hải, đón tận nơi đến bờ kè, làng chài hoặc resort. Xem giá trước, chọn một chiều hay khứ hồi.",
    "h1": "Thuê xe riêng TP.HCM đi Phước Hải",
    "intro": [
      "Phước Hải phù hợp với một kỳ nghỉ biển ngắn, thưởng thức hải sản và dạo quanh làng chài. Hãy chọn đúng vị trí bờ kè, nhà hàng hoặc resort vì các điểm đón trả dọc bờ biển có thể cách nhau.",
      "Gia đình có trẻ nhỏ, người lớn tuổi hoặc nhóm mang hành lý đi biển có thể chọn xe riêng 5, 7 hoặc 16 chỗ tùy số người và đồ mang theo."
    ],
    "trip": {
      "heading": "Chọn lịch đi biển Phước Hải phù hợp với nhóm của bạn",
      "paragraphs": [
        "Nếu đi trong ngày, nên thống nhất giờ đón về sau khi tắm biển, ăn hải sản và thay đồ. Nếu nghỉ qua đêm, nhập ngày về và vị trí sảnh nơi lưu trú.",
        "Muốn ghé Long Hải hoặc Hồ Tràm trên cùng hành trình, hãy nhập các điểm dừng theo thứ tự. Báo giá đi thẳng không tự bao gồm các điểm ghé phát sinh."
      ],
      "items": [
        "Chọn vị trí ô tô có thể đón gần bờ kè hoặc nhà hàng.",
        "Dành thêm thời gian nếu đi cuối tuần, ngày lễ hoặc mang nhiều hành lý."
      ]
    },
    "price": "Giá phụ thuộc điểm đón trả thực tế, loại xe, thời gian và các điểm ghé. Xe riêng không ghép khách; xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc địa chỉ hẹn ở TP.HCM.",
      "Trả tại bờ kè Phước Hải, khu vực làng chài, nhà hàng hải sản hoặc sảnh resort."
    ],
    "useCases": [
      "Du lịch biển cuối tuần, nghỉ dưỡng gia đình, nhóm bạn đi ăn hải sản."
    ],
    "faqs": [
      {
        "question": "Có thể đặt xe đi Phước Hải rồi ghé Long Hải không?",
        "answer": "Có thể thêm điểm ghé vào hành trình trước khi xem giá để thống nhất lộ trình."
      },
      {
        "question": "Đi Phước Hải trong ngày nên đặt một chiều hay khứ hồi?",
        "answer": "Nếu đã biết giờ quay lại, chọn khứ hồi. Nếu chưa chốt lịch, có thể xem giá từng chiều riêng."
      },
      {
        "question": "Xe có đón ở resort khi về không?",
        "answer": "Chọn đúng sảnh hoặc cổng resort mà ô tô có thể vào, kèm giờ đón."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-long-hai",
        "label": "Xe TP.HCM đi Long Hải"
      },
      {
        "path": "/thue-xe-tphcm-di-ho-tram",
        "label": "Xe TP.HCM đi Hồ Tràm"
      }
    ],
    "cta": "Chọn điểm đón, địa chỉ tại Phước Hải và lịch đi để xem giá xe riêng."
  }),
  "thue-xe-di-hai-dang-ke-ga": routeEditorial({
    "title": "Thuê xe TP.HCM đi Hải đăng Kê Gà | Xe riêng",
    "description": "Xe riêng TP.HCM đi Kê Gà, đưa đón tại resort hoặc điểm tập trung ven biển. Xem giá xe trước khi đặt, phù hợp nghỉ dưỡng và tham quan.",
    "h1": "Thuê xe riêng TP.HCM đi Hải đăng Kê Gà",
    "intro": [
      "Hải đăng Kê Gà nằm trên đảo nhỏ ngoài bờ, nổi bật giữa cảnh biển và các bãi đá. Chuyến ô tô chỉ đưa khách tới điểm tiếp cận trên đất liền; việc ra đảo cần phương tiện đường thủy và phụ thuộc điều kiện thực tế.",
      "Nếu đi nghỉ dưỡng ở khu Kê Gà, hãy chọn đúng tên resort trên xác nhận đặt phòng để tài xế đưa tới sảnh thay vì chỉ ghim vị trí ngọn hải đăng."
    ],
    "trip": {
      "heading": "Lên lịch tham quan Kê Gà và nghỉ dưỡng ven biển",
      "paragraphs": [
        "Trước ngày đi, hỏi đơn vị tham quan về khả năng ra đảo, thời tiết, giờ hoạt động và nơi tập trung. Khi không thể ra đảo, bạn vẫn có thể sắp xếp thời gian ngắm cảnh ven bờ.",
        "Nếu ở resort hoặc muốn kết hợp Phan Thiết, La Gi, hãy xác định các điểm ghé và giờ nhận phòng trước khi xem giá."
      ],
      "items": [
        "Không chọn ghim trên đảo làm điểm trả của ô tô.",
        "Vé, xuồng và dịch vụ tham quan được xác nhận riêng với bên cung cấp."
      ]
    },
    "price": "Giá xe tùy địa chỉ resort hoặc điểm hẹn, loại xe, lịch đi và lộ trình đã chọn. Xe riêng không ghép khách; xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tận nơi ở TP.HCM.",
      "Trả tại địa chỉ resort, điểm hẹn ven biển hoặc vị trí tập trung trên đất liền gần Kê Gà."
    ],
    "useCases": [
      "Chụp ảnh phong cảnh, nghỉ biển, kỳ nghỉ cuối tuần và hành trình gia đình."
    ],
    "faqs": [
      {
        "question": "Xe có đưa thẳng ra đảo hải đăng không?",
        "answer": "Không. Xe đưa khách đến nơi có đường ô tô; tuyến ra đảo phải xác nhận riêng với đơn vị đường thủy."
      },
      {
        "question": "Giá xe có bao gồm vé tham quan hoặc xuồng không?",
        "answer": "Báo giá là chi phí hành trình xe đã chọn; các dịch vụ trên biển cần xác nhận và thanh toán riêng."
      },
      {
        "question": "Có ghé Phan Thiết trên đường về được không?",
        "answer": "Nhập điểm ghé và lịch về để xem báo giá phù hợp với hành trình thực tế."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-phan-thiet",
        "label": "Xe TP.HCM đi Phan Thiết"
      },
      {
        "path": "/thue-xe-tphcm-di-la-gi",
        "label": "Xe TP.HCM đi La Gi"
      }
    ],
    "cta": "Nhập địa chỉ đón trả tại Kê Gà trên đất liền và thời gian đi để nhận báo giá."
  }),
  "thue-xe-tphcm-di-vinh-vinh-hy": routeEditorial({
    "title": "Thuê xe TP.HCM đi Vĩnh Hy | Xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng từ TP.HCM đi vịnh Vĩnh Hy, đón tận nơi đến homestay, resort hoặc bến tàu. Xem giá trước khi chọn lịch đi và về.",
    "h1": "Thuê xe riêng TP.HCM đi Vịnh Vĩnh Hy",
    "intro": [
      "Vịnh Vĩnh Hy là lựa chọn cho chuyến nghỉ biển dài ngày, ngắm cảnh vịnh và trải nghiệm đường ven biển. Với hành trình từ TP.HCM, hãy chọn đúng homestay, resort hoặc bến tàu trên đất liền.",
      "Nhóm gia đình và bạn bè đi nhiều ngày nên tính cả vali, đồ đi biển và thời gian dừng nghỉ khi chọn loại xe."
    ],
    "trip": {
      "heading": "Đi Vĩnh Hy nhiều ngày: chốt địa chỉ, ngày về và điểm ghé",
      "paragraphs": [
        "Nếu có lịch tàu tham quan vịnh, hãy hỏi đơn vị tổ chức về giờ tập trung và tình hình thời tiết, rồi sắp xếp giờ xe tới trước đó.",
        "Muốn ghé Phan Rang hoặc Cam Ranh, nhập các điểm theo thứ tự mong muốn. Dự phòng thời gian nghỉ dọc đường và tránh xếp quá sát giờ check-in hay chuyến bay."
      ],
      "items": [
        "Chọn ghim cụ thể ở nơi ô tô đến được, không chọn vị trí giữa vịnh.",
        "Xác nhận riêng vé tàu, trải nghiệm biển và lịch tham quan."
      ]
    },
    "price": "Giá chuyến đường dài được tính theo địa chỉ đón trả, loại xe, chiều đi và điểm ghé đã khai báo. Xe riêng không ghép khách; xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc điểm hẹn tại TP.HCM.",
      "Trả tại homestay, resort hoặc điểm tập trung ở Vĩnh Hy."
    ],
    "useCases": [
      "Du lịch biển dài ngày, nghỉ dưỡng, chụp ảnh cảnh vịnh và đi cùng gia đình."
    ],
    "faqs": [
      {
        "question": "Có thể đặt xe từ Sài Gòn đi Vĩnh Hy rồi đón về sau 2–3 ngày không?",
        "answer": "Có thể chọn ngày giờ chiều về khi xem giá; xác nhận địa chỉ đón lại tại Vĩnh Hy."
      },
      {
        "question": "Có thể ghé Phan Rang trên đường đi không?",
        "answer": "Hãy thêm điểm ghé trước khi xem báo giá, thay vì chỉ nhập điểm đến cuối."
      },
      {
        "question": "Giá xe gồm vé tàu tham quan vịnh không?",
        "answer": "Không mặc định. Vé tàu và dịch vụ biển cần mua hoặc xác nhận riêng với nhà cung cấp."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tp-hcm-di-phan-rang-thap-cham",
        "label": "Xe TP.HCM đi Phan Rang – Tháp Chàm"
      },
      {
        "path": "/sai-gon-di-cam-ranh",
        "label": "Xe Sài Gòn đi Cam Ranh"
      }
    ],
    "cta": "Chọn địa chỉ ở Vĩnh Hy và lịch đi về để xem giá trước khi đặt xe."
  }),
  "thue-xe-di-cho-noi-cai-be": routeEditorial({
    "title": "Thuê xe TP.HCM đi Cái Bè | Du lịch sông nước",
    "description": "Xe riêng TP.HCM đi Cái Bè, tham quan sông nước, miệt vườn và khu vực chợ nổi xưa. Đón tận nơi, xem giá trước khi đặt xe.",
    "h1": "Thuê xe riêng TP.HCM đi Cái Bè – tham quan sông nước",
    "intro": [
      "Cái Bè từng nổi tiếng với cảnh ghe thuyền mua bán trên sông. Hoạt động chợ nổi truyền thống đã suy giảm mạnh; không nên kỳ vọng một phiên chợ đông đúc như ảnh tư liệu trước đây.",
      "Bạn vẫn có thể lên lịch ghé nhà cổ, vườn trái cây hoặc đi thuyền tham quan nếu đã xác nhận dịch vụ tại địa phương. Chọn điểm hẹn trên bờ để xe đưa đón thuận tiện."
    ],
    "trip": {
      "heading": "Gợi ý lịch tham quan Cái Bè trong ngày",
      "paragraphs": [
        "Hỏi trước nơi tham quan về giờ mở cửa, điểm hẹn và khả năng phục vụ theo mùa. Nếu đặt tour thuyền, chọn đúng bến tập trung thay vì ghim giữa sông.",
        "Nếu muốn đi thêm Mỹ Tho hoặc Vĩnh Long, nhập thứ tự điểm ghé và giờ quay về để xem giá theo toàn hành trình."
      ],
      "items": [
        "Không mặc định còn phiên chợ nổi buôn bán thường xuyên.",
        "Xe đường bộ và vé thuyền, miệt vườn là các dịch vụ riêng."
      ]
    },
    "price": "Báo giá xe dựa trên lộ trình đường bộ, số chỗ và thời gian đi; không mặc định bao gồm dịch vụ du lịch. Xe riêng không ghép khách; xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc điểm hẹn ở TP.HCM.",
      "Trả tại khu vực Cái Bè, bến thuyền, nhà cổ hoặc điểm tham quan mà ô tô đến được."
    ],
    "useCases": [
      "Tham quan văn hóa miền Tây, đi miệt vườn, chuyến đi gia đình trong ngày."
    ],
    "faqs": [
      {
        "question": "Chợ nổi Cái Bè hiện còn hoạt động như trước không?",
        "answer": "Hoạt động mua bán trên sông đã suy giảm rất mạnh. Hãy xác nhận tour sông nước hoặc hoạt động địa phương trước khi đi; không nên đặt chuyến chỉ vì kỳ vọng chợ đông như xưa."
      },
      {
        "question": "Có thể đi thuyền khi đến Cái Bè không?",
        "answer": "Tùy dịch vụ và lịch thực tế của nhà tổ chức. Xe đưa tới điểm hẹn trên đất liền, vé thuyền xác nhận riêng."
      },
      {
        "question": "Có thể kết hợp Cái Bè với Mỹ Tho trong ngày không?",
        "answer": "Có thể thêm điểm ghé và dự phòng thời gian tham quan; xem giá theo hành trình đã nhập."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tu-tphcm-di-my-tho-tien-giang",
        "label": "Xe TP.HCM đi Mỹ Tho"
      },
      {
        "path": "/thue-xe-tphcm-di-thanh-pho-vinh-long",
        "label": "Xe TP.HCM đi Vĩnh Long"
      }
    ],
    "cta": "Nhập địa chỉ tại Cái Bè, điểm ghé và lịch đi để xem giá xe riêng."
  }),
  "sai-gon-di-duc-trong": routeEditorial({
    "title": "Thuê xe Sài Gòn đi Đức Trọng | Xe riêng tận nơi",
    "description": "Đặt xe riêng Sài Gòn đi Đức Trọng, Lâm Đồng, Liên Nghĩa hoặc khu vực sân bay Liên Khương. Xem giá xe trước khi đặt.",
    "h1": "Thuê xe riêng TP.HCM đi Đức Trọng",
    "intro": [
      "Đức Trọng là điểm đến cho khách về quê, thăm người thân, công tác hoặc nghỉ dưỡng ở cao nguyên. Nên nhập địa chỉ cụ thể tại khu vực Liên Nghĩa, nơi lưu trú hoặc nhà người thân.",
      "Nếu đi nối chuyến bay tại Liên Khương hoặc muốn tham quan thác Pongour, hãy phân biệt địa chỉ sân bay, điểm tham quan và nơi ở vì đây là các điểm trả khác nhau."
    ],
    "trip": {
      "heading": "Lựa chọn hành trình Đức Trọng theo mục đích chuyến đi",
      "paragraphs": [
        "Với chuyến về quê hoặc công tác, xác nhận giờ đến dự kiến và địa chỉ có đường ô tô. Với chuyến tới sân bay, tính ngược từ thời điểm làm thủ tục và dành thời gian dự phòng.",
        "Nếu muốn tham quan thác Pongour, hỏi trước giờ mở cửa và điều kiện tham quan. Nếu ghé Bảo Lộc hoặc Đà Lạt, nhập điểm dừng và thời gian theo lịch của mình."
      ],
      "items": [
        "Chọn đúng địa chỉ khu vực Đức Trọng, không chỉ nhập tên địa phương.",
        "Chuẩn bị thời gian nghỉ dọc đường cho nhóm có người lớn tuổi hoặc trẻ nhỏ."
      ]
    },
    "price": "Giá phụ thuộc địa chỉ đón trả, loại xe, chiều đi, thời gian và điểm ghé thực tế. Xe riêng không ghép khách; xem giá trước và đặt trực tiếp trên app hoặc website GoViet247. Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tận nơi ở TP.HCM.",
      "Trả tại khu vực Liên Nghĩa, địa chỉ nhà riêng, nơi lưu trú, sân bay Liên Khương hoặc điểm tham quan đã chọn."
    ],
    "useCases": [
      "Về quê, thăm thân, du lịch cao nguyên, công tác hoặc nối chuyến bay."
    ],
    "faqs": [
      {
        "question": "Xe có đưa đến sân bay Liên Khương không?",
        "answer": "Có thể chọn sân bay làm điểm đến nếu có chuyến bay phù hợp; xác nhận lịch bay và chọn giờ khởi hành có dự phòng."
      },
      {
        "question": "Có thể ghé thác Pongour trên đường đi không?",
        "answer": "Thêm điểm ghé khi nhập hành trình; kiểm tra giờ mở cửa và đường tiếp cận trước khi đi."
      },
      {
        "question": "Về quê vài ngày rồi quay lại Sài Gòn đặt thế nào?",
        "answer": "Chọn khứ hồi với ngày giờ về hoặc xem giá riêng từng chiều nếu lịch còn thay đổi."
      }
    ],
    "links": [
      {
        "path": "/sai-gon-di-bao-loc",
        "label": "Xe Sài Gòn đi Bảo Lộc"
      },
      {
        "path": "/thue-xe-tphcm-di-da-lat",
        "label": "Xe TP.HCM đi Đà Lạt"
      }
    ],
    "cta": "Nhập địa chỉ tại Đức Trọng và lịch đi để xem giá chuyến trước khi xác nhận."
  }),
  "sai-gon-di-binh-chau": routeEditorial({
    "title": "Thuê xe TP.HCM đi Bình Châu | GoViet247",
    "description": "Xe riêng TP.HCM đi Bình Châu, đón tận nơi. Chọn suối khoáng, resort hoặc điểm ghé Hồ Cốc; xem giá trước khi đặt một chiều hay khứ hồi.",
    "h1": "Thuê xe riêng TP.HCM đi Bình Châu",
    "intro": [
      "Nếu đi tắm khoáng ở Bình Châu, hãy dùng đúng cổng khu suối khoáng hoặc sảnh resort ghi trong xác nhận đặt phòng. Hai điểm hẹn có thể khác nhau.",
      "Nhóm gia đình đi trong ngày nên thống nhất giờ trở về sau khi tắm khoáng, thay đồ và ăn uống. Xe riêng không ghép khách giúp cả nhóm đi cùng nhau."
    ],
    "trip": {
      "heading": "Lên lịch tắm khoáng Bình Châu trong ngày hoặc nghỉ qua đêm",
      "paragraphs": [
        "Đi về trong ngày: xác định giờ mở cửa và thời lượng sử dụng dịch vụ với khu du lịch trước khi chọn giờ đón về. Nếu nghỉ qua đêm, chọn đúng resort và lịch trả phòng.",
        "Nếu muốn kết hợp Hồ Cốc hoặc Hồ Tràm, hãy ghi thứ tự các điểm ghé trước khi xem giá; không mặc định lượt ghé đã nằm trong giá đi thẳng."
      ],
      "items": [
        "Mang đồ tắm và hành lý phù hợp sức chứa của xe.",
        "Nếu đi cùng người lớn tuổi hoặc trẻ nhỏ, dự phòng thời gian nghỉ trên hành trình."
      ]
    },
    "price": "Xem giá xe đi Bình Châu trực tiếp trên website hoặc app GoViet247 theo địa chỉ đón trả, ngày giờ, loại xe và các điểm ghé. Xe riêng không ghép khách; không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc địa chỉ hẹn ở TP.HCM.",
      "Trả tại suối khoáng nóng Bình Châu, sảnh resort hoặc địa chỉ cụ thể."
    ],
    "useCases": [
      "Đi nghỉ dưỡng gia đình, tắm khoáng và du lịch cuối tuần."
    ],
    "faqs": [
      {
        "question": "Có thể kết hợp Hồ Cốc rồi tới Bình Châu không?",
        "answer": "Có thể lên hành trình theo thứ tự ghé. Nhập các điểm dừng để báo giá theo cả chuyến."
      },
      {
        "question": "Đi về trong ngày có cần chọn giờ về?",
        "answer": "Có. Chọn khứ hồi và dự phòng thời gian tắm khoáng, thay đồ và ăn uống trước giờ đón."
      },
      {
        "question": "Giá xe có gồm vé tắm khoáng không?",
        "answer": "Giá trên trang đặt xe là báo giá hành trình xe. Xác nhận vé và dịch vụ tắm khoáng riêng với khu du lịch."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-ho-tram",
        "label": "Xe TP.HCM đi Hồ Tràm"
      },
      {
        "path": "/sai-gon-di-ho-coc",
        "label": "Xe Sài Gòn đi Hồ Cốc"
      }
    ],
    "cta": "Nhập điểm đón, điểm trả tại Bình Châu và lịch đi để xem giá trước khi đặt xe."
  }),
  "sai-gon-di-cam-ranh": routeEditorial({
    "title": "Thuê xe TP.HCM đi Cam Ranh | GoViet247",
    "description": "Đặt xe riêng TP.HCM đi Cam Ranh, Bãi Dài hoặc sân bay. Chọn điểm đón trả và lịch nghỉ dưỡng, xem giá xe trước khi xác nhận.",
    "h1": "Thuê xe riêng TP.HCM đi Cam Ranh",
    "intro": [
      "Đi Cam Ranh nghỉ dưỡng thường cần phân biệt điểm trả ở khu Bãi Dài, trung tâm Cam Ranh hay sân bay. Chọn chính xác địa chỉ trên xác nhận đặt phòng hoặc vé máy bay.",
      "Với chuyến đường dài, xe riêng không ghép khách phù hợp gia đình có hành lý và muốn chủ động điểm đón."
    ],
    "trip": {
      "heading": "Đi Cam Ranh nghỉ biển hay nối chuyến tại sân bay?",
      "paragraphs": [
        "Nếu đến resort Bãi Dài, ghi tên và vị trí sảnh nhận khách để tránh nhầm với resort khác trên cùng khu vực. Thống nhất giờ check-in và ngày về.",
        "Nếu điểm trả là sân bay Cam Ranh, chọn đúng nhà ga và tính ngược từ giờ cần làm thủ tục, cộng thời gian dự phòng và nghỉ dọc đường."
      ],
      "items": [
        "Chọn loại xe theo số người, vali và vật dụng đi biển.",
        "Khi ghé Nha Trang trước hoặc sau Cam Ranh, nhập đúng địa chỉ và thứ tự điểm ghé."
      ]
    },
    "price": "Xem giá xe đi Cam Ranh trực tiếp trên website hoặc app GoViet247 theo địa chỉ đón trả, ngày giờ, loại xe và các điểm ghé. Xe riêng không ghép khách; không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc địa chỉ hẹn tại TP.HCM.",
      "Trả tại resort Bãi Dài, nhà riêng, sân bay hoặc điểm hẹn Cam Ranh."
    ],
    "useCases": [
      "Nghỉ dưỡng nhiều ngày, công tác hoặc nối chuyến bay."
    ],
    "faqs": [
      {
        "question": "Bãi Dài và sân bay Cam Ranh có cùng giá xe không?",
        "answer": "Không mặc định. Hai địa chỉ khác nhau nên nhập đúng điểm trả để xem giá."
      },
      {
        "question": "Có thể đặt chiều về sau vài ngày không?",
        "answer": "Chọn ngày giờ về nếu đã biết lịch, hoặc đặt riêng chuyến về."
      },
      {
        "question": "Nếu phải kịp chuyến bay thì làm sao?",
        "answer": "Ghi đúng nhà ga, giờ cần có mặt và chừa thời gian dự phòng trước khi chọn giờ đón."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-nha-trang",
        "label": "Xe TP.HCM đi Nha Trang"
      },
      {
        "path": "/thue-xe-tp-hcm-di-phan-rang-thap-cham",
        "label": "Xe TP.HCM đi Phan Rang"
      }
    ],
    "cta": "Nhập điểm đón, điểm trả tại Cam Ranh và lịch đi để xem giá trước khi đặt xe."
  }),
  "thue-xe-tphcm-di-cao-lanh-dong-thap": routeEditorial({
    "title": "Thuê xe TP.HCM đi Cao Lãnh, Đồng Tháp | GoViet247",
    "description": "Thuê xe riêng TP.HCM đi Cao Lãnh, Đồng Tháp để về quê, công tác hoặc tham quan. Xem giá theo địa chỉ, loại xe và lịch về.",
    "h1": "Thuê xe riêng TP.HCM đi Cao Lãnh, Đồng Tháp",
    "intro": [
      "Đi Cao Lãnh để về thăm người thân, công tác hoặc tham quan, nên chọn địa chỉ cụ thể thay vì chỉ nhập tên khu vực Đồng Tháp. Với chuyến dự tiệc, dùng ghim vị trí nhà hàng hoặc địa chỉ trên thiệp.",
      "Xe riêng không ghép khách phù hợp khi cả gia đình cùng đi hoặc cần đến đúng giờ hẹn."
    ],
    "trip": {
      "heading": "Chọn đúng địa chỉ tại Cao Lãnh và điểm ghé",
      "paragraphs": [
        "Nếu muốn tham quan Văn Thánh miếu hoặc khu di tích Nguyễn Sinh Sắc, hãy xác nhận lịch tham quan và ghi từng địa chỉ theo thứ tự.",
        "Chuyến về quê có thể kết thúc ngoài trung tâm Cao Lãnh; gửi ghim vị trí chính xác và thống nhất điểm xe có thể dừng nếu đường nhỏ."
      ],
      "items": [
        "Chừa thời gian dự phòng cho giờ hẹn hoặc buổi tiệc.",
        "Với chuyến khứ hồi, thống nhất địa chỉ và giờ đón chiều về."
      ]
    },
    "price": "Xem giá xe đi Cao Lãnh, Đồng Tháp trực tiếp trên website hoặc app GoViet247 theo địa chỉ đón trả, ngày giờ, loại xe và các điểm ghé. Xe riêng không ghép khách; không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, văn phòng hoặc khách sạn tại TP.HCM.",
      "Trả tại Cao Lãnh, Văn Thánh miếu hoặc địa chỉ nhà người thân đã chọn."
    ],
    "useCases": [
      "Về quê, dự tiệc, công tác và tham quan Đồng Tháp."
    ],
    "faqs": [
      {
        "question": "Đi Cao Lãnh rồi ghé Sa Đéc trong ngày được không?",
        "answer": "Nhập cả hai địa chỉ theo thứ tự để xem giá và dự trù thời gian ở mỗi nơi."
      },
      {
        "question": "Nhà ở ngoài trung tâm thì đặt thế nào?",
        "answer": "Chọn ghim vị trí chính xác và cung cấp hướng dẫn nếu đường vào khó tìm."
      },
      {
        "question": "Có thể đặt khứ hồi khi đi dự tiệc không?",
        "answer": "Có thể chọn khứ hồi và giờ đón về dự kiến; trao đổi hỗ trợ nếu lịch thay đổi."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-sa-dec-dong-thap",
        "label": "Xe TP.HCM đi Sa Đéc"
      },
      {
        "path": "/thue-xe-tphcm-di-thanh-pho-vinh-long",
        "label": "Xe TP.HCM đi Vĩnh Long"
      }
    ],
    "cta": "Nhập điểm đón, điểm trả tại Cao Lãnh, Đồng Tháp và lịch đi để xem giá trước khi đặt xe."
  }),
  "thue-xe-di-nui-ba-den-tay-ninh": routeEditorial({
    "title": "Thuê xe đi Núi Bà Đen, Tây Ninh | GoViet247",
    "description": "Đặt xe riêng đi Núi Bà Đen, Tây Ninh. Chọn cổng khu du lịch, giờ đón về hoặc ghé Tòa Thánh; xem giá trước khi đặt.",
    "h1": "Thuê xe riêng đi Núi Bà Đen, Tây Ninh",
    "intro": [
      "Khi đặt xe đi Núi Bà Đen, chọn cổng hoặc điểm đón trả được phép tại khu du lịch, không chọn đỉnh núi làm địa chỉ xe đến. Nếu đi lễ theo nhóm, thống nhất điểm tập trung và số người trước chuyến.",
      "Xe riêng không ghép khách giúp gia đình chủ động lịch xuất phát và lịch về theo kế hoạch tham quan."
    ],
    "trip": {
      "heading": "Lên lịch đi lễ và tham quan Núi Bà Đen",
      "paragraphs": [
        "Kiểm tra giờ hoạt động và vé cáp treo với đơn vị vận hành trước chuyến đi. Nếu có người lớn tuổi hoặc trẻ nhỏ, dự trù thời gian nghỉ, ăn uống và di chuyển trong khu du lịch.",
        "Nếu kết hợp Tòa Thánh Tây Ninh, nhập địa chỉ điểm ghé trước khi xác nhận. Chuyến đi nhiều điểm có quãng đường và thời gian khác tuyến đi thẳng."
      ],
      "items": [
        "Hẹn giờ đón sau khi cả nhóm đã xuống khu vực xe được phép đón.",
        "Không mặc định xe chờ cả ngày; chọn lịch khứ hồi hoặc trao đổi nhu cầu chờ trước khi đặt."
      ]
    },
    "price": "Xem giá xe đi Núi Bà Đen, Tây Ninh trực tiếp trên website hoặc app GoViet247 theo địa chỉ đón trả, ngày giờ, loại xe và các điểm ghé. Xe riêng không ghép khách; không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tận địa chỉ nhà hoặc điểm hẹn đã chọn.",
      "Trả tại khu vực cổng, bãi đón trả hoặc điểm hẹn phù hợp của khu du lịch Núi Bà Đen."
    ],
    "useCases": [
      "Đi lễ, du lịch cuối tuần và chuyến gia đình."
    ],
    "faqs": [
      {
        "question": "Giá xe có gồm cáp treo không?",
        "answer": "Giá hiển thị là cho hành trình xe. Kiểm tra vé cáp treo và dịch vụ tham quan riêng."
      },
      {
        "question": "Xe có đưa lên đỉnh núi không?",
        "answer": "Hẹn xe tại khu vực được phép đón trả; việc lên núi theo phương án của khu du lịch."
      },
      {
        "question": "Ghé Tòa Thánh rồi đi Núi Bà Đen được không?",
        "answer": "Nhập hai địa chỉ theo thứ tự và chọn giờ đi, giờ về phù hợp."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-tay-ninh",
        "label": "Xe TP.HCM đi Tây Ninh"
      },
      {
        "path": "/thue-xe-tphcm-di-vung-tau",
        "label": "Xe TP.HCM đi Vũng Tàu"
      }
    ],
    "cta": "Nhập điểm đón, điểm trả tại Núi Bà Đen, Tây Ninh và lịch đi để xem giá trước khi đặt xe."
  }),
  "thue-xe-di-vuon-quoc-gia-cat-tien": routeEditorial({
    "title": "Thuê xe đi Vườn quốc gia Cát Tiên | GoViet247",
    "description": "Đặt xe riêng đi Vườn quốc gia Cát Tiên. Chọn cổng vườn hoặc nơi lưu trú, số khách và lịch về; xem giá trước khi đặt.",
    "h1": "Thuê xe riêng đi Vườn quốc gia Cát Tiên",
    "intro": [
      "Đi Vườn quốc gia Cát Tiên để nghỉ dưỡng hoặc khám phá thiên nhiên cần xác định nơi tập trung: cổng vườn, bến đón khách hoặc chỗ lưu trú bên ngoài vườn. Hỏi nơi lưu trú về điểm xe ô tô được phép tới trước khi đặt.",
      "Xe riêng không ghép khách phù hợp với nhóm mang ba lô, đồ đi bộ và muốn chủ động giờ đến."
    ],
    "trip": {
      "heading": "Đặt xe đến đúng cổng vườn hoặc nơi lưu trú",
      "paragraphs": [
        "Nếu đã đăng ký hoạt động khám phá thiên nhiên, xác nhận giờ tập trung và phương án di chuyển bên trong vườn với ban quản lý. Chọn điểm trả ở nơi ô tô được phép vào, không dùng điểm tham quan sâu trong rừng làm địa chỉ trả.",
        "Khi nghỉ qua đêm, dùng tên và ghim vị trí nơi lưu trú để đặt chiều về; chừa thời gian từ điểm tham quan quay lại khu vực xe đón."
      ],
      "items": [
        "Ghi số người và lượng ba lô để chọn xe phù hợp.",
        "Kiểm tra lịch hoạt động, điều kiện tham quan và vé trực tiếp với đơn vị quản lý."
      ]
    },
    "price": "Xem giá xe đi Vườn quốc gia Cát Tiên trực tiếp trên website hoặc app GoViet247 theo địa chỉ đón trả, ngày giờ, loại xe và các điểm ghé. Xe riêng không ghép khách; không cần đặt cọc, thanh toán sau khi hoàn thành chuyến đi.",
    "places": [
      "Đón tại nhà, khách sạn hoặc địa chỉ hẹn đã chọn.",
      "Trả tại cổng vườn hoặc nơi lưu trú đã xác nhận xe có thể tiếp cận."
    ],
    "useCases": [
      "Du lịch sinh thái, đi bộ khám phá thiên nhiên và nghỉ cuối tuần."
    ],
    "faqs": [
      {
        "question": "Xe riêng có chạy vào mọi điểm trong rừng không?",
        "answer": "Không mặc định. Chọn điểm đến xe được phép tiếp cận và sử dụng phương án tham quan của vườn."
      },
      {
        "question": "Có thể đón lại sau hai ngày không?",
        "answer": "Chọn ngày giờ và vị trí đón chiều về nếu biết lịch."
      },
      {
        "question": "Giá xe có gồm vé tham quan vườn không?",
        "answer": "Báo giá dành cho chuyến xe. Kiểm tra phí vào vườn và hoạt động riêng với nơi tổ chức."
      }
    ],
    "links": [
      {
        "path": "/dat-xe-di-bien-hoa",
        "label": "Xe đi Biên Hòa"
      },
      {
        "path": "/sai-gon-di-bao-loc",
        "label": "Xe Sài Gòn đi Bảo Lộc"
      }
    ],
    "cta": "Nhập điểm đón, điểm trả tại Vườn quốc gia Cát Tiên và lịch đi để xem giá trước khi đặt xe."
  }),
  "dat-xe-di-bien-hoa": routeEditorial({
    "title": "Thuê xe TP.HCM đi Biên Hòa | GoViet247",
    "description": "Xem giá xe riêng TP.HCM đi Biên Hòa. Chọn địa chỉ đón trả, ghé Văn Miếu Trấn Biên theo lịch và đặt chuyến một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng từ TP.HCM đi Biên Hòa",
    "intro": [
      "Đi công tác thì nhập tên công ty và cổng tiếp khách vào địa chỉ trả. Nếu ghé Văn Miếu Trấn Biên trước, thêm cổng văn miếu làm điểm dừng."
    ],
    "trip": {
      "heading": "Chọn cổng đón trả trước khi đi Biên Hòa",
      "paragraphs": [
        "Nếu nhà người thân nằm trong hẻm, hẹn tại đầu hẻm có chỗ xe dừng. Chốt điểm đón chiều về khi địa chỉ khác điểm trả."
      ]
    },
    "price": "Nhập địa chỉ đón, địa chỉ trả tại Biên Hòa, giờ đi, loại xe và các điểm ghé để xem giá trước khi đặt. Với chuyến khứ hồi, nhập thêm ngày giờ đón chiều về.",
    "places": [
      "Đón tại nhà, khách sạn hoặc địa chỉ hẹn ở TP.HCM.",
      "Trả tại địa chỉ bạn chọn ở Biên Hòa, có thể thêm Văn Miếu Trấn Biên làm điểm ghé."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Đi họp rồi ghé Văn Miếu được không?",
        "answer": "Thêm hai địa chỉ theo thứ tự ghé và tính thời gian họp trước khi chọn giờ đón về."
      }
    ],
    "links": [
      {
        "path": "/xe-dua-don-san-bay",
        "label": "Xe đưa đón sân bay"
      }
    ],
    "cta": "Chọn điểm đón và điểm trả tại Biên Hòa để xem giá xe."
  }),
  "sai-gon-di-ho-coc": routeEditorial({
    "title": "Thuê xe TP.HCM đi Hồ Cốc | GoViet247",
    "description": "Xem giá xe riêng TP.HCM đi Hồ Cốc. Chọn địa chỉ đón trả, ghé bãi biển Hồ Cốc theo lịch và đặt chuyến một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng từ TP.HCM đi Hồ Cốc",
    "intro": [
      "Nếu đi tắm biển trong ngày, chọn đúng lối vào bãi hoặc khu du lịch nơi cả nhóm hẹn gặp. Nếu lưu trú, dùng tên và địa chỉ resort theo xác nhận đặt phòng."
    ],
    "trip": {
      "heading": "Đi biển trong ngày hay nghỉ tại resort?",
      "paragraphs": [
        "Nếu ghé Bình Châu sau khi tắm biển, nhập điểm ghé theo thứ tự và tính thời gian thay đồ, ăn uống trước giờ đón chiều về."
      ]
    },
    "price": "Nhập địa chỉ đón, địa chỉ trả tại Hồ Cốc, giờ đi, loại xe và các điểm ghé để xem giá trước khi đặt. Với chuyến khứ hồi, nhập thêm ngày giờ đón chiều về.",
    "places": [
      "Đón tại nhà, khách sạn hoặc địa chỉ hẹn ở TP.HCM.",
      "Trả tại địa chỉ bạn chọn ở Hồ Cốc, có thể thêm bãi biển Hồ Cốc làm điểm ghé."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Ghim bãi biển hay sảnh resort khi đặt xe?",
        "answer": "Chọn sảnh nếu đến nhận phòng. Nếu gặp bạn ở bãi biển, chọn đúng cổng hoặc nơi xe được phép dừng."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-ho-tram",
        "label": "Xe TP.HCM đi Hồ Tràm"
      }
    ],
    "cta": "Chọn điểm đón và điểm trả tại Hồ Cốc để xem giá xe."
  }),
  "thue-xe-tp-hcm-di-phan-rang-thap-cham": routeEditorial({
    "title": "Thuê xe TP.HCM đi Phan Rang – Tháp Chàm | GoViet247",
    "description": "Xem giá xe riêng TP.HCM đi Phan Rang – Tháp Chàm. Chọn địa chỉ đón trả, ghé tháp Pô Klông Garai theo lịch và đặt chuyến một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng từ TP.HCM đi Phan Rang – Tháp Chàm",
    "intro": [
      "Nếu ghé tháp Pô Klông Garai trước khi nhận phòng, thêm điểm xuống gần cổng khu tham quan. Chọn đúng khách sạn làm điểm trả nếu nghỉ ở khu Ninh Chữ."
    ],
    "trip": {
      "heading": "Chọn điểm trả ở trung tâm, khu tháp hay Ninh Chữ",
      "paragraphs": [
        "Nếu xuống ga để nối tàu, chọn ga Tháp Chàm và tính ngược giờ xe đón theo giờ tàu. Chừa thời gian nghỉ dọc đường và làm thủ tục tại ga."
      ]
    },
    "price": "Nhập địa chỉ đón, địa chỉ trả tại Phan Rang – Tháp Chàm, giờ đi, loại xe và các điểm ghé để xem giá trước khi đặt. Với chuyến khứ hồi, nhập thêm ngày giờ đón chiều về.",
    "places": [
      "Đón tại nhà, khách sạn hoặc địa chỉ hẹn ở TP.HCM.",
      "Trả tại địa chỉ bạn chọn ở Phan Rang – Tháp Chàm, có thể thêm tháp Pô Klông Garai làm điểm ghé."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Muốn ghé tháp rồi ra ga thì nhập thế nào?",
        "answer": "Chọn tháp làm điểm ghé và ga Tháp Chàm làm điểm trả. Dự phòng thời gian tham quan và đến ga trước giờ tàu."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-nha-trang",
        "label": "Xe TP.HCM đi Nha Trang"
      }
    ],
    "cta": "Chọn điểm đón và điểm trả tại Phan Rang – Tháp Chàm để xem giá xe."
  }),
  "xe-di-buon-ma-thuot": routeEditorial({
    "title": "Thuê xe TP.HCM đi Buôn Ma Thuột | GoViet247",
    "description": "Xem giá xe riêng TP.HCM đi Buôn Ma Thuột. Chọn địa chỉ đón trả, ghé Ngã Sáu Ban Mê theo lịch và đặt chuyến một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng từ TP.HCM đi Buôn Ma Thuột",
    "intro": [
      "Nếu đi công tác ở trung tâm, nhập địa chỉ văn phòng thay vì chọn chung tên thành phố. Nếu ghé Bảo tàng Thế giới Cà phê, thêm địa chỉ bảo tàng theo thứ tự bạn muốn đi."
    ],
    "trip": {
      "heading": "Chốt lịch trả khách ở trung tâm và các điểm ghé",
      "paragraphs": [
        "Nếu tiếp tục đến Buôn Đôn, nhập điểm đến cụ thể trong khu du lịch hoặc chỗ lưu trú. Với nhóm mang nhiều vali, báo trước để chọn xe đủ chỗ cho người và hành lý."
      ]
    },
    "price": "Nhập địa chỉ đón, địa chỉ trả tại Buôn Ma Thuột, giờ đi, loại xe và các điểm ghé để xem giá trước khi đặt. Với chuyến khứ hồi, nhập thêm ngày giờ đón chiều về.",
    "places": [
      "Đón tại nhà, khách sạn hoặc địa chỉ hẹn ở TP.HCM.",
      "Trả tại địa chỉ bạn chọn ở Buôn Ma Thuột, có thể thêm Ngã Sáu Ban Mê làm điểm ghé."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Có nên đặt điểm trả ở Buôn Ma Thuột nếu ở Buôn Đôn?",
        "answer": "Nhập đúng chỗ lưu trú tại Buôn Đôn nếu muốn xe đưa tới đó. Dùng điểm trả ở trung tâm khi hành trình xe kết thúc tại trung tâm."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-da-lat",
        "label": "Xe TP.HCM đi Đà Lạt"
      }
    ],
    "cta": "Chọn điểm đón và điểm trả tại Buôn Ma Thuột để xem giá xe."
  }),
  "xe-di-quy-nhon": routeEditorial({
    "title": "Thuê xe TP.HCM đi Quy Nhơn | GoViet247",
    "description": "Xem giá xe riêng TP.HCM đi Quy Nhơn. Chọn địa chỉ đón trả, ghé bãi biển Quy Nhơn theo lịch và đặt chuyến một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng từ TP.HCM đi Quy Nhơn",
    "intro": [
      "Nếu nghỉ gần biển trung tâm, chọn địa chỉ khách sạn. Nếu đi Eo Gió hoặc nối chuyến ra Kỳ Co, xác nhận điểm gặp ở Nhơn Lý với bên tổ chức và nhập đúng điểm xe có thể dừng."
    ],
    "trip": {
      "heading": "Đi thẳng đến khách sạn hay ghé Nhơn Lý?",
      "paragraphs": [
        "Chuyến đường dài có thể cần thêm điểm nghỉ cho trẻ nhỏ hoặc người lớn tuổi. Nếu đi về khác ngày, chọn lịch chiều về theo giờ trả phòng và nơi đón thực tế."
      ]
    },
    "price": "Nhập địa chỉ đón, địa chỉ trả tại Quy Nhơn, giờ đi, loại xe và các điểm ghé để xem giá trước khi đặt. Với chuyến khứ hồi, nhập thêm ngày giờ đón chiều về.",
    "places": [
      "Đón tại nhà, khách sạn hoặc địa chỉ hẹn ở TP.HCM.",
      "Trả tại địa chỉ bạn chọn ở Quy Nhơn, có thể thêm bãi biển Quy Nhơn làm điểm ghé."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Đặt xe đến Quy Nhơn có gồm chặng ra Kỳ Co không?",
        "answer": "Báo giá áp dụng cho hành trình xe bạn nhập. Nếu đi tiếp bằng ca nô, hỏi bên vận chuyển điểm lên tàu, lịch chạy và chi phí riêng."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-nha-trang",
        "label": "Xe TP.HCM đi Nha Trang"
      }
    ],
    "cta": "Chọn điểm đón và điểm trả tại Quy Nhơn để xem giá xe."
  }),
  "sai-gon-di-bao-loc": routeEditorial({
    "title": "Thuê xe Sài Gòn đi Bảo Lộc | GoViet247",
    "description": "Xem giá xe riêng từ Sài Gòn đi Bảo Lộc, ghé thác Đambri hoặc trả tận địa chỉ. Chọn điểm đón trả và lịch một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng từ Sài Gòn đi Bảo Lộc",
    "intro": [
      "Đặt xe riêng từ Sài Gòn đi Bảo Lộc theo ngày giờ của bạn. Trả tại cổng khu du lịch Đambri hoặc địa chỉ lưu trú ở Bảo Lộc."
    ],
    "trip": {
      "heading": "Đi thác Đambri hay nghỉ tại trung tâm Bảo Lộc?",
      "paragraphs": [
        "Nếu đi thác ngay khi đến, chọn cổng khu du lịch làm điểm trả. Nếu gửi hành lý trước, thêm khách sạn làm điểm dừng trước khi đến thác.",
        "Nếu định đi qua đèo Bảo Lộc vào chiều tối hoặc khi trời mưa, chừa thời gian dự phòng và báo giờ nhận phòng với nơi lưu trú."
      ]
    },
    "price": "Nhập địa chỉ đón, điểm trả tại Bảo Lộc, điểm ghé, loại xe và giờ đi để xem báo giá trước khi đặt. Với chuyến khứ hồi, nhập thêm ngày giờ về.",
    "places": [
      "Đón tại nhà hoặc khách sạn ở Sài Gòn.",
      "Trả tại cổng khu du lịch Đambri hoặc địa chỉ lưu trú ở Bảo Lộc."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Đi thác rồi về trong ngày đặt thế nào?",
        "answer": "Chọn chuyến khứ hồi và thống nhất giờ, vị trí đón lại gần cổng trước khi vào tham quan."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-da-lat",
        "label": "Xe TP.HCM đi Đà Lạt"
      }
    ],
    "cta": "Nhập địa chỉ đón và điểm trả tại Bảo Lộc để xem giá xe."
  }),
  "thue-xe-tphcm-di-long-xuyen-an-giang": routeEditorial({
    "title": "Thuê xe TP.HCM đi Long Xuyên | GoViet247",
    "description": "Xem giá xe riêng từ TP.HCM đi Long Xuyên, ghé chợ nổi Long Xuyên hoặc trả tận địa chỉ. Chọn điểm đón trả và lịch một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng từ TP.HCM đi Long Xuyên",
    "intro": [
      "Đặt xe riêng từ TP.HCM đi Long Xuyên theo ngày giờ của bạn. Trả tại bến ghe đã xác nhận, khách sạn hoặc nhà người thân ở Long Xuyên."
    ],
    "trip": {
      "heading": "Chọn bến để đi chợ nổi Long Xuyên",
      "paragraphs": [
        "Nếu muốn đi chợ nổi, liên hệ bên ghe để chốt bến lên tàu và giờ hẹn. Đặt xe đến đúng bến, nhất là khi đi sớm và mang nhiều hành lý.",
        "Nếu nghỉ lại Long Xuyên, có thể đặt chặng xe đến khách sạn trước rồi sắp xếp chặng ra bến theo giờ ghe đã hẹn."
      ]
    },
    "price": "Nhập địa chỉ đón, điểm trả tại Long Xuyên, điểm ghé, loại xe và giờ đi để xem báo giá trước khi đặt. Với chuyến khứ hồi, nhập thêm ngày giờ về.",
    "places": [
      "Đón tại nhà, khách sạn hoặc điểm hẹn ở TP.HCM.",
      "Trả tại bến ghe đã xác nhận, khách sạn hoặc nhà người thân ở Long Xuyên."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Giá xe có gồm ghe đi chợ nổi không?",
        "answer": "Xem báo giá cho chặng đường bộ đã nhập và hỏi bên ghe về giá, vị trí đón và giờ đón."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-chau-doc-an-giang",
        "label": "Xe TP.HCM đi Châu Đốc"
      }
    ],
    "cta": "Nhập địa chỉ đón và điểm trả tại Long Xuyên để xem giá xe."
  }),
  "thue-xe-tphcm-di-sa-dec-dong-thap": routeEditorial({
    "title": "Thuê xe TP.HCM đi Sa Đéc | GoViet247",
    "description": "Xem giá xe riêng từ TP.HCM đi Sa Đéc, ghé nhà cổ Huỳnh Thủy Lê hoặc trả tận địa chỉ. Chọn điểm đón trả và lịch một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng từ TP.HCM đi Sa Đéc",
    "intro": [
      "Đặt xe riêng từ TP.HCM đi Sa Đéc theo ngày giờ của bạn. Trả tại nhà vườn đã hẹn, điểm dừng gần nhà cổ hoặc địa chỉ lưu trú ở Sa Đéc."
    ],
    "trip": {
      "heading": "Đi làng hoa và nhà cổ trong cùng chuyến",
      "paragraphs": [
        "Nếu đi cả hai nơi, nhập đúng thứ tự tham quan. Với làng hoa, chọn cổng hoặc nhà vườn cụ thể vì mỗi điểm hẹn có lối vào riêng.",
        "Khi mua hoa hoặc cây mang về, cho hỗ trợ biết kích thước chậu và số lượng để kiểm tra chỗ để đồ trước khi đặt xe."
      ]
    },
    "price": "Nhập địa chỉ đón, điểm trả tại Sa Đéc, điểm ghé, loại xe và giờ đi để xem báo giá trước khi đặt. Với chuyến khứ hồi, nhập thêm ngày giờ về.",
    "places": [
      "Đón tại nhà, khách sạn hoặc điểm hẹn ở TP.HCM.",
      "Trả tại nhà vườn đã hẹn, điểm dừng gần nhà cổ hoặc địa chỉ lưu trú ở Sa Đéc."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Có thể đón lại ở nhà cổ sau khi xuống làng hoa không?",
        "answer": "Ghi rõ điểm đón chiều về và giờ hẹn. Chọn chỗ xe dừng được gần nhà cổ nếu đoàn đông."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-thanh-pho-vinh-long",
        "label": "Xe TP.HCM đi Vĩnh Long"
      }
    ],
    "cta": "Nhập địa chỉ đón và điểm trả tại Sa Đéc để xem giá xe."
  }),
  "thue-xe-tphcm-di-soc-trang": routeEditorial({
    "title": "Thuê xe TP.HCM đi Sóc Trăng | GoViet247",
    "description": "Xem giá xe riêng từ TP.HCM đi Sóc Trăng, ghé chùa Dơi hoặc trả tận địa chỉ. Chọn điểm đón trả và lịch một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng từ TP.HCM đi Sóc Trăng",
    "intro": [
      "Đặt xe riêng từ TP.HCM đi Sóc Trăng theo ngày giờ của bạn. Trả tại điểm hẹn gần chùa Dơi, địa chỉ trong khu vực Sóc Trăng hoặc bến tàu đã xác nhận."
    ],
    "trip": {
      "heading": "Đi chùa Dơi hoặc nối tàu ở Trần Đề",
      "paragraphs": [
        "Nếu tham quan chùa Dơi và chùa Kh’leang, nhập từng điểm ghé theo lịch. Nếu mục đích là đi Côn Đảo, chọn địa chỉ bến đúng theo vé khi đặt xe.",
        "Tính giờ đón ở TP.HCM từ giờ hãng tàu yêu cầu có mặt và chừa thời gian dự phòng. Chỉ thêm điểm tham quan nếu lịch nối tàu còn đủ thời gian."
      ]
    },
    "price": "Nhập địa chỉ đón, điểm trả tại Sóc Trăng, điểm ghé, loại xe và giờ đi để xem báo giá trước khi đặt. Với chuyến khứ hồi, nhập thêm ngày giờ về.",
    "places": [
      "Đón tại nhà, khách sạn hoặc điểm hẹn ở TP.HCM.",
      "Trả tại điểm hẹn gần chùa Dơi, địa chỉ trong khu vực Sóc Trăng hoặc bến tàu đã xác nhận."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Đặt điểm trả là Sóc Trăng để ra bến Trần Đề được không?",
        "answer": "Nhập đúng tên và ghim địa chỉ bến trên vé để hệ thống tính đến điểm lên tàu của bạn."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-can-tho",
        "label": "Xe TP.HCM đi Cần Thơ"
      }
    ],
    "cta": "Nhập địa chỉ đón và điểm trả tại Sóc Trăng để xem giá xe."
  }),
  "thue-xe-tu-tphcm-di-my-tho-tien-giang": routeEditorial({
    "title": "Thuê xe TP.HCM đi Mỹ Tho | GoViet247",
    "description": "Xem giá xe riêng từ TP.HCM đi Mỹ Tho, ghé chùa Vĩnh Tràng hoặc trả tận địa chỉ. Chọn điểm đón trả và lịch một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng từ TP.HCM đi Mỹ Tho",
    "intro": [
      "Đặt xe riêng từ TP.HCM đi Mỹ Tho theo ngày giờ của bạn. Trả tại chùa Vĩnh Tràng, bến thuyền đã xác nhận hoặc địa chỉ cụ thể ở Mỹ Tho."
    ],
    "trip": {
      "heading": "Ghé chùa Vĩnh Tràng rồi đi thuyền trên sông Tiền",
      "paragraphs": [
        "Nếu đã hẹn thuyền, lấy giờ có mặt ở bến làm mốc và thêm chùa Vĩnh Tràng là điểm ghé trước đó. Nhập tên bến theo thông tin bên thuyền gửi.",
        "Nếu đi về trong ngày, chốt giờ đón chiều về theo giờ thuyền cập bến. Gửi vị trí điểm hẹn nếu nơi đón xe khác nơi xuống thuyền."
      ]
    },
    "price": "Nhập địa chỉ đón, điểm trả tại Mỹ Tho, điểm ghé, loại xe và giờ đi để xem báo giá trước khi đặt. Với chuyến khứ hồi, nhập thêm ngày giờ về.",
    "places": [
      "Đón tại nhà, khách sạn hoặc điểm hẹn ở TP.HCM.",
      "Trả tại chùa Vĩnh Tràng, bến thuyền đã xác nhận hoặc địa chỉ cụ thể ở Mỹ Tho."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Đi Mỹ Tho tham quan chùa rồi xuống bến có cần đặt hai chuyến không?",
        "answer": "Có thể nhập chùa Vĩnh Tràng làm điểm ghé và bến thuyền làm điểm trả để xem báo giá cho hành trình đã nhập."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-ben-tre",
        "label": "Xe TP.HCM đi Bến Tre"
      }
    ],
    "cta": "Nhập địa chỉ đón và điểm trả tại Mỹ Tho để xem giá xe."
  }),
  "thue-xe-tphcm-di-chau-doc-an-giang": routeEditorial({
    title: "Thuê xe TP.HCM đi Châu Đốc, Núi Sam | GoViet247",
    description: "Xem giá xe riêng từ TP.HCM đi Châu Đốc, Miếu Bà Chúa Xứ Núi Sam hoặc chợ Châu Đốc. Chọn địa chỉ đón trả và lịch một chiều hoặc khứ hồi.",
    h1: "Thuê xe riêng từ TP.HCM đi Châu Đốc, An Giang",
    intro: [
      "Đi lễ Miếu Bà Chúa Xứ Núi Sam, ghé chợ Châu Đốc hay về thăm người thân? Chọn địa chỉ trả theo nơi bạn muốn đến trước. Điểm hẹn gần miếu và khách sạn ở trung tâm Châu Đốc là hai điểm trả khác nhau.",
      "Nếu đi cùng người lớn tuổi vào dịp đông khách, thống nhất chỗ xuống và chỗ gặp lại trước khi vào lễ. Hãy chọn vị trí xe được phép dừng và có đoạn đi bộ phù hợp với cả nhóm.",
    ],
    trip: {
      heading: "Đi lễ Núi Sam trong ngày hay ở lại Châu Đốc?",
      paragraphs: [
        "Nếu đi về trong ngày, chừa thời gian làm lễ, ăn uống và tập trung lại trước giờ xe về. Nếu ở lại, nhập địa chỉ khách sạn và chọn giờ đón chiều về theo lịch trả phòng.",
        "Nếu muốn ghé chợ sau khi đi lễ, nhập từng điểm theo thứ tự dự định. Sắp xếp khoảng nghỉ dọc đường nếu trong đoàn có trẻ nhỏ hoặc người lớn tuổi.",
      ],
      items: ["Ghim điểm hẹn ở khu vực Núi Sam.", "Thêm chợ Châu Đốc nếu ghé trước khi về."],
    },
    price: "Nhập địa chỉ đón ở TP.HCM, điểm trả tại Châu Đốc, các điểm ghé, loại xe và lịch về nếu có để xem báo giá của hành trình.",
    places: ["Đón tại nhà, khách sạn hoặc điểm hẹn ở TP.HCM.", "Trả tại điểm hẹn gần Miếu Bà Chúa Xứ, chợ Châu Đốc hoặc địa chỉ lưu trú đã chọn."],
    useCases: ["Phù hợp cho nhóm đi lễ Núi Sam, gia đình về thăm người thân và khách ở lại Châu Đốc qua đêm."],
    faqs: [
      { question: "Xe có thể trả ngay trước Miếu Bà không?", answer: "Chọn điểm dừng được phép ở khu vực Núi Sam. Nếu đường vào bị hạn chế vào dịp đông khách, thống nhất trước nơi xuống và nơi đón lại." },
      { question: "Có thể đi lễ rồi ghé chợ Châu Đốc không?", answer: "Thêm chợ Châu Đốc vào hành trình trước khi tính giá. Nếu đi khứ hồi, chừa đủ thời gian đi chợ trước giờ đón chiều về." },
      { question: "Nhóm có người lớn tuổi nên chọn xe thế nào?", answer: "Tính cả số người, hành lý và đồ cồng kềnh. Trao đổi với hỗ trợ nếu cần mang xe lăn gấp hoặc muốn thống nhất điểm đón dễ lên xuống." },
    ],
    links: [
      { path: "/chau-doc-di-san-bay-tan-son-nhat", label: "Xe Châu Đốc đi sân bay Tân Sơn Nhất" },
      { path: "/thue-xe-tphcm-di-long-xuyen-an-giang", label: "Xe TP.HCM đi Long Xuyên" },
      { path: "/thue-xe-tphcm-di-thanh-pho-vinh-long", label: "Xe TP.HCM đi Vĩnh Long" },
    ],
    cta: "Chọn điểm đón tại TP.HCM và nơi bạn muốn xuống ở Châu Đốc để xem giá xe.",
  }),
  "thue-xe-tphcm-di-thanh-pho-vinh-long": routeEditorial({
    title: "Thuê xe TP.HCM đi TP. Vĩnh Long | GoViet247",
    description: "Xem giá xe riêng TP.HCM đi khu vực trung tâm Vĩnh Long, chợ Vĩnh Long hoặc Văn Thánh Miếu. Chọn điểm ghé và lịch một chiều hoặc khứ hồi.",
    h1: "Thuê xe riêng từ TP.HCM đi trung tâm Vĩnh Long",
    intro: [
      "Nếu bạn đi chợ, thăm người thân hoặc tới dự tiệc ở trung tâm Vĩnh Long, hãy chọn địa chỉ cụ thể theo giấy mời hay ghim vị trí người đón gửi. Với nhà trong hẻm, hẹn một điểm xe dễ dừng và báo trước nếu đoàn mang nhiều hành lý.",
      "Nếu tiếp tục đi cù lao An Bình, hỏi nơi lưu trú tên bến và cách qua sông phù hợp cho khách hoặc xe. Chốt trước điểm kết thúc chặng đường bộ để chủ động giờ đến.",
    ],
    trip: {
      heading: "Ghé chợ Vĩnh Long, Văn Thánh Miếu hoặc nối chuyến qua sông",
      paragraphs: [
        "Nếu có lịch gặp người thân hoặc dự tiệc, lấy giờ cần có mặt làm mốc rồi dự phòng thời gian cho các điểm đón trên đường.",
        "Nếu dành buổi sáng tham quan, nhập Chợ Vĩnh Long và Văn Thánh Miếu theo đúng thứ tự ghé. Khi muốn đón lại ở một nơi khác, ghi rõ địa chỉ và giờ hẹn về trước khi đặt.",
      ],
      items: ["Chọn vị trí xe dừng được gần chợ nếu có nhiều đồ.", "Xác nhận tên bến với nơi lưu trú nếu đi tiếp sang An Bình."],
    },
    price: "Xem báo giá sau khi nhập địa chỉ đón ở TP.HCM, điểm đến tại Vĩnh Long, loại xe và các điểm ghé. Nếu nối chuyến qua sông, xác nhận chi phí chặng đó với bên vận chuyển tại bến.",
    places: ["Đón tại nhà, văn phòng hoặc khách sạn ở TP.HCM.", "Trả tại nhà người thân, nơi tổ chức tiệc, điểm hẹn gần chợ hoặc bến đã xác nhận tại Vĩnh Long."],
    useCases: ["Phù hợp cho chuyến về quê, dự tiệc, tham quan trung tâm Vĩnh Long hoặc nối chuyến sang cù lao An Bình."],
    faqs: [
      { question: "Nhập cù lao An Bình hay bến khi đặt xe?", answer: "Nếu xe chỉ đưa tới bến, chọn đúng tên và vị trí bến làm điểm trả. Nếu cần đưa xe qua phà, xác nhận trước khả năng tiếp cận điểm đến và cách tính chuyến với hỗ trợ." },
      { question: "Có thể ghé Văn Thánh Miếu rồi đi dự tiệc không?", answer: "Thêm Văn Thánh Miếu làm điểm ghé và nhập địa chỉ nơi tổ chức tiệc làm điểm trả. Chừa thời gian tham quan trước giờ cần có mặt." },
      { question: "Đi khứ hồi nhưng chiều về đón ở bến thì sao?", answer: "Ghi rõ bến, giờ đón và gửi ghim vị trí cho hỗ trợ để xác nhận lịch trình trước khi đặt." },
    ],
    links: [
      { path: "/thue-xe-tphcm-di-long-ho-vinh-long", label: "Xe TP.HCM đi Long Hồ, Vĩnh Long" },
      { path: "/thue-xe-tphcm-di-can-tho", label: "Xe TP.HCM đi Cần Thơ" },
      { path: "/thue-xe-tphcm-di-chau-doc-an-giang", label: "Xe TP.HCM đi Châu Đốc" },
    ],
    cta: "Nhập địa chỉ trả ở Vĩnh Long hoặc ghim bến đã xác nhận để xem giá xe.",
  }),
  "thue-xe-tphcm-di-binh-phuoc": {
    "title": "Thuê xe TP.HCM đi Bình Phước | Xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng TP.HCM đi Bình Phước, Đồng Xoài, Chơn Thành, Phước Long. Đón tận nơi, chọn đúng điểm trả và xem giá theo chuyến.",
    "h1": "Thuê xe riêng TP.HCM đi Bình Phước",
    "intro": [
      "Đi công tác tại Chơn Thành, thăm gia đình ở Đồng Xoài hay về khu vực Phước Long, Bù Gia Mập? Hãy chọn địa chỉ thực tế tại khu vực Bình Phước trước đây để GoViet247 tính lộ trình theo đúng điểm đến.",
      "Khi tìm địa chỉ theo tên hành chính mới, đối chiếu ghim bản đồ với địa chỉ người nhận. Không chọn điểm trung tâm chung nếu nơi đến còn cách xa."
    ],
    "sections": [
      {
        "heading": "Đi công tác và về quê",
        "paragraphs": [
          "Nếu đến nhà máy, hãy hỏi trước cổng tiếp khách, giờ hẹn và quy định xe vào khuôn viên. Với nhà ở đường nhỏ, thống nhất điểm gặp có thể tiếp cận bằng ô tô."
        ],
        "items": [
          "Chơn Thành: ghi tên khu công nghiệp và cổng vào.",
          "Đồng Xoài: nhập địa chỉ nhà, văn phòng hoặc khách sạn.",
          "Bù Gia Mập, Phước Long: xác nhận ghim vị trí và đường tiếp cận."
        ]
      },
      {
        "heading": "Chọn xe theo hành khách và hành lý",
        "paragraphs": [
          "Xe 5 chỗ phù hợp nhóm nhỏ ít hành lý; xe 7 chỗ dành cho gia đình hoặc nhóm có thêm hành lý; xe 16 chỗ phù hợp đoàn công tác hoặc nhóm đông. Xác nhận sức chứa vali thực tế."
        ],
        "items": []
      },
      {
        "heading": "Giá xe và lịch trình",
        "paragraphs": [
          "Nhập điểm đón, điểm trả, ngày giờ, loại xe và chiều đi để hệ thống báo giá. Nếu có nhiều điểm ghé hoặc chờ họp, khai báo trước. Không dùng giá cố định cho toàn khu vực Bình Phước."
        ],
        "items": [
          "Một chiều: phù hợp về quê hoặc kết thúc công tác tại điểm đến.",
          "Khứ hồi: ghi giờ quay về và điểm đón lại."
        ]
      }
    ],
    "faqs": [
      {
        "question": "Có đón ở nhà tại TP.HCM không?",
        "answer": "Nhập địa chỉ hoặc điểm gặp ô tô tiếp cận được."
      },
      {
        "question": "Có trả tận cổng khu công nghiệp?",
        "answer": "Ghi tên công ty, cổng và quy định ra vào; thống nhất điểm hẹn nếu xe không vào được."
      },
      {
        "question": "Đi nhiều địa điểm công tác thì sao?",
        "answer": "Khai báo các điểm ghé và thời gian chờ để hệ thống tính theo hành trình."
      },
      {
        "question": "Chọn xe nào cho đoàn có thiết bị?",
        "answer": "Chọn dựa trên người và kích thước thiết bị; trao đổi hỗ trợ nếu đồ cồng kềnh."
      },
      {
        "question": "Bao nhiêu tiền đi Bình Phước?",
        "answer": "Xem giá trên hệ thống theo điểm đón trả cụ thể và loại xe; không có một giá chung."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-di-dong-xoai",
        "label": "Xe đi Đồng Xoài"
      },
      {
        "path": "/thue-xe-di-kcn-dong-xoai-1",
        "label": "Xe đi KCN Đồng Xoài 1"
      },
      {
        "path": "/di-an-di-dong-xoai",
        "label": "Xe Dĩ An đi Đồng Xoài"
      }
    ],
    "cta": "Nhập địa chỉ tại TP.HCM và điểm đến Bình Phước để xem giá và đặt xe."
  },
  "thue-xe-tphcm-di-la-gi": {
    "title": "Thuê xe TP.HCM đi La Gi | Xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng TP.HCM đi La Gi, biển Cam Bình, Dinh Thầy Thím. Chọn nơi lưu trú, giờ đón và xem giá thực tế trước khi đặt.",
    "h1": "Thuê xe riêng TP.HCM đi La Gi",
    "intro": [
      "La Gi phù hợp chuyến nghỉ biển gia đình, nhóm bạn hoặc hành hương Dinh Thầy Thím. Chọn tên khách sạn, khu nghỉ dưỡng hoặc ghim điểm trả cụ thể thay vì chỉ nhập La Gi.",
      "Nếu đi cuối tuần, cân đối giờ nhận phòng và thời gian nghỉ dọc đường; hỏi nơi lưu trú về vị trí xe có thể dừng đón trả."
    ],
    "sections": [
      {
        "heading": "Chuyến biển Cam Bình hay đi lễ Dinh Thầy Thím?",
        "paragraphs": [
          "Hai nhu cầu có điểm đến và giờ đón khác nhau. Đi biển nên tính đồ bơi, vali và giờ trả phòng; đi lễ nên chốt điểm hẹn xe và thời gian ghé."
        ],
        "items": [
          "Biển Cam Bình: ghi tên nơi lưu trú hoặc lối vào bãi biển.",
          "Dinh Thầy Thím: thống nhất điểm gặp tại khu vực cho xe dừng.",
          "Trung tâm La Gi: nhập địa chỉ ăn uống, nhà riêng hoặc khách sạn."
        ]
      },
      {
        "heading": "Chọn xe và lịch nghỉ dưỡng",
        "paragraphs": [
          "Xe 5 chỗ phù hợp nhóm nhỏ; xe 7 chỗ thuận tiện gia đình cần thêm chỗ; xe 16 chỗ cho nhóm đông. Hành lý và đồ biển có thể làm giảm sức chứa thực tế."
        ],
        "items": [
          "Đi trong ngày: nhập giờ về và điểm tập trung.",
          "Nghỉ qua đêm: chốt lịch đón lại khi trả phòng, không mặc định xe chờ suốt thời gian lưu trú."
        ]
      },
      {
        "heading": "Xem báo giá trước khi đặt",
        "paragraphs": [
          "Hệ thống tính theo địa chỉ, loại xe, lịch đi và chiều đi. Nếu kết hợp Cam Bình, Dinh Thầy Thím hoặc Phan Thiết, khai báo thêm điểm ghé để báo giá đúng."
        ],
        "items": []
      }
    ],
    "faqs": [
      {
        "question": "Có trả tận resort ở La Gi không?",
        "answer": "Nhập tên và ghim đúng cổng hoặc sảnh resort; xác nhận nơi xe được phép vào."
      },
      {
        "question": "Đi Dinh Thầy Thím rồi ra biển được không?",
        "answer": "Thêm các điểm ghé vào lịch trình và kiểm tra báo giá trước khi đặt."
      },
      {
        "question": "Đi La Gi hai ngày một đêm chọn gì?",
        "answer": "Chọn khứ hồi nếu đã có lịch về; ghi giờ nhận và trả phòng để chủ động."
      },
      {
        "question": "Nhóm nhiều vali nên chọn xe nào?",
        "answer": "Căn cứ số khách và hành lý; trao đổi hỗ trợ trước khi chọn."
      },
      {
        "question": "Giá có giống Phan Thiết không?",
        "answer": "Không mặc định. Nhập điểm đến La Gi để hệ thống tính giá riêng."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-di-cam-binh-la-gi",
        "label": "Xe đi biển Cam Bình"
      },
      {
        "path": "/thue-xe-tphcm-di-phan-thiet",
        "label": "Xe TP.HCM đi Phan Thiết"
      },
      {
        "path": "/thue-xe-tphcm-di-ho-tram",
        "label": "Xe TP.HCM đi Hồ Tràm"
      }
    ],
    "cta": "Nhập nơi đón và khách sạn hoặc điểm hẹn La Gi để xem giá chuyến đi."
  },
  "thue-xe-tphcm-di-ben-tre": {
    "title": "Thuê xe TP.HCM đi Bến Tre | Xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng từ TP.HCM đi Bến Tre, Cồn Phụng, Chợ Lách hoặc về quê. Đón tận nơi, xem giá trước, không ghép khách, không đặt cọc.",
    "h1": "Thuê xe riêng TP.HCM đi Bến Tre",
    "intro": [
      "Về thăm gia đình, công tác tại khu vực Bến Tre hay đi chơi xứ dừa cuối tuần? Chọn điểm đón tại TP.HCM và địa chỉ trả cụ thể để đặt xe riêng với GoViet247.",
      "Chủ động giờ khởi hành, không ghép khách, biết giá trước khi đặt, không đặt cọc và thanh toán sau khi hoàn thành chuyến."
    ],
    "sections": [
      {
        "heading": "Chọn đúng địa chỉ tại khu vực Bến Tre",
        "paragraphs": [
          "Bến Tre trước đây hiện thuộc tỉnh Vĩnh Long sau sắp xếp hành chính. Khi đặt xe, chọn đúng phường, xã hoặc ghim địa chỉ; trung tâm Bến Tre, Châu Thành, Chợ Lách và Ba Tri không có cùng quãng đường.",
          "Nếu điểm đến là cồn hoặc nhà vườn chỉ tiếp cận bằng đường thủy, chọn bến đón khách có đường ô tô và tự sắp xếp phương tiện đi tiếp."
        ]
      },
      {
        "heading": "Xem giá xe theo chuyến đi",
        "paragraphs": [
          "Nhập điểm đón, điểm trả, ngày giờ, loại xe và các điểm ghé để nhận báo giá theo hành trình. Nếu đi khứ hồi, khai báo thời gian về và kiểm tra thời gian chờ trước khi xác nhận."
        ]
      },
      {
        "heading": "Chọn xe theo số người và hành lý",
        "items": [
          "Xe 5 chỗ: khách đi công tác hoặc nhóm nhỏ với hành lý gọn.",
          "Xe 7 chỗ: gia đình về quê, có trẻ nhỏ hoặc mang quà, tùy sức chứa thực tế.",
          "Xe 16 chỗ: nhóm đông; thống nhất số người, hành lý và khả năng xe vào đường nhỏ."
        ]
      },
      {
        "heading": "Gợi ý hành trình xứ dừa trong ngày",
        "items": [
          "Đi từ TP.HCM đến bến tàu hoặc điểm tham quan đã hẹn; kiểm tra giờ hoạt động trước khi đi.",
          "Nếu ghé Cồn Phụng, dành thời gian cho chuyến tàu và hoạt động tại cồn; vé tàu và tham quan không nằm trong giá xe mặc định.",
          "Nếu kết hợp vườn cây Chợ Lách hoặc thăm nhà người thân, nhập điểm ghé trước; hẹn giờ và vị trí đón về."
        ]
      }
    ],
    "faqs": [
      {
        "question": "Có đón tận nhà và trả tận nhà tại Bến Tre không?",
        "answer": "Có thể chọn địa chỉ cụ thể. Với hẻm hoặc đường nhỏ, thống nhất điểm gặp ô tô tiếp cận được."
      },
      {
        "question": "Xe có chạy vào Cồn Phụng không?",
        "answer": "Xe đưa đến điểm đón trả đường bộ phù hợp; nếu cần tàu, khách đặt dịch vụ đường thủy riêng."
      },
      {
        "question": "Đi Chợ Lách giá có giống trung tâm Bến Tre không?",
        "answer": "Không mặc định. Giá được tính theo địa chỉ, thời điểm và loại xe."
      },
      {
        "question": "Có đặt xe về trong ngày được không?",
        "answer": "Chọn khứ hồi, nhập giờ về và kiểm tra thời gian chờ trước khi xác nhận."
      },
      {
        "question": "Có cần đặt cọc không?",
        "answer": "Không cần đặt cọc; thanh toán sau khi hoàn thành chuyến."
      }
    ],
    "links": [
      {
        "path": "/don-san-bay-tan-son-nhat-di-ben-tre",
        "label": "Xe sân bay Tân Sơn Nhất đi Bến Tre"
      },
      {
        "path": "/thue-xe-tphcm-di-cho-lach-ben-tre",
        "label": "Xe TP.HCM đi Chợ Lách"
      },
      {
        "path": "/thue-xe-tphcm-di-chau-thanh-ben-tre",
        "label": "Xe TP.HCM đi Châu Thành, Bến Tre"
      }
    ],
    "cta": "Nhập địa chỉ đón và nơi đến tại Bến Tre để xem giá chuyến xe riêng."
  },
  "thue-xe-tphcm-di-long-hai": {
    "title": "Thuê xe TP.HCM đi Long Hải | Xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng TP.HCM đi Long Hải, Dinh Cô, khách sạn và resort ven biển. Đón tận nơi, biết giá trước, không ghép khách, không đặt cọc.",
    "h1": "Thuê xe riêng TP.HCM đi Long Hải",
    "intro": [
      "Một ngày đi biển Long Hải, chuyến lễ Dinh Cô hay kỳ nghỉ tại resort cùng gia đình? GoViet247 giúp bạn xem giá xe riêng từ địa chỉ đón ở TP.HCM đến đúng nơi cần đến.",
      "Không ghép khách, không đặt cọc, thanh toán sau khi hoàn thành chuyến. Chọn giờ đi, điểm ghé và lịch quay về phù hợp với kế hoạch nghỉ dưỡng."
    ],
    "sections": [
      {
        "heading": "Long Hải: chọn bãi biển, Dinh Cô hay resort",
        "paragraphs": [
          "Long Hải thuộc khu vực Bà Rịa – Vũng Tàu trước đây, nay thuộc TP.HCM. Chọn đúng tên khách sạn, resort hoặc địa chỉ cụ thể trên bản đồ; không chọn chung tên thành phố nếu điểm trả ở ven biển.",
          "Nếu đi lễ Dinh Cô, hẹn vị trí gặp tại khu vực cho phép xe dừng; các ngày đông khách nên dành thời gian đi bộ từ điểm đón trả."
        ]
      },
      {
        "heading": "Xem giá xe TP.HCM đi Long Hải",
        "paragraphs": [
          "Giá phụ thuộc quãng đường thực tế, loại xe, lịch đi, chiều đi và các điểm ghé. Nhập địa chỉ khách sạn hoặc cổng resort, thay vì dùng giá cố định của một tuyến khác.",
          "Người đi trong ngày cần nhập giờ về dự kiến và thời gian chờ; nếu lưu trú nhiều ngày, so sánh hai chuyến một chiều với lựa chọn khứ hồi phù hợp."
        ]
      },
      {
        "heading": "Chọn xe cho chuyến nghỉ biển",
        "items": [
          "Xe 5 chỗ: nhóm nhỏ, ít vali và đồ đi biển.",
          "Xe 7 chỗ: gia đình có hành lý, kiểm tra sức chứa thực tế.",
          "Xe 16 chỗ: đoàn đông, xác nhận số người và khả năng tiếp cận cổng resort hoặc bãi đỗ."
        ]
      },
      {
        "heading": "Gợi ý nghỉ dưỡng Long Hải",
        "items": [
          "Ngày đi: chọn giờ khởi hành phù hợp giờ nhận phòng hoặc giờ tham quan Dinh Cô.",
          "Nếu đi trong ngày, dành thời gian tắm biển, ăn trưa và thống nhất điểm đón về trước khi tách đoàn.",
          "Nếu muốn ghé Phước Hải, Hồ Tràm hoặc điểm khác, thêm địa chỉ vào hành trình trước khi xem giá."
        ]
      }
    ],
    "faqs": [
      {
        "question": "Có đón từ nhà đến resort Long Hải không?",
        "answer": "Có thể nhập địa chỉ đón và tên resort hoặc ghim vị trí chính xác."
      },
      {
        "question": "Đi Dinh Cô rồi về TP.HCM trong ngày được không?",
        "answer": "Chọn khứ hồi, nhập điểm ghé và giờ về, kiểm tra thời gian chờ trước khi xác nhận."
      },
      {
        "question": "Đi Long Hải và Hồ Tràm cùng chuyến được không?",
        "answer": "Thêm cả hai điểm đến vào hành trình để hệ thống tính giá phù hợp."
      },
      {
        "question": "Ở resort vài ngày rồi đặt xe về thế nào?",
        "answer": "Có thể đặt chuyến đi và chuyến về riêng theo ngày giờ thực tế, hoặc lựa chọn khứ hồi phù hợp."
      },
      {
        "question": "Có cần đặt cọc khi đi cuối tuần không?",
        "answer": "Không cần đặt cọc; xem giá trước và thanh toán sau khi hoàn thành chuyến."
      }
    ],
    "links": [
      {
        "path": "/long-hai-di-tphcm",
        "label": "Xe Long Hải về TP.HCM"
      },
      {
        "path": "/thue-xe-tphcm-di-ho-tram",
        "label": "Xe TP.HCM đi Hồ Tràm"
      },
      {
        "path": "/xe-dua-don-resort-long-hai",
        "label": "Xe đưa đón resort Long Hải"
      }
    ],
    "cta": "Chọn địa chỉ đón, nơi nghỉ dưỡng tại Long Hải và giờ đi để xem giá trước khi đặt."
  },
  "thue-xe-tphcm-di-tay-ninh": {
    "title": "Thuê xe TP.HCM đi Tây Ninh | Xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng TP.HCM đi Tây Ninh, núi Bà Đen, Tòa Thánh Cao Đài hoặc Trảng Bàng. Đón tận nơi, biết giá trước, không đặt cọc.",
    "h1": "Thuê xe riêng TP.HCM đi Tây Ninh",
    "intro": [
      "Đi lễ núi Bà Đen, tham quan Tòa Thánh Cao Đài, gặp đối tác ở Trảng Bàng hay về thăm gia đình? GoViet247 giúp bạn đặt xe từ nhà, khách sạn hoặc văn phòng tại TP.HCM đến địa chỉ cần đến.",
      "Xe riêng không ghép khách, biết giá trước khi đặt, không đặt cọc và thanh toán sau khi hoàn thành chuyến. Chủ động lịch đi, điểm ghé và nơi đón về."
    ],
    "sections": [
      {
        "heading": "Tây Ninh: chọn đúng điểm đến trước khi đặt",
        "paragraphs": [
          "Tỉnh Tây Ninh hiện bao gồm địa bàn Long An và Tây Ninh trước đây. Chọn đúng phường, xã và địa chỉ cụ thể; giá đi Trảng Bàng không mặc định giống giá tới núi Bà Đen.",
          "Nếu đi lễ, chọn cổng khu du lịch núi Bà Đen hoặc điểm gặp trên đường ô tô có thể tiếp cận. Xe đưa đón tới điểm hẹn dưới chân núi, không bao gồm vé cáp treo hoặc vé tham quan."
        ]
      },
      {
        "heading": "Xem giá xe TP.HCM đi Tây Ninh",
        "paragraphs": [
          "Giá phụ thuộc điểm đón trả, loại xe, lịch đi, chiều đi và điểm ghé. Muốn ghé hai địa điểm trong ngày, nhập cả hai trước khi xem báo giá.",
          "Nếu đi khứ hồi, xác định giờ về dự kiến và kiểm tra thời gian chờ, phạm vi phục vụ trước khi xác nhận; không mặc định xe chờ suốt ngày."
        ]
      },
      {
        "heading": "Chọn xe cho gia đình, đoàn hành hương hoặc công tác",
        "items": [
          "Xe 5 chỗ: nhóm nhỏ, hành lý gọn.",
          "Xe 7 chỗ: gia đình có người lớn tuổi hoặc mang nhiều đồ, tùy sức chứa thực tế.",
          "Xe 16 chỗ: đoàn đông, cần trao đổi số hành khách, hành lý và chỗ lên xuống xe."
        ]
      },
      {
        "heading": "Gợi ý chuyến Tây Ninh đi về trong ngày",
        "items": [
          "Xuất phát theo giờ tham quan dự kiến; ghé núi Bà Đen và dành đủ thời gian lên xuống núi.",
          "Nếu lịch cho phép, ghé Tòa Thánh Cao Đài hoặc ăn trưa trước khi quay về. Kiểm tra giờ tham quan và quy định tại nơi thờ tự.",
          "Hẹn tài xế tại cổng hoặc bãi đón được phép, dự phòng thời gian cuối tuần và dịp lễ."
        ]
      }
    ],
    "faqs": [
      {
        "question": "Xe có đón tận nhà để đi núi Bà Đen không?",
        "answer": "Nhập địa chỉ nhà và cổng khu du lịch; nếu hẻm hạn chế xe, thống nhất điểm gặp phù hợp."
      },
      {
        "question": "Xe có đưa khách lên đỉnh núi không?",
        "answer": "Không. Xe đưa đến điểm tiếp cận bằng đường ô tô; vé và dịch vụ lên núi đặt riêng."
      },
      {
        "question": "Có ghé Tòa Thánh rồi về TP.HCM được không?",
        "answer": "Thêm điểm ghé và giờ về trước khi xem giá, kiểm tra phạm vi phục vụ và thời gian chờ."
      },
      {
        "question": "Đi Trảng Bàng có giá giống đi núi Bà Đen không?",
        "answer": "Không mặc định. Chọn chính xác địa chỉ trả để nhận báo giá theo hành trình."
      },
      {
        "question": "Có phải đặt cọc không?",
        "answer": "Không cần đặt cọc; thanh toán sau khi hoàn thành chuyến và xem giá trước khi xác nhận."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-di-nui-ba-den",
        "label": "Thuê xe đi núi Bà Đen"
      },
      {
        "path": "/thue-xe-tphcm-di-trang-bang",
        "label": "Xe TP.HCM đi Trảng Bàng"
      },
      {
        "path": "/thue-xe-di-kcn-trang-bang",
        "label": "Xe đi khu công nghiệp Trảng Bàng"
      }
    ],
    "cta": "Nhập điểm đón TP.HCM, địa chỉ ở Tây Ninh và giờ đi hoặc giờ về để xem giá."
  },
  "thue-xe-tphcm-di-nha-trang": {
    "title": "Thuê xe TP.HCM đi Nha Trang | Xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng TP.HCM đi Nha Trang, khách sạn ven biển hoặc resort. Chọn xe 5, 7, 16 chỗ, xem giá trước, không ghép khách.",
    "h1": "Thuê xe riêng TP.HCM đi Nha Trang",
    "intro": [
      "Đi nghỉ biển dài ngày, về thăm gia đình hay đi công tác ở Nha Trang? GoViet247 giúp bạn đặt xe từ địa chỉ tại TP.HCM đến khách sạn, nhà riêng hoặc địa điểm làm việc ở Nha Trang.",
      "Xe riêng không ghép khách, chủ động giờ xuất phát, xem giá trước khi đặt, không đặt cọc và thanh toán sau khi hoàn thành chuyến."
    ],
    "sections": [
      {
        "heading": "Chọn đúng khách sạn, resort hoặc điểm trả trên bờ",
        "paragraphs": [
          "Khách lưu trú ở trung tâm Nha Trang nên nhập tên khách sạn hoặc địa chỉ ven biển. Nếu nghỉ khu vực Cam Ranh hoặc Bãi Dài, chọn đúng resort thay vì dùng tên Nha Trang chung.",
          "Nếu đi đảo Hòn Tre, nhập bến tàu hoặc điểm trung chuyển trên bờ do nơi lưu trú xác nhận. Xe đường bộ không bao gồm vé tàu, cáp treo hoặc dịch vụ trên đảo."
        ]
      },
      {
        "heading": "Chuẩn bị và xem giá cho chuyến đường dài",
        "paragraphs": [
          "Dự phòng thời gian đón khách, nghỉ dọc đường và giao thông. Nên sắp xếp giờ xuất phát để phù hợp lịch nhận phòng, tránh hẹn sát giờ hoạt động đã đặt trước.",
          "Báo giá phụ thuộc địa chỉ, loại xe, lịch đi, điểm ghé và chiều đi. Hãy nhập lịch khứ hồi nếu đã biết ngày giờ về, kiểm tra chi phí chờ hoặc qua đêm nếu có."
        ]
      },
      {
        "heading": "Chọn xe cho chuyến biển nhiều ngày",
        "items": [
          "Xe 5 chỗ: cặp đôi hoặc nhóm nhỏ ít vali.",
          "Xe 7 chỗ: gia đình có hành lý nhiều ngày; cân nhắc số ghế sử dụng và khoang đồ.",
          "Xe 16 chỗ: đoàn đông, chuyến công ty; xác nhận số khách, hành lý và nơi đỗ xe tại khách sạn."
        ]
      },
      {
        "heading": "Gợi ý nghỉ dưỡng Nha Trang 3 ngày 2 đêm",
        "items": [
          "Ngày 1: xuất phát từ TP.HCM, dừng nghỉ khi cần, nhận phòng; dạo biển nếu còn thời gian.",
          "Ngày 2: khám phá Tháp Bà Ponagar, dạo biển hoặc chọn tour đảo tùy nhu cầu. Xác nhận điểm đưa đón trên bờ và thời gian tham quan.",
          "Ngày 3: trả phòng, chốt giờ đón và khởi hành về TP.HCM đủ sớm; xe đưa đón không mặc định bao gồm xe tham quan."
        ]
      }
    ],
    "faqs": [
      {
        "question": "Đi TP.HCM đến Nha Trang mất bao lâu?",
        "answer": "Tùy địa chỉ, lộ trình và giao thông. Nhập điểm đón trả để xem ước tính trên bản đồ, dự phòng dừng nghỉ."
      },
      {
        "question": "Nha Trang và resort ở Cam Ranh có cùng giá không?",
        "answer": "Không mặc định; chọn đúng địa chỉ nơi lưu trú để tính hành trình."
      },
      {
        "question": "Có đưa xe đến Vinpearl trên đảo không?",
        "answer": "Xe đưa tới điểm trung chuyển đường bộ đã thống nhất. Dịch vụ qua đảo đặt riêng."
      },
      {
        "question": "Có đặt xe khứ hồi sau vài ngày nghỉ không?",
        "answer": "Nếu biết lịch về, xem giá khứ hồi và phạm vi phục vụ; nếu chưa chắc giờ về, có thể đặt chiều về riêng."
      },
      {
        "question": "Có phải thanh toán trước không?",
        "answer": "Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến; xem giá trước khi xác nhận."
      }
    ],
    "links": [
      {
        "path": "/nha-trang-di-sai-gon",
        "label": "Xe Nha Trang về Sài Gòn"
      },
      {
        "path": "/don-san-bay-cam-ranh-di-nha-trang",
        "label": "Xe sân bay Cam Ranh đi Nha Trang"
      },
      {
        "path": "/dat-xe-di-vinpearl-nha-trang",
        "label": "Đặt xe đi Vinpearl Nha Trang"
      }
    ],
    "cta": "Nhập địa chỉ đón ở TP.HCM, khách sạn hoặc điểm trả tại Nha Trang và lịch đi để xem giá."
  },

  "thue-xe-tphcm-di-can-tho": {
    "title": "Thuê xe TP.HCM đi Cần Thơ | Xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng TP.HCM đi Cần Thơ, đón tận nơi, xem giá trước khi đặt. Đi Ninh Kiều, Cái Răng, công tác hoặc về quê; không đặt cọc.",
    "h1": "Thuê xe riêng TP.HCM đi Cần Thơ",
    "intro": [
      "Đi công tác, về thăm gia đình hay nghỉ cuối tuần ở miền Tây? GoViet247 giúp bạn chọn địa chỉ đón tại TP.HCM và điểm trả tại khách sạn, nhà riêng hoặc văn phòng ở Cần Thơ.",
      "Xe riêng không ghép khách, xem giá trước khi đặt, không đặt cọc và thanh toán sau khi hoàn thành chuyến. Chọn xe 5, 7 hoặc 16 chỗ theo nhu cầu."
    ],
    "sections": [
      {
        "heading": "Chọn đúng điểm đến ở Cần Thơ",
        "paragraphs": [
          "Nếu nghỉ ở trung tâm, nhập địa chỉ khách sạn gần Bến Ninh Kiều. Nếu đi chợ nổi Cái Răng, chọn bến tàu mà đơn vị tổ chức chuyến tham quan xác nhận; không dùng vị trí giữa sông làm điểm trả xe.",
          "Phạm vi thành phố Cần Thơ hiện bao gồm cả khu vực Hậu Giang và Sóc Trăng trước đây. Nhập đúng phường, xã hoặc ghim địa chỉ để hệ thống tính quãng đường và thời gian dự kiến."
        ]
      },
      {
        "heading": "Xem giá xe TP.HCM đi Cần Thơ",
        "paragraphs": [
          "Giá phụ thuộc vào điểm đón trả cụ thể, loại xe, ngày giờ, chiều đi và các điểm ghé. Nếu cần đón thêm người hoặc ghé nhà người thân dọc đường, nhập điểm ghé trước khi xem giá.",
          "Nếu có lịch về rõ ràng, so sánh giá khứ hồi với đặt hai chuyến một chiều. Xe đưa đón không mặc định phục vụ tham quan hoặc chờ suốt thời gian lưu trú."
        ]
      },
      {
        "heading": "Chọn xe phù hợp cho hành trình miền Tây",
        "items": [
          "Xe 5 chỗ: phù hợp cặp đôi hoặc gia đình nhỏ ít hành lý.",
          "Xe 7 chỗ: cân nhắc cho gia đình có trẻ nhỏ hoặc nhiều vali, tùy sức chứa thực tế.",
          "Xe 16 chỗ: phù hợp nhóm đông; kiểm tra khả năng tiếp cận đường nhỏ và khoang hành lý trước chuyến."
        ]
      },
      {
        "heading": "Gợi ý lịch Cần Thơ 2 ngày 1 đêm",
        "items": [
          "Ngày 1: đi từ TP.HCM, nhận phòng, dạo Bến Ninh Kiều và cầu đi bộ nếu thuận tiện.",
          "Ngày 2: nếu muốn đi chợ nổi, hẹn bến tàu và kiểm tra giờ khởi hành từ sớm. Sau đó trả phòng và về TP.HCM.",
          "Dự phòng thời gian di chuyển, giao thông và dừng nghỉ; chốt giờ quay về trước khi đặt khứ hồi."
        ]
      }
    ],
    "faqs": [
      {
        "question": "Đi Cần Thơ mất bao lâu?",
        "answer": "Nhập địa chỉ đón trả để xem thời gian dự kiến theo bản đồ. Dự phòng giao thông, đón thêm khách và các lần dừng nghỉ."
      },
      {
        "question": "Xe có đưa tới chợ nổi Cái Răng không?",
        "answer": "Xe đưa tới bến tàu hoặc điểm gặp trên bờ đã chọn; dịch vụ thuyền được đặt riêng."
      },
      {
        "question": "Có đón khách tại sân bay Tân Sơn Nhất đi Cần Thơ không?",
        "answer": "Chọn đúng nhà ga, thời gian đón và địa chỉ trả ở Cần Thơ để xem giá."
      },
      {
        "question": "Có thể về quê rồi ghé thêm nhà người thân không?",
        "answer": "Khai báo các điểm ghé trước khi tính giá để kiểm tra hành trình."
      },
      {
        "question": "Có cần đặt cọc không?",
        "answer": "Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến; xem giá trước khi đặt."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tu-san-bay-tan-son-nhat-di-can-tho",
        "label": "Xe sân bay Tân Sơn Nhất đi Cần Thơ"
      },
      {
        "path": "/thue-xe-tu-ninh-kieu-can-tho-di-sai-gon",
        "label": "Xe Ninh Kiều về Sài Gòn"
      },
      {
        "path": "/thue-xe-tu-cai-rang-can-tho-di-tphcm",
        "label": "Xe Cái Răng về TP.HCM"
      }
    ],
    "cta": "Nhập điểm đón tại TP.HCM, địa chỉ trả ở Cần Thơ và lịch đi để xem giá."
  },
  "thue-xe-tphcm-di-phan-thiet": {
    "title": "Thuê xe TP.HCM đi Phan Thiết – Mũi Né | Xe riêng 5, 7, 16 chỗ",
    "description": "Đặt xe riêng TP.HCM đi Phan Thiết, Mũi Né. Đón tận nơi, xem giá trước khi đặt, chọn xe 5, 7, 16 chỗ, một chiều hoặc khứ hồi.",
    "h1": "Thuê xe riêng TP.HCM đi Phan Thiết – Mũi Né",
    "intro": [
      "Đi nghỉ biển cuối tuần, đưa gia đình đến resort Mũi Né hay công tác tại trung tâm Phan Thiết? GoViet247 giúp bạn đặt xe từ nhà, khách sạn hoặc nơi làm việc ở TP.HCM đến đúng địa chỉ cần đến.",
      "Xe riêng không ghép khách, biết giá trước khi đặt, không cần đặt cọc và thanh toán sau khi hoàn thành chuyến. Chủ động chọn giờ xuất phát và loại xe phù hợp với cả nhóm."
    ],
    "sections": [
      {
        "heading": "Chọn điểm trả: trung tâm Phan Thiết hay resort Mũi Né?",
        "paragraphs": [
          "Trung tâm Phan Thiết phù hợp chuyến công tác, thăm người thân và lưu trú trong phố. Nếu nghỉ biển, nhập tên khách sạn hoặc resort tại Mũi Né thay vì chỉ chọn Phan Thiết. Hai điểm trả có thể cho kết quả giá và thời gian khác nhau.",
          "Ứng dụng tính quãng đường theo địa chỉ thực tế. Dự phòng thêm thời gian đón người, nghỉ dọc đường và giao thông cuối tuần; nếu có lịch nhận phòng, hãy chọn giờ đi phù hợp."
        ]
      },
      {
        "heading": "Xem giá xe TP.HCM đi Phan Thiết và Mũi Né",
        "paragraphs": [
          "Báo giá dựa trên quãng đường, loại xe, lịch đi, điểm ghé và chiều đi. Chọn chính xác địa chỉ resort để xem giá, thay vì dùng một mức giá chung cho cả khu vực.",
          "Nếu muốn ghé làng chài hoặc Bàu Trắng trước khi nhận phòng, thêm điểm đến khi tính giá. Với chuyến nhiều ngày, kiểm tra phạm vi phục vụ, thời gian chờ hoặc chi phí qua đêm nếu có trước khi xác nhận."
        ]
      },
      {
        "heading": "Chọn xe theo số người và hành lý",
        "items": [
          "Xe 5 chỗ: phù hợp cặp đôi hoặc gia đình nhỏ với hành lý gọn.",
          "Xe 7 chỗ: cân nhắc khi mang nhiều vali, đồ biển hoặc đi cùng trẻ nhỏ.",
          "Xe 16 chỗ: dành cho nhóm đông, công ty hoặc đoàn nghỉ dưỡng; trao đổi trước về khoang hành lý và chỗ đỗ xe tại resort."
        ]
      },
      {
        "heading": "Gợi ý nghỉ biển 2 ngày 1 đêm",
        "items": [
          "Ngày 1: xuất phát từ TP.HCM theo lịch, đến Phan Thiết hoặc Mũi Né nhận phòng và nghỉ biển.",
          "Ngày 2: cân nhắc làng chài buổi sớm hoặc Bàu Trắng nếu đủ thời gian, sau đó trả phòng và lên xe về.",
          "Nếu muốn đi nhiều điểm xa nhau, chốt trước cung đường và giờ đón chiều về; không mặc định xe đưa đón một chiều bao gồm xe tham quan."
        ]
      }
    ],
    "faqs": [
      {
        "question": "Đi Mũi Né có cùng giá với trung tâm Phan Thiết không?",
        "answer": "Không mặc định. Hãy chọn đúng địa chỉ trả để xem báo giá theo hành trình."
      },
      {
        "question": "Đi resort có thể đón tại nhà ở TP.HCM không?",
        "answer": "Có, nhập địa chỉ nhà hoặc điểm gặp có thể tiếp cận bằng loại xe đã chọn."
      },
      {
        "question": "Có thể ghé Bàu Trắng trên đường đi không?",
        "answer": "Có thể bổ sung điểm ghé vào hành trình để kiểm tra quãng đường, thời gian và giá trước khi đặt."
      },
      {
        "question": "Nên đặt một chiều hay khứ hồi khi nghỉ biển?",
        "answer": "Nếu đã chốt ngày giờ về, xem giá khứ hồi và phạm vi phục vụ. Nếu chưa có lịch về, đặt một chiều trước."
      },
      {
        "question": "Có cần đặt cọc không?",
        "answer": "Không cần đặt cọc, thanh toán sau khi hoàn thành chuyến; xem giá trước khi xác nhận."
      }
    ],
    "links": [
      {
        "path": "/phan-thiet-di-san-bay-tan-son-nhat",
        "label": "Xe Phan Thiết về sân bay Tân Sơn Nhất"
      },
      {
        "path": "/mui-ne-di-san-bay-tan-son-nhat",
        "label": "Xe Mũi Né về sân bay Tân Sơn Nhất"
      },
      {
        "path": "/thue-xe-tphcm-di-ho-tram",
        "label": "Xe TP.HCM đi Hồ Tràm"
      }
    ],
    "cta": "Nhập điểm đón tại TP.HCM, địa chỉ khách sạn hoặc resort Phan Thiết – Mũi Né và lịch đi để xem giá."
  },
  "thue-xe-tphcm-di-ho-tram": {
    "title": "Thuê xe TP.HCM đi Hồ Tràm | Xe riêng đưa đón resort 5, 7, 16 chỗ",
    "description": "Đặt xe riêng TP.HCM đi Hồ Tràm, Hồ Cốc, đưa đón tận resort hoặc villa. Xem giá trước, không ghép khách, không đặt cọc.",
    "h1": "Thuê xe riêng TP.HCM đi Hồ Tràm",
    "intro": [
      "Cuối tuần muốn đưa gia đình đi nghỉ dưỡng ở Hồ Tràm, nghỉ villa cùng bạn bè hay dự sự kiện tại resort? Chọn xe riêng GoViet247 từ địa chỉ ở TP.HCM đến đúng nơi lưu trú, không cần đổi xe dọc đường.",
      "Chủ động xem giá trước khi đặt, không ghép khách, không đặt cọc và thanh toán sau khi hoàn thành chuyến."
    ],
    "sections": [
      {
        "heading": "Đưa đón đúng resort, villa tại Hồ Tràm",
        "paragraphs": [
          "Khu vực Hồ Tràm thuộc TP.HCM hiện nay (trước đây thuộc Bà Rịa – Vũng Tàu). Khi tìm địa chỉ trên bản đồ, có thể gặp cả tên hành chính cũ và mới; hãy kiểm tra ghim vị trí của resort hoặc villa.",
          "Nếu ở khu biệt thự có cổng riêng, gửi tên khu, số căn và điểm gặp được phép cho xe vào. Nếu đi họp nhóm hoặc sự kiện, xác nhận sảnh đón và giờ bắt đầu để dự trù thời gian di chuyển."
        ]
      },
      {
        "heading": "Giá xe đi Hồ Tràm tính như thế nào?",
        "paragraphs": [
          "Giá phụ thuộc địa chỉ đón tại TP.HCM, địa chỉ resort, loại xe, lịch đi và các điểm ghé. Hệ thống hiển thị thông tin hành trình để bạn kiểm tra trước khi đặt.",
          "Nếu lưu trú một đêm, so sánh chuyến một chiều rồi đặt chiều về với chuyến khứ hồi đã chốt giờ. Không mặc định rằng xe chờ tại resort suốt thời gian nghỉ; cần xác nhận thời gian chờ và phạm vi phục vụ khi đặt."
        ]
      },
      {
        "heading": "Chọn xe cho chuyến nghỉ dưỡng",
        "items": [
          "Xe 5 chỗ: phù hợp cặp đôi và gia đình nhỏ ít đồ.",
          "Xe 7 chỗ: cân nhắc khi mang xe đẩy trẻ em, nhiều túi hành lý hoặc đồ đi biển.",
          "Xe 16 chỗ: phù hợp nhóm công ty, đoàn bạn bè thuê villa; kiểm tra khả năng xe vào khu lưu trú và số lượng vali."
        ]
      },
      {
        "heading": "Gợi ý lịch Hồ Tràm – Hồ Cốc cuối tuần",
        "items": [
          "Ngày 1: xuất phát theo giờ nhận phòng, nghỉ tại resort và dành thời gian dạo biển.",
          "Ngày 2: nếu phù hợp, ghé Hồ Cốc hoặc khu vực Bình Châu rồi trở về TP.HCM. Nhập các điểm ghé trước để tính hành trình.",
          "Nếu chỉ đi trong ngày, chốt giờ về và điểm hẹn xe phù hợp với kế hoạch; kiểm tra điều kiện thời tiết, giờ tham quan trước khi đi."
        ]
      }
    ],
    "faqs": [
      {
        "question": "Có đưa đón tận resort hoặc villa không?",
        "answer": "Có thể đặt điểm trả tại đúng địa chỉ; nếu đường vào hoặc cổng hạn chế xe, thống nhất điểm gặp phù hợp."
      },
      {
        "question": "Đi Hồ Cốc có cùng giá với Hồ Tràm không?",
        "answer": "Không mặc định. Chọn đúng địa chỉ cuối để xem quãng đường và báo giá."
      },
      {
        "question": "Xe có chờ ở resort qua đêm không?",
        "answer": "Không mặc định. Xem lựa chọn khứ hồi và thống nhất phạm vi phục vụ, thời gian chờ trước khi đặt."
      },
      {
        "question": "Có thể ghé Bình Châu rồi về TP.HCM không?",
        "answer": "Thêm điểm ghé và lịch về vào hành trình để kiểm tra giá theo chuyến."
      },
      {
        "question": "Có phải thanh toán trước khi đi không?",
        "answer": "Không cần đặt cọc; thanh toán sau khi hoàn thành chuyến và xem giá trước khi xác nhận."
      }
    ],
    "links": [
      {
        "path": "/ho-tram-di-sai-gon",
        "label": "Xe Hồ Tràm về Sài Gòn"
      },
      {
        "path": "/dat-xe-di-carmelina-beach-resort",
        "label": "Xe đi Carmelina Beach Resort"
      },
      {
        "path": "/xe-dua-don-resort-long-hai",
        "label": "Xe đưa đón resort Long Hải"
      }
    ],
    "cta": "Chọn địa chỉ đón tại TP.HCM, tên resort hoặc villa Hồ Tràm và lịch nhận/trả phòng để xem giá."
  },
  "thue-xe-tphcm-di-da-lat": {
    title: "Thuê xe TP.HCM đi Đà Lạt | Xe riêng 5, 7, 16 chỗ",
    description: "Đặt xe riêng TP.HCM đi Đà Lạt, đón tận nơi, xem giá trước khi đặt. Chọn xe 5, 7, 16 chỗ và lịch một chiều hoặc khứ hồi theo nhu cầu.",
    h1: "Thuê xe riêng TP.HCM đi Đà Lạt",
    intro: [
      "Lên Đà Lạt nghỉ dưỡng, đi công tác hay đưa gia đình về thăm người thân? GoViet247 giúp bạn chọn điểm đón tại TP.HCM, điểm trả tại khách sạn, homestay hoặc nhà riêng ở Đà Lạt.",
      "Xe riêng, không ghép khách, biết giá trước khi đặt, không đặt cọc và thanh toán sau khi hoàn thành chuyến. Bạn chủ động chọn lịch và các điểm đến cần ghé."
    ],
    sections: [
      {
        heading: "Chuẩn bị cho hành trình từ TP.HCM lên Đà Lạt",
        paragraphs: [
          "Đà Lạt ở cách TP.HCM khoảng 300 km theo thông tin giới thiệu của tỉnh Lâm Đồng. Quãng đường chạy xe và thời gian dự kiến được tính theo địa chỉ cụ thể bạn chọn trên bản đồ GoViet247.",
          "Đây là hành trình đường dài lên cao nguyên. Nên dự trù phần lớn một ngày cho chiều đi, tính cả giờ đón khách, nghỉ dọc đường, giao thông và đoạn đường đèo. Nếu có giờ nhận phòng hoặc cuộc hẹn, hãy chọn giờ xuất phát đủ sớm."
        ],
        items: [
          "Chuẩn bị áo khoác nhẹ, nước uống và đồ dùng cá nhân dễ lấy khi dừng nghỉ.",
          "Nếu đi với trẻ nhỏ, người lớn tuổi hoặc người dễ say xe, trao đổi nhu cầu dừng nghỉ với tài xế.",
          "Homestay ở sườn đồi hoặc hẻm dốc: xác nhận trước điểm gặp và khả năng xe tiếp cận."
        ]
      },
      {
        heading: "Cách xem giá xe TP.HCM đi Đà Lạt",
        paragraphs: [
          "Giá tính theo địa chỉ đón trả, quãng đường, loại xe, ngày giờ, các điểm ghé và lựa chọn một chiều hoặc khứ hồi. Chuyến dài ngày có thể phát sinh chi phí chờ hoặc qua đêm theo thông tin đặt chuyến.",
          "Nếu chỉ cần xe đưa đến nơi lưu trú, hãy chọn một chiều. Nếu muốn xe phục vụ cả lịch đi và về, nhập lịch khứ hồi và trao đổi các điểm tham quan cần ghé để làm rõ phạm vi phục vụ trước khi xác nhận."
        ]
      },
      {
        heading: "Chọn xe 5, 7 hay 16 chỗ",
        items: [
          "Xe 5 chỗ: phù hợp cặp đôi hoặc nhóm nhỏ mang ít vali.",
          "Xe 7 chỗ: cân nhắc khi đi gia đình hoặc cần thêm không gian cho hành lý nhiều ngày.",
          "Xe 16 chỗ: dành cho nhóm đông, chuyến công ty hoặc đoàn du lịch. Kiểm tra số người, vali và đường vào chỗ lưu trú với hỗ trợ."
        ]
      },
      {
        heading: "Gợi ý lịch nghỉ dưỡng Đà Lạt 3 ngày 2 đêm",
        items: [
          "Ngày 1: xuất phát từ TP.HCM, dừng nghỉ dọc đường khi cần, nhận phòng và dạo Hồ Xuân Hương nếu còn thời gian.",
          "Ngày 2: tham quan ga Đà Lạt, khu vực trung tâm hoặc thác Datanla tùy sở thích. Kiểm tra giờ mở cửa và dự trù thời gian di chuyển.",
          "Ngày 3: trả phòng, chuẩn bị hành lý và khởi hành về TP.HCM đủ sớm. Chốt giờ đón chiều về trước chuyến."
        ]
      }
    ],
    faqs: [
      { question: "Đi từ TP.HCM lên Đà Lạt mất bao lâu?", answer: "Thời gian tùy địa chỉ, lộ trình, giao thông và các lần nghỉ. Nhập điểm đón trả trên GoViet247 để xem thời gian dự kiến theo bản đồ và dự phòng thêm cho chuyến dài." },
      { question: "Ở Đà Lạt vài ngày rồi về có nên chọn khứ hồi?", answer: "Nếu đã biết ngày giờ về, bạn có thể xem giá khứ hồi. Nếu lịch chưa chắc chắn, đặt một chiều rồi đặt chuyến về khi có kế hoạch." },
      { question: "Có thể ghé các điểm du lịch trên đường không?", answer: "Hãy khai báo các điểm đến cần ghé trước khi xem giá hoặc trao đổi với hỗ trợ nếu lịch trình chưa rõ. Giá và thời gian phụ thuộc hành trình thực tế." },
      { question: "Xe có vào tận homestay trên đồi không?", answer: "Chọn đúng địa chỉ hoặc ghim vị trí. Với hẻm hẹp, dốc hoặc khó quay đầu, thống nhất điểm gặp phù hợp loại xe trước chuyến." },
      { question: "Có cần đặt cọc khi thuê xe đi Đà Lạt?", answer: "GoViet247 áp dụng không đặt cọc, thanh toán sau khi hoàn thành chuyến. Xem báo giá trước khi xác nhận." }
    ],
    links: [
      { path: "/da-lat", label: "Các tuyến xe đi Đà Lạt" },
      { path: "/da-lat-di-sai-gon", label: "Đà Lạt về Sài Gòn" },
      { path: "/thue-xe-tu-ga-sai-gon-di-da-lat", label: "Xe từ ga Sài Gòn đi Đà Lạt" }
    ],
    cta: "Nhập địa chỉ đón ở TP.HCM, nơi lưu trú tại Đà Lạt và lịch đi để xem giá."
  },
  "thue-xe-tphcm-di-vung-tau": {
    title: "Thuê xe TP.HCM đi Vũng Tàu | Xe riêng 5, 7, 16 chỗ",
    description: "Đặt xe riêng từ trung tâm TP.HCM đi Vũng Tàu cùng GoViet247. Xem giá theo địa chỉ, chọn xe 5, 7 hoặc 16 chỗ, đi một chiều hoặc khứ hồi.",
    h1: "Thuê xe riêng TP.HCM đi Vũng Tàu",
    intro: [
      "Đi biển cuối tuần, nghỉ dưỡng cùng gia đình hoặc công tác tại Vũng Tàu? Chọn xe riêng đón tại nhà, khách sạn hoặc văn phòng ở TP.HCM và trả tại địa chỉ bạn muốn.",
      "Xe riêng, không ghép khách. Xem giá trước khi đặt, không đặt cọc và thanh toán sau khi hoàn thành chuyến."
    ],
    sections: [
      {
        heading: "Từ trung tâm TP.HCM đến Vũng Tàu",
        paragraphs: [
          "Cổng thông tin du lịch Việt Nam giới thiệu Vũng Tàu cách TP.HCM khoảng 100 km. Từ khu vực trung tâm thành phố, bạn có thể dự trù khoảng 2–3 giờ di chuyển bằng ô tô; thời gian thực tế còn tùy điểm đón, giao thông và các điểm dừng.",
          "Vào cuối tuần hoặc dịp lễ, nên dự phòng thời gian đến khách sạn. Chọn địa chỉ đón trả cụ thể trên GoViet247 để xem quãng đường và thời gian dự kiến theo bản đồ."
        ]
      },
      {
        heading: "Giá thuê xe đi Vũng Tàu",
        paragraphs: [
          "Báo giá dựa trên quãng đường, loại xe, địa chỉ đón trả, ngày giờ và chiều đi. Với hành trình khứ hồi, thời gian chờ hoặc qua đêm cũng có thể ảnh hưởng đến giá.",
          "Nhấn Xem giá chuyến đi ở đầu trang, chọn địa chỉ chính xác và loại xe để so sánh báo giá trước khi xác nhận đặt chuyến."
        ]
      },
      {
        heading: "Chọn xe theo số người và hành lý",
        items: [
          "Xe 5 chỗ: thích hợp cho cặp đôi hoặc gia đình nhỏ mang ít hành lý.",
          "Xe 7 chỗ: phù hợp gia đình hoặc nhóm bạn cần thêm chỗ ngồi và không gian cho vali.",
          "Xe 16 chỗ: lựa chọn cho đoàn đông người, chuyến công ty hoặc nhóm du lịch. Trao đổi trước về số hành khách và hành lý."
        ]
      },
      {
        heading: "Lịch trình gợi ý khi đi Vũng Tàu",
        items: [
          "Đi trong ngày: xuất phát buổi sáng, ghé Bãi Sau, ăn trưa và dạo Bãi Trước rồi quay về TP.HCM. Nhập giờ về dự kiến khi chọn khứ hồi.",
          "Nghỉ dưỡng hai ngày: đặt chuyến đến khách sạn, chọn chiều về riêng nếu chưa biết giờ check-out hoặc chọn khứ hồi khi lịch đã chắc chắn.",
          "Đi cùng trẻ nhỏ hoặc người lớn tuổi: dự phòng các lần dừng nghỉ, chốt số vali và điểm gặp xe thuận tiện."
        ]
      }
    ],
    faqs: [
      { question: "Có đón tại nhà ở TP.HCM không?", answer: "Bạn có thể nhập địa chỉ nhà, khách sạn hoặc văn phòng. Nếu hẻm nhỏ không thuận tiện cho xe, hãy thống nhất điểm gặp với hỗ trợ." },
      { question: "Có thể trả khách tại Bãi Sau hoặc Bãi Trước không?", answer: "Có thể chọn địa chỉ cụ thể của khách sạn, nhà hàng hoặc điểm hẹn gần bãi biển để hệ thống tính giá theo đúng điểm trả." },
      { question: "Đi Vũng Tàu hai ngày một đêm nên đặt thế nào?", answer: "Nếu biết lịch về, chọn khứ hồi và nhập giờ quay về. Nếu chưa chốt lịch, có thể đặt một chiều rồi đặt chuyến về sau." },
      { question: "Có cần đặt cọc không?", answer: "GoViet247 áp dụng hình thức không đặt cọc, thanh toán sau khi hoàn thành chuyến. Bạn xem thông tin giá trước khi xác nhận." }
    ],
    links: [
      { path: "/vung-tau", label: "Xem thêm các tuyến xe đi Vũng Tàu" },
      { path: "/thue-xe-tu-quan-1-di-vung-tau", label: "Đón tại khu vực Quận 1 đi Vũng Tàu" },
      { path: "/xe-tu-nha-ga-t3-di-vung-tau", label: "Từ nhà ga T3 đi Vũng Tàu" }
    ],
    cta: "Chọn điểm đón, nơi trả tại Vũng Tàu và thời gian đi để xem giá cho chuyến của bạn."
  },
  "bien-hoa-di-bu-dop": {
    title: "Biên Hòa đi Bù Đốp: đặt xe riêng, xem giá theo chuyến",
    description: "Đặt xe riêng Biên Hòa đi Bù Đốp cùng GoViet247. Chọn điểm đón trả, xe 5/7/16 chỗ và lịch một chiều hoặc khứ hồi để xem giá theo hành trình của bạn.",
    h1: "Xe riêng Biên Hòa đi Bù Đốp",
    intro: [
      "Về thăm nhà ở Bù Đốp, đưa cả gia đình đi cùng hay đi làm việc rồi quay lại Biên Hòa trong ngày? Điều cần chốt trước là địa chỉ đến và giờ về, vì chuyến chỉ trả khách sẽ khác chuyến cần xe chờ. Nếu nhà người thân hoặc nơi làm việc khó tìm, hãy chuẩn bị ghim bản đồ và số điện thoại người đón để trao đổi trước chuyến đi.",
      "Trên GoViet247, bạn chọn địa chỉ đón tại Biên Hòa, địa chỉ trả ở Bù Đốp, ngày giờ và loại xe để xem báo giá. Với chuyến khứ hồi, nhập cả lịch quay về; nếu chưa biết giờ kết thúc công việc, hãy nhắn hỗ trợ trước khi chốt lịch thay vì mặc định xe sẽ chờ không giới hạn.",
    ],
    sections: [
      {
        heading: "Hành trình Biên Hòa → Bù Đốp cần chốt những gì?",
        paragraphs: [
          "Điểm đầu là địa chỉ bạn chọn ở Biên Hòa; điểm cuối là nhà riêng, nơi làm việc hoặc điểm hẹn cụ thể tại Bù Đốp. Chỉ nhập tên hai khu vực chưa đủ để xác định quãng đường và thời gian cho chuyến của bạn. Chọn đúng địa chỉ từ gợi ý trên trang đặt xe để hệ thống tính lộ trình bản đồ.",
          "Quãng đường và thời gian hiển thị sau khi chọn điểm đón trả là dự kiến. Khi có giờ hẹn làm việc hoặc cần về kịp một sự kiện gia đình, nên dự phòng thời gian đón khách, dừng nghỉ và tình trạng giao thông. Không lấy thời gian của một điểm đến ở trung tâm để áp dụng cho mọi địa chỉ tại Bù Đốp.",
        ],
        items: [
          "Một chiều: phù hợp khi về quê ở lại, có người đưa về hoặc chưa chốt ngày trở lại Biên Hòa.",
          "Khứ hồi: phù hợp khi đã có lịch đi và về; nhập giờ quay về dự kiến sau khi xe tới điểm đến.",
          "Có thêm điểm ghé: khai báo các điểm đến khi xem giá; nếu cần đón thêm người, trao đổi rõ địa chỉ và thứ tự đón với hỗ trợ.",
        ],
      },
      {
        heading: "Giá xe Biên Hòa đi Bù Đốp được tính thế nào?",
        paragraphs: [
          "GoViet247 không niêm yết một con số cố định trên trang này cho mọi chuyến Biên Hòa – Bù Đốp. Báo giá được tính theo loại xe và quãng đường của các địa chỉ bạn chọn. Lịch khứ hồi còn liên quan đến thời gian chờ hoặc qua đêm theo cấu hình giá áp dụng cho chuyến.",
          "Để so sánh phương án, giữ nguyên điểm đón trả và ngày giờ rồi lần lượt xem giá các loại xe. Nếu đổi địa chỉ trả, thêm điểm ghé hoặc đổi giờ về, hãy xem lại báo giá trước khi xác nhận. Với yêu cầu ngoài hành trình đã nhập, nhắn hỗ trợ để làm rõ chi phí và khả năng phục vụ.",
        ],
      },
      {
        heading: "Hẹn đón ở Biên Hòa, trả đúng điểm tại Bù Đốp",
        items: [
          "Đón tại nhà: ghi số nhà, tên đường và ghim bản đồ. Nếu hẻm khó quay đầu hoặc không phù hợp loại xe đã chọn, thống nhất điểm gặp dễ tiếp cận gần đó.",
          "Đón sau giờ làm ở Biên Hòa: ghi rõ cổng cơ quan hoặc nơi làm việc, giờ có thể ra xe và số điện thoại liên hệ; tránh chỉ ghi tên một khu vực rộng.",
          "Trả tại nhà người thân ở Bù Đốp: gửi vị trí chính xác và hướng dẫn đoạn đường cuối nếu cần, nhất là khi địa chỉ chưa được bản đồ nhận diện rõ.",
          "Trả tại nơi hẹn công việc: xác nhận cổng vào hoặc điểm gặp với người tiếp đón. Nếu còn đi thêm nơi khác, đưa các điểm đó vào kế hoạch trước khi đặt.",
        ],
      },
      {
        heading: "Chọn xe theo người đi và hành lý",
        paragraphs: [
          "Trang đặt xe có lựa chọn xe 5, 7 và 16 chỗ. Ngoài số người, hãy tính cả vali, đồ mang về quê và nhu cầu lên xuống xe của người lớn tuổi. Tên loại xe không có nghĩa mọi chỗ ngồi và toàn bộ hành lý của nhóm đều phù hợp; nếu mang nhiều đồ, hãy nhắn hỗ trợ để chọn xe trước khi đặt.",
          "Gia đình về thăm người thân nên chốt số người và đồ mang theo cho cả chiều về. Nhóm đi công việc nên thống nhất người đại diện liên hệ và lịch ghé từng nơi. Với người lớn tuổi hoặc trẻ nhỏ đi cùng, trao đổi nhu cầu dừng nghỉ trước chuyến để sắp xếp lịch phù hợp.",
        ],
      },
      {
        heading: "GoViet247 giúp bạn chuẩn bị chuyến đi ra sao?",
        items: [
          "Đặt xe riêng theo địa chỉ đón trả bạn chọn, thuận tiện khi điểm đến là nhà người thân hoặc nơi làm việc cụ thể tại Bù Đốp.",
          "Xem quãng đường dự kiến và báo giá trên trang đặt xe trước khi xác nhận, thay vì tự ước lượng từ tên tuyến.",
          "Chọn một chiều hoặc khứ hồi và loại xe trong cùng quy trình đặt chuyến.",
          "Có nút nhắn Zalo hỗ trợ ngay trên trang để trao đổi về điểm đón khó tìm, hành lý hoặc lịch về chưa chắc chắn.",
        ],
      },
    ],
    faqs: [
      {
        question: "Đi từ Biên Hòa tới Bù Đốp mất bao lâu?",
        answer: "Bạn cần chọn địa chỉ đón và trả cụ thể để xem thời gian dự kiến theo bản đồ trên trang đặt xe. Thời gian thực tế còn phụ thuộc giao thông và các lần dừng. Nếu có giờ hẹn ở Bù Đốp, hãy dự phòng thêm thời gian và trao đổi lịch trước chuyến.",
      },
      {
        question: "Về thăm nhà ở Bù Đốp nhưng chưa biết ngày về thì đặt thế nào?",
        answer: "Bạn có thể chọn chuyến một chiều Biên Hòa → Bù Đốp cho lịch đã chắc chắn. Khi có kế hoạch về, xem giá và đặt hành trình chiều ngược lại. Không nên chọn một giờ về tạm chỉ để lấy báo giá khứ hồi nếu lịch thực tế chưa rõ.",
      },
      {
        question: "Đi làm việc ở Bù Đốp rồi quay về trong ngày có cần nhập giờ về không?",
        answer: "Có. Với lựa chọn khứ hồi, hệ thống cần ngày giờ quay về để tính chuyến và thời gian chờ. Nếu cuộc hẹn có thể kéo dài, hãy trao đổi với hỗ trợ về lịch dự kiến và cách xử lý khi thay đổi giờ trước khi xác nhận.",
      },
      {
        question: "Nhà người thân ở Bù Đốp không hiện đúng trên bản đồ thì sao?",
        answer: "Nhờ người thân gửi ghim vị trí và mô tả đường vào, rồi nhắn hỗ trợ để xác nhận điểm trả. Không chọn một địa chỉ gần đó như thể đó là điểm cuối nếu xe còn phải đi thêm, vì quãng đường và giá có thể khác.",
      },
      {
        question: "Có thể đón người nhà ở hai địa chỉ tại Biên Hòa không?",
        answer: "Hãy gửi cả hai địa chỉ, số người tại mỗi điểm và giờ muốn khởi hành cho hỗ trợ để kiểm tra phương án. Cần chốt thứ tự đón và giá của hành trình có thêm điểm, tránh hiểu báo giá một điểm đón đã bao gồm mọi lần ghé.",
      },
    ],
    links: [
      { path: "/bien-hoa-di-bu-gia-map", label: "Biên Hòa đi Bù Gia Mập — nếu đây mới là điểm đến của bạn" },
      { path: "/thue-xe-di-tinh", label: "Thông tin thuê xe đi tỉnh" },
      { path: "/xe-7-cho", label: "Tìm hiểu xe 7 chỗ cho chuyến gia đình" },
    ],
    cta: "Chốt điểm đón ở Biên Hòa và địa chỉ đến tại Bù Đốp, chọn ngày giờ cùng loại xe để xem báo giá cho chuyến của bạn.",
  },
  "thue-xe-di-benh-vien-shing-mark": routeEditorial({
    title: "Thuê xe đi Bệnh viện Shing Mark: chủ động giờ khám", description: "Đặt xe riêng từ TP.HCM đi Bệnh viện Đại học Y Dược Shing Mark. Chọn giờ hẹn khám, điểm đón và lịch về để xem giá theo chuyến.", h1: "Xe riêng đi Bệnh viện Shing Mark",
    intro: ["Đi khám, tái khám hoặc đưa người thân đến Bệnh viện Shing Mark cần chủ động giờ có mặt hơn là chỉ chọn tên điểm đến. Hãy chốt giờ hẹn, số người đi cùng và người liên hệ tại bệnh viện trước khi đặt xe.", "Nếu khám trong ngày, chỉ chọn khứ hồi khi đã có giờ kết thúc dự kiến. Trường hợp bác sĩ chưa hẹn giờ xong hoặc có thể chờ lâu, nhắn hỗ trợ để trao đổi lịch xe phù hợp."],
    trip:{heading:"Chuẩn bị cho chuyến đi khám", paragraphs:["Nhập địa chỉ đón chính xác ở TP.HCM và chọn bệnh viện từ bản đồ để hệ thống tính quãng đường. Nên đến sớm hơn giờ hẹn, đặc biệt khi đi cùng người lớn tuổi hoặc cần làm thủ tục."], items:["Ghi rõ cổng hoặc khu đón trả mong muốn nếu đã được bệnh viện hướng dẫn.","Mang theo giấy hẹn, giấy tờ khám và thuốc cần dùng; không để các việc này đến lúc xe đã tới mới chuẩn bị."]},
    price:"Giá phụ thuộc địa chỉ đón, thời gian, loại xe và lựa chọn một chiều hoặc khứ hồi. Trang này không niêm yết một giá cố định cho mọi chuyến đi bệnh viện.", places:["Đón tại nhà, chung cư, khách sạn hoặc văn phòng ở TP.HCM.","Trả tại điểm hẹn có thể tiếp cận được quanh Bệnh viện Shing Mark; xác nhận lại với người nhà nếu cần."], useCases:["Phù hợp bệnh nhân tái khám, người nhà đưa đón và khách cần đi viện theo giờ hẹn."],
    faqs:[{question:"Nên đặt xe trước giờ khám bao lâu?",answer:"Chọn giờ đón có dự phòng cho di chuyển và thủ tục. Thời gian cụ thể hiển thị theo địa chỉ thực tế trên trang đặt xe."},{question:"Khám xong chưa biết giờ về thì sao?",answer:"Đặt một chiều hoặc trao đổi với hỗ trợ về thời gian dự kiến; không mặc định xe chờ không giới hạn."},{question:"Có thể đi cùng người nhà không?",answer:"Có, hãy chọn xe dựa trên số người và hành lý, đồng thời ghi rõ nhu cầu hỗ trợ khi đặt."}], links:[{path:"/thue-xe-di-tinh",label:"Thuê xe đi tỉnh"},{path:"/xe-7-cho",label:"Xe 7 chỗ cho gia đình"},{path:"/thue-xe-san-bay-tan-son-nhat-di-trang-bom",label:"Xe đi Đồng Nai"}], cta:"Nhập giờ hẹn khám, địa chỉ đón và điểm trả để xem giá chuyến đi bệnh viện."}),
  "xe-tu-dai-hoc-ton-duc-thang-di-vung-tau": routeEditorial({
    title:"Xe Đại học Tôn Đức Thắng đi Vũng Tàu: chủ động lịch đoàn",description:"Đặt xe riêng từ Đại học Tôn Đức Thắng đi Vũng Tàu cho nhóm bạn, sinh viên và giảng viên. Chọn điểm tập trung, xe và lịch về để xem giá.",h1:"Xe từ Đại học Tôn Đức Thắng đi Vũng Tàu",intro:["Chuyến đi Vũng Tàu từ Đại học Tôn Đức Thắng thường cần chốt đúng điểm tập trung, số người và hành lý trước khi cả nhóm xuất phát. Một người đại diện nên giữ liên lạc và gửi vị trí đón rõ ràng.","Nếu đi hoạt động ngoại khóa hoặc du lịch trong ngày, lịch về cần được thống nhất trước để tính chuyến khứ hồi chính xác."],trip:{heading:"Đi theo nhóm từ trường đến Vũng Tàu",paragraphs:["Điểm đón có thể là khu vực trường hoặc một điểm gặp đã thống nhất. Điểm trả cần ghi cụ thể: khách sạn, bãi biển, nhà hàng hay địa chỉ tại Vũng Tàu."],items:["Chọn xe theo tổng số người, vali và dụng cụ mang theo.","Ghi các điểm ghé trong lịch trình trước khi xem giá."]},price:"Poster giá Sài Gòn ↔ Vũng Tàu ghi 700.000đ xe 5 chỗ và 790.000đ xe 7 chỗ một chiều. Đại học Tôn Đức Thắng là điểm đón cụ thể nên cần xem báo giá thực tế, không coi đây là giá cố định.",places:["Đón tại điểm tập trung gần trường theo vị trí có thể dừng xe.","Trả tại khách sạn, homestay hoặc địa điểm hoạt động ở Vũng Tàu."],useCases:["Phù hợp nhóm bạn cuối tuần, giảng viên, câu lạc bộ và chương trình ngoại khóa."],faqs:[{question:"Có thể đón cả nhóm ở nhiều điểm không?",answer:"Có thể trao đổi các điểm đón và thứ tự đón trước khi xác nhận; báo giá một điểm không tự bao gồm điểm ghé thêm."},{question:"Đi trong ngày có cần giờ về?",answer:"Có. Khứ hồi cần ngày giờ quay về để hệ thống tính chuyến."},{question:"Chọn xe nào cho nhiều hành lý?",answer:"Cân nhắc cả hành lý ngoài số người và nhắn hỗ trợ khi mang đồ cồng kềnh."}],links:[{path:"/thue-xe-tu-quan-1-di-vung-tau",label:"Xe Quận 1 đi Vũng Tàu"},{path:"/vung-tau",label:"Các tuyến xe đi Vũng Tàu"},{path:"/xe-16-cho",label:"Xe 16 chỗ"}],cta:"Chốt điểm tập trung, số người và lịch về để xem giá xe đi Vũng Tàu."}),
  "bien-hoa-di-bu-gia-map": routeEditorial({title:"Biên Hòa đi Bù Gia Mập: xe riêng theo lịch của bạn",description:"Đặt xe riêng Biên Hòa đi Bù Gia Mập. Chọn địa chỉ đón trả, loại xe và chuyến một chiều hoặc khứ hồi để xem giá theo hành trình.",h1:"Xe riêng Biên Hòa đi Bù Gia Mập",intro:["Đi Bù Gia Mập để về nhà, làm việc hay thăm người thân cần xác định đúng địa chỉ cuối vì khu vực đến có thể xa trung tâm. Chuẩn bị ghim vị trí và số điện thoại người đón.","Nếu quay lại Biên Hòa cùng ngày, hãy nhập giờ về thực tế thay vì ước lượng xe chờ."],trip:{heading:"Chốt lộ trình trước khi xuất phát",paragraphs:["Trang đặt xe tính quãng đường từ địa chỉ đón thực tế tại Biên Hòa đến điểm trả bạn chọn tại Bù Gia Mập."],items:["Ghi điểm hẹn dễ dừng xe nếu nhà trong hẻm hoặc đường vào khó tìm.","Khai báo điểm ghé và hành lý trước khi xem giá."]},price:"Chưa có bảng giá xác thực riêng cho tuyến này. Giá được tính theo địa chỉ, loại xe, chiều đi và lịch quay về nếu có.",places:["Đón tại nhà hoặc nơi làm việc ở Biên Hòa.","Trả tại nhà người thân, nơi công tác hoặc điểm hẹn cụ thể tại Bù Gia Mập."],useCases:["Phù hợp về quê, công tác và chuyến đi gia đình."],faqs:[{question:"Có thể đặt khứ hồi không?",answer:"Có, khi đã biết ngày giờ quay về."},{question:"Đường vào nhà khó tìm?",answer:"Gửi ghim vị trí và hướng dẫn đoạn cuối cho hỗ trợ."},{question:"Giá có cố định không?",answer:"Không, xem giá sau khi nhập địa chỉ và lịch đi."}],links:[{path:"/bien-hoa-di-bu-dop",label:"Biên Hòa đi Bù Đốp"},{path:"/thue-xe-di-tinh",label:"Thuê xe đi tỉnh"},{path:"/xe-7-cho",label:"Xe 7 chỗ"}],cta:"Nhập địa chỉ Biên Hòa và Bù Gia Mập để xem giá chuyến đi."}),
  "thue-xe-phuong-phu-nhuan-di-vung-tau": routeEditorial({title:"Thuê xe Phú Nhuận đi Vũng Tàu: đón tận điểm hẹn",description:"Xe riêng từ phường Phú Nhuận đi Vũng Tàu cho gia đình, khách sạn và văn phòng. Xem giá theo điểm đón, lịch đi và loại xe.",h1:"Thuê xe phường Phú Nhuận đi Vũng Tàu",intro:["Từ Phú Nhuận đi Vũng Tàu, điểm đón thường là nhà, khách sạn hoặc văn phòng. Ghi đúng địa chỉ và giờ xuất phát để cả nhóm không phải đổi điểm hẹn vào phút cuối.","Nếu đến resort hoặc khách sạn, nhập tên và vị trí chính xác thay vì chỉ chọn Vũng Tàu."],trip:{heading:"Đi biển hay đi công tác từ Phú Nhuận",paragraphs:["Chuyến một chiều phù hợp khi có lịch ở lại; khứ hồi cần giờ quay về. Thêm điểm đón bạn bè hoặc điểm trả khác cần được đưa vào hành trình."],items:["Chọn xe theo người và vali.","Chốt cổng đón nếu điểm hẹn là tòa nhà hoặc khách sạn."]},price:"Bảng giá Sài Gòn ↔ Vũng Tàu một chiều tham khảo: xe 5 chỗ 700.000đ, xe 7 chỗ 790.000đ. Giá thực tế thay đổi theo điểm đón/trả, nên xem báo giá trước khi xác nhận.",places:["Đón tại nhà, văn phòng hoặc khách sạn ở Phú Nhuận.","Trả tại Bãi Sau, Bãi Trước, khách sạn hoặc địa chỉ cụ thể."],useCases:["Phù hợp cuối tuần, đón khách, công tác và nghỉ biển."],faqs:[{question:"Có đón tại sân bay gần Phú Nhuận không?",answer:"Hãy nhập đúng điểm đón hoặc chọn trang sân bay để xem báo giá theo hành trình."},{question:"Giá 700.000đ áp dụng mọi địa chỉ?",answer:"Không. Đây là giá tham khảo Sài Gòn ↔ Vũng Tàu; điểm đón/trả cụ thể quyết định giá hiển thị."},{question:"Có thể về muộn không?",answer:"Khứ hồi cần giờ về; trao đổi trước nếu lịch thay đổi."}],links:[{path:"/thue-xe-tu-quan-1-di-vung-tau",label:"Xe Quận 1 đi Vũng Tàu"},{path:"/xe-tu-nha-ga-t3-di-vung-tau",label:"Xe nhà ga T3 đi Vũng Tàu"},{path:"/vung-tau",label:"Xe đi Vũng Tàu"}],cta:"Nhập điểm đón ở Phú Nhuận và nơi trả tại Vũng Tàu để xem giá."}),
  "xe-di-an-giang-tu-long-an": routeEditorial({title:"Xe Long An đi An Giang: chọn đúng điểm đến",description:"Đặt xe riêng Long An đi An Giang cho chuyến về quê, công tác hoặc đi lễ. Chọn Long Xuyên, Châu Đốc hay địa chỉ cụ thể để xem giá.",h1:"Xe đi An Giang từ Long An",intro:["An Giang là cả một tỉnh nên giá và thời gian sẽ khác giữa Long Xuyên, Châu Đốc, Tân Châu hay một địa chỉ ở huyện. Hãy chọn đúng điểm cuối thay vì chỉ nhập “An Giang”.","Nếu đi lễ hoặc về quê vào ngày đông khách, chốt giờ đón và số người sớm để kiểm tra phương án xe."],trip:{heading:"Một tuyến, nhiều điểm đến",paragraphs:["Địa chỉ đón ở Long An và điểm trả cụ thể tại An Giang là dữ liệu cần thiết để hệ thống tính chuyến."],items:["Ghi rõ nơi ghé nếu cần thăm nhiều nhà.","Chọn khứ hồi khi lịch trở lại Long An đã chắc chắn."]},price:"Không có giá cố định Long An → An Giang vì điểm đến trong tỉnh khác nhau. Xem giá sau khi nhập địa chỉ, loại xe và thời gian.",places:["Đón tại nhà, công ty hoặc điểm hẹn ở Long An.","Trả tại Long Xuyên, Châu Đốc, Tân Châu hoặc địa chỉ được chọn trên bản đồ."],useCases:["Phù hợp về quê, công tác, đi lễ và thăm người thân."],faqs:[{question:"Đi Châu Đốc có cùng giá đi Long Xuyên không?",answer:"Không thể mặc định như vậy; hãy chọn đúng điểm trả."},{question:"Có ghé nhiều điểm không?",answer:"Khai báo các điểm ghé trước khi xác nhận."},{question:"Khi nào cần đặt khứ hồi?",answer:"Khi đã có lịch quay lại Long An."}],links:[{path:"/an-giang",label:"Xe đi An Giang"},{path:"/thue-xe-di-tinh",label:"Thuê xe đi tỉnh"},{path:"/thue-xe-tu-cu-chi-di-hong-ngu-dong-thap",label:"Xe đi Hồng Ngự"}],cta:"Chọn chính xác địa chỉ tại An Giang để xem báo giá."}),
  "xe-di-lan-rung-resort-phuoc-hai": routeEditorial({title:"Xe đi Lan Rừng Resort Phước Hải: đón trả theo giờ nhận phòng",description:"Đặt xe riêng TP.HCM đi Lan Rừng Resort Phước Hải. Chọn điểm đón, giờ nhận phòng và chuyến khứ hồi để xem giá.",h1:"Xe riêng đi Lan Rừng Resort Phước Hải",intro:["Đi resort thuận tiện nhất khi giờ xe đến khớp giờ nhận phòng hoặc lịch hoạt động của nhóm. Gửi đúng vị trí resort, số người và hành lý để chọn xe.","Nếu về trong ngày hoặc check-out muộn, ghi giờ về thực tế; không nên mặc định xe sẽ chờ trong thời gian nghỉ dưỡng."],trip:{heading:"Đi Phước Hải theo lịch resort",paragraphs:["Điểm đón tại TP.HCM có thể là nhà, khách sạn hoặc văn phòng. Điểm trả cần là Lan Rừng Resort Phước Hải, không chỉ tên khu vực Phước Hải."],items:["Tính cả vali, xe đẩy trẻ em hoặc đồ đi biển.","Chốt giờ đón theo check-in/check-out." ]},price:"Chưa có bảng giá xác thực riêng tới Lan Rừng Resort. Báo giá thay đổi theo điểm đón, xe và lịch một chiều hoặc khứ hồi.",places:["Đón tại nhà, khách sạn hoặc văn phòng TP.HCM.","Trả tại sảnh resort hoặc điểm hẹn phù hợp với quy định đón trả."],useCases:["Phù hợp nghỉ dưỡng gia đình, nhóm bạn và chuyến cuối tuần."],faqs:[{question:"Có đón sớm để kịp check-in không?",answer:"Hãy chọn giờ đón phù hợp lịch của bạn."},{question:"Xe có chờ khi nghỉ tại resort không?",answer:"Cần trao đổi lịch khứ hồi hoặc thời gian chờ trước."},{question:"Mang nhiều đồ biển chọn xe nào?",answer:"Chọn xe theo số người lẫn hành lý; nhắn hỗ trợ khi có đồ cồng kềnh."}],links:[{path:"/xe-dua-don-resort-long-hai",label:"Xe đưa đón resort Long Hải"},{path:"/dat-xe-di-carmelina-beach-resort",label:"Xe đi Carmelina Beach Resort"},{path:"/ho-tram",label:"Xe đi Hồ Tràm"}],cta:"Nhập điểm đón và giờ nhận phòng để xem giá đi Lan Rừng Resort."}),
  "thue-xe-tu-cu-chi-di-hong-ngu-dong-thap": routeEditorial({title:"Thuê xe Củ Chi đi Hồng Ngự: chốt đúng điểm trả",description:"Xe riêng Củ Chi đi Hồng Ngự, Đồng Tháp cho về quê và công tác. Nhập địa chỉ đón trả, xe và lịch về để xem giá theo chuyến.",h1:"Thuê xe Củ Chi đi Hồng Ngự Đồng Tháp",intro:["Tuyến Củ Chi – Hồng Ngự phù hợp khi cần đi thẳng đến nhà người thân, cơ quan hay điểm hẹn tại Hồng Ngự. Chuẩn bị ghim vị trí vì điểm trả có thể ngoài khu trung tâm.","Nếu đón thêm người tại Củ Chi hoặc ghé dọc đường, đưa các điểm đó vào kế hoạch trước khi chốt."],trip:{heading:"Đi Đồng Tháp từ Củ Chi",paragraphs:["Hệ thống cần địa chỉ cụ thể để tính hành trình; tên thành phố chỉ là điểm tham khảo."],items:["Chọn chiều đi hoặc khứ hồi theo lịch thực tế.","Ghi số điện thoại người đón tại Hồng Ngự nếu địa chỉ khó tìm."]},price:"Chưa có giá niêm yết đúng tuyến Củ Chi – Hồng Ngự. Giá được tính theo địa chỉ, loại xe, điểm ghé và thời gian.",places:["Đón tại nhà, khu dân cư hoặc nơi làm việc ở Củ Chi.","Trả tại TP Hồng Ngự hoặc địa chỉ cụ thể ở Đồng Tháp."],useCases:["Phù hợp về quê, thăm người thân và công tác."],faqs:[{question:"Có thể chở nhiều hành lý không?",answer:"Chọn xe phù hợp với số người và hành lý, trao đổi trước nếu mang đồ cồng kềnh."},{question:"Đi nhiều điểm tại Hồng Ngự?",answer:"Khai báo các điểm ghé để báo giá đúng."},{question:"Giá có cố định theo thành phố không?",answer:"Không, địa chỉ cuối cùng quyết định quãng đường thực tế."}],links:[{path:"/dong-thap",label:"Xe đi Đồng Tháp"},{path:"/xe-di-an-giang-tu-long-an",label:"Xe Long An đi An Giang"},{path:"/thue-xe-di-tinh",label:"Thuê xe đi tỉnh"}],cta:"Nhập địa chỉ tại Củ Chi và Hồng Ngự để xem giá chuyến đi."}),
  "xe-tu-san-bay-cam-ranh-di-doc-let": routeEditorial({title:"Xe sân bay Cam Ranh đi Dốc Lết: đón theo giờ hạ cánh",description:"Đặt xe riêng từ sân bay Cam Ranh đi Dốc Lết. Nhập giờ bay, số chuyến và nơi lưu trú để xem giá theo hành trình.",h1:"Xe từ sân bay Cam Ranh đi Dốc Lết",intro:["Sau chuyến bay, thông tin quan trọng nhất là giờ hạ cánh thực tế, số hành khách và hành lý. Gửi số chuyến bay khi đặt để việc phối hợp đón dễ hơn.","Dốc Lết có nhiều khách sạn và khu lưu trú; hãy chọn đúng địa chỉ thay vì chỉ chọn tên bãi biển."],trip:{heading:"Từ cửa ra sân bay đến nơi lưu trú",paragraphs:["Chọn điểm gặp phù hợp tại sân bay và địa chỉ khách sạn/resort ở Dốc Lết. Dự phòng thời gian lấy hành lý trước giờ xe đón."],items:["Ghi số người, vali và đồ thể thao nếu có.","Cập nhật hỗ trợ nếu giờ bay thay đổi."]},price:"Chưa có bảng giá xác thực riêng sân bay Cam Ranh – Dốc Lết. Giá hiển thị theo điểm trả, giờ đón và loại xe.",places:["Đón tại khu vực được hẹn ở sân bay Cam Ranh.","Trả tại khách sạn, resort hoặc địa chỉ cụ thể tại Dốc Lết."],useCases:["Phù hợp khách bay đến nghỉ biển, gia đình và nhóm có hành lý."],faqs:[{question:"Máy bay trễ thì sao?",answer:"Thông báo hỗ trợ sớm kèm số chuyến bay để điều phối."},{question:"Có cần ghi tên khách sạn?",answer:"Có, tên và ghim vị trí giúp tính lộ trình đúng."},{question:"Đi chung đoàn chọn xe thế nào?",answer:"Dựa trên số người và hành lý, không chỉ số ghế."}],links:[{path:"/nha-trang",label:"Xe đi Nha Trang"},{path:"/xe-dua-don-san-bay",label:"Xe đưa đón sân bay"},{path:"/xe-7-cho",label:"Xe 7 chỗ"}],cta:"Nhập giờ hạ cánh và địa chỉ Dốc Lết để xem giá."}),
  "don-san-bay-tan-son-nhat-di-ben-tre": routeEditorial({title:"Đón sân bay Tân Sơn Nhất đi Bến Tre: theo giờ bay",description:"Đặt xe riêng đón từ sân bay Tân Sơn Nhất đi Bến Tre. Nhập giờ hạ cánh, hành lý và địa chỉ trả để xem giá.",h1:"Xe đón sân bay Tân Sơn Nhất đi Bến Tre",intro:["Chuyến sân bay đi Bến Tre nên có số chuyến bay, giờ hạ cánh và số hành lý để sắp xếp điểm gặp. Đừng chỉ chọn “Bến Tre” nếu bạn cần về một huyện hoặc địa chỉ cụ thể.","Nếu đón người thân lần đầu về nước, thống nhất số điện thoại hoặc điểm nhận diện tại sân bay trước chuyến."],trip:{heading:"Đón khách sau khi hạ cánh",paragraphs:["Dự phòng thời gian lấy hành lý và di chuyển ra điểm gặp. Chọn đúng địa chỉ ở Bến Tre để xem quãng đường và giá."],items:["Gửi số chuyến bay khi đặt.","Chọn xe theo số người và vali."]},price:"Poster Sài Gòn ↔ Bến Tre một chiều ghi 640.000đ xe 5 chỗ, 720.000đ xe 7 chỗ. Điểm đón sân bay có thể khác, nên đây chỉ là mức tham khảo; xem giá thực tế trước khi đặt.",places:["Đón tại điểm hẹn sân bay Tân Sơn Nhất.","Trả tại nhà, khách sạn hoặc địa chỉ cụ thể ở Bến Tre."],useCases:["Phù hợp khách vừa hạ cánh, về quê và đi công tác."],faqs:[{question:"Có theo dõi giờ bay không?",answer:"Gửi số chuyến bay và báo hỗ trợ khi có thay đổi."},{question:"Giá poster có áp dụng sân bay?",answer:"Không mặc định; đó là giá tham khảo Sài Gòn ↔ Bến Tre."},{question:"Có ghé Mỹ Tho không?",answer:"Hãy thêm điểm ghé vào hành trình để báo giá đúng."}],links:[{path:"/ben-tre",label:"Xe đi Bến Tre"},{path:"/thue-xe-tu-san-bay-tan-son-nhat-di-can-tho",label:"Xe sân bay đi Cần Thơ"},{path:"/xe-dua-don-san-bay",label:"Xe đưa đón sân bay"}],cta:"Nhập giờ bay và địa chỉ Bến Tre để xem giá chuyến đón sân bay."}),
  "thue-xe-san-bay-tan-son-nhat-di-trang-bom": routeEditorial({title:"Xe sân bay Tân Sơn Nhất đi Trảng Bom: theo giờ bay",description:"Đặt xe riêng từ sân bay Tân Sơn Nhất đi Trảng Bom cho về nhà, công tác và chuyên gia. Nhập giờ hạ cánh để xem giá.",h1:"Thuê xe sân bay Tân Sơn Nhất đi Trảng Bom",intro:["Từ sân bay đi Trảng Bom, điểm trả có thể là nhà riêng, khách sạn hay khu công nghiệp. Chọn địa chỉ chính xác và ghi giờ hạ cánh để điều phối chuyến.","Nếu đi công tác, nên ghi cổng công ty hoặc khu công nghiệp thay vì chỉ nhập tên Trảng Bom."],trip:{heading:"Đón sân bay, trả đúng địa chỉ",paragraphs:["Dự phòng thời gian lấy hành lý trước khi hẹn xe. Hệ thống tính giá theo điểm đón, điểm trả và loại xe."],items:["Gửi số chuyến bay nếu có.","Chọn xe theo hành khách và hành lý."]},price:"Chưa có bảng giá xác thực riêng sân bay – Trảng Bom. Xem báo giá theo địa chỉ và giờ đón thực tế.",places:["Đón ở điểm gặp sân bay.","Trả tại nhà, công ty hoặc khách sạn ở Trảng Bom."],useCases:["Phù hợp chuyên gia, khách công tác và người về thăm gia đình."],faqs:[{question:"Trễ chuyến bay thì sao?",answer:"Báo hỗ trợ sớm kèm số chuyến bay."},{question:"Có đón nhiều người?",answer:"Chọn xe theo số người và vali."},{question:"Công ty khó tìm?",answer:"Gửi ghim vị trí và cổng vào."}],links:[{path:"/thue-xe-di-benh-vien-shing-mark",label:"Xe đi Bệnh viện Shing Mark"},{path:"/xe-dua-don-san-bay",label:"Xe đưa đón sân bay"},{path:"/dong-nai",label:"Xe đi Đồng Nai"}],cta:"Nhập giờ hạ cánh và địa chỉ Trảng Bom để xem giá."}),
  "di-an-di-dong-xoai": routeEditorial({title:"Xe Dĩ An đi Đồng Xoài: báo giá theo địa chỉ",description:"Đặt xe riêng Dĩ An đi Đồng Xoài cho về quê hoặc công tác. Chọn điểm đón trả, loại xe và lịch về để xem giá.",h1:"Xe riêng Dĩ An đi Đồng Xoài",intro:["Dĩ An đi Đồng Xoài phù hợp cho chuyến về nhà, gặp đối tác hoặc đi việc trong ngày. Địa chỉ cụ thể ở Đồng Xoài giúp hệ thống tính hành trình đúng hơn.","Nếu cần quay lại Dĩ An, chốt giờ về và điểm hẹn trước khi chọn khứ hồi."],trip:{heading:"Chủ động giờ đi và điểm trả",paragraphs:["Nhập đúng nhà, văn phòng hoặc địa điểm hẹn ở hai đầu chuyến. Có điểm ghé cần được đưa vào hành trình."],items:["Chọn xe theo số người và hành lý.","Dự phòng thời gian nếu có giờ hẹn quan trọng."]},price:"Không có giá cố định cho mọi địa chỉ Dĩ An – Đồng Xoài; báo giá thay đổi theo hành trình và loại xe.",places:["Đón tại nhà, chung cư hoặc công ty ở Dĩ An.","Trả tại nhà người thân, cơ quan hoặc điểm hẹn ở Đồng Xoài."],useCases:["Phù hợp công tác, về quê và thăm người thân."],faqs:[{question:"Có đi về trong ngày không?",answer:"Có thể chọn khứ hồi khi đã biết giờ về."},{question:"Đi nhiều điểm?",answer:"Khai báo điểm ghé để xem giá đúng."},{question:"Giá trước khi đặt?",answer:"Nhập địa chỉ và lịch đi để xem giá."}],links:[{path:"/bien-hoa-di-bu-gia-map",label:"Xe Biên Hòa đi Bù Gia Mập"},{path:"/thue-xe-di-tinh",label:"Thuê xe đi tỉnh"},{path:"/xe-7-cho",label:"Xe 7 chỗ"}],cta:"Nhập địa chỉ Dĩ An và Đồng Xoài để xem giá."}),
  "dat-xe-di-carmelina-beach-resort": routeEditorial({title:"Xe đi Carmelina Beach Resort: theo lịch nhận phòng",description:"Đặt xe riêng TP.HCM đi Carmelina Beach Resort. Chọn điểm đón, giờ nhận phòng và xe phù hợp để xem giá.",h1:"Đặt xe đi Carmelina Beach Resort",intro:["Carmelina Beach Resort phù hợp chuyến nghỉ ngắn ngày nên giờ xe đến cần khớp check-in của bạn. Chọn đúng vị trí resort và tính cả hành lý, đồ biển hoặc trẻ nhỏ.","Nếu đặt khứ hồi, ghi giờ check-out hoặc giờ hẹn về thay vì để lịch chờ mở."],trip:{heading:"Đi resort theo lịch của gia đình",paragraphs:["Nhập địa chỉ đón ở TP.HCM và điểm trả đúng tại resort để xem quãng đường, thời gian và giá."],items:["Chốt giờ đón theo lịch nhận phòng.","Chọn xe theo người và hành lý."]},price:"Chưa có bảng giá xác thực riêng tới Carmelina Beach Resort. Giá phụ thuộc điểm đón, loại xe và lịch một chiều/khứ hồi.",places:["Đón tại nhà, khách sạn hoặc văn phòng TP.HCM.","Trả tại resort hoặc điểm hẹn được xác nhận."],useCases:["Phù hợp gia đình, nhóm bạn và nghỉ dưỡng cuối tuần."],faqs:[{question:"Xe có chờ ở resort?",answer:"Cần chốt lịch khứ hồi hoặc trao đổi thời gian chờ trước."},{question:"Mang xe đẩy trẻ em?",answer:"Ghi rõ khi đặt để chọn xe."},{question:"Có đi nhiều resort?",answer:"Thêm các điểm ghé để báo giá đúng."}],links:[{path:"/xe-di-lan-rung-resort-phuoc-hai",label:"Xe đi Lan Rừng Resort"},{path:"/xe-dua-don-resort-long-hai",label:"Xe resort Long Hải"},{path:"/ho-tram",label:"Xe đi Hồ Tràm"}],cta:"Chọn giờ nhận phòng và điểm đón để xem giá xe đi Carmelina."}),
  "long-thanh-di-vung-tau": routeEditorial({title:"Xe Long Thành đi Vũng Tàu: từ nhà, sân bay hay khu công nghiệp",description:"Đặt xe riêng Long Thành đi Vũng Tàu. Chọn điểm đón cụ thể, địa chỉ trả và xe để xem giá theo hành trình.",h1:"Xe Long Thành đi Vũng Tàu",intro:["Long Thành có điểm đón ở nhà, khu công nghiệp và khu vực sân bay; mỗi địa chỉ cho quãng đường khác nhau. Chọn đúng nơi xe đón thay vì dùng tên khu vực chung.","Vũng Tàu cũng cần địa chỉ cuối: khách sạn, Bãi Sau, Bãi Trước hoặc nơi làm việc."],trip:{heading:"Tuyến ngắn, điểm đón trả vẫn quyết định giá",paragraphs:["Nhập điểm đón, điểm trả và giờ đi để hệ thống tính chuyến thực tế."],items:["Chọn khứ hồi nếu đã có lịch về.","Ghi rõ cổng công ty hoặc khu vực đón sân bay nếu cần."]},price:"Chưa có bảng giá riêng Long Thành – Vũng Tàu. Giá Sài Gòn ↔ Vũng Tàu không phải giá cố định cho tuyến này.",places:["Đón tại nhà, khu công nghiệp hoặc điểm hẹn Long Thành.","Trả tại khách sạn, bãi biển hoặc địa chỉ Vũng Tàu."],useCases:["Phù hợp công tác, chuyên gia và nghỉ biển."],faqs:[{question:"Đón gần sân bay Long Thành?",answer:"Nhập đúng điểm đón hoặc trao đổi vị trí cụ thể."},{question:"Đi trong ngày?",answer:"Chọn khứ hồi và giờ về."},{question:"Giá Sài Gòn có áp dụng?",answer:"Không, hãy xem báo giá Long Thành thực tế."}],links:[{path:"/thue-xe-tu-quan-1-di-vung-tau",label:"Xe Quận 1 đi Vũng Tàu"},{path:"/vung-tau",label:"Xe đi Vũng Tàu"},{path:"/xe-dua-don-san-bay",label:"Xe đưa đón sân bay"}],cta:"Nhập điểm đón Long Thành và nơi trả Vũng Tàu để xem giá."}),
  "thue-xe-tu-quan-1-di-vung-tau": routeEditorial({title:"Thuê xe Quận 1 đi Vũng Tàu: giá tham khảo từ Sài Gòn",description:"Xe riêng Quận 1 đi Vũng Tàu cho khách sạn, văn phòng và gia đình. Xem giá theo địa chỉ đón trả và lịch đi.",h1:"Thuê xe từ Quận 1 đi Vũng Tàu",intro:["Từ Quận 1, điểm đón thường là khách sạn, căn hộ hoặc văn phòng. Ghi rõ sảnh, cổng hoặc tên tòa nhà để dễ gặp xe.","Nếu nhóm đi biển cuối tuần, hãy chốt số vali và giờ quay về trước khi chọn chuyến khứ hồi."],trip:{heading:"Từ trung tâm thành phố ra biển",paragraphs:["Nhập địa chỉ đón Quận 1 và điểm trả cụ thể ở Vũng Tàu để báo giá đúng."],items:["Thêm điểm đón bạn bè trước khi xem giá.","Chọn xe phù hợp số người và hành lý."]},price:"Giá tham khảo Sài Gòn ↔ Vũng Tàu một chiều: xe 5 chỗ 700.000đ, xe 7 chỗ 790.000đ. Giá thực tế thay đổi theo điểm đón/trả và lịch chuyến.",places:["Đón tại khách sạn, văn phòng hoặc căn hộ Quận 1.","Trả tại khách sạn, villa, Bãi Sau hoặc địa chỉ cụ thể."],useCases:["Phù hợp khách du lịch, công tác và gia đình."],faqs:[{question:"Giá tham khảo đã bao gồm mọi điểm ghé?",answer:"Không, điểm ghé cần được nhập để báo giá đúng."},{question:"Có đưa đón khách sạn?",answer:"Chọn đúng địa chỉ và điểm gặp tại khách sạn."},{question:"Về muộn thì sao?",answer:"Chốt giờ khứ hồi hoặc trao đổi trước khi đặt."}],links:[{path:"/thue-xe-phuong-phu-nhuan-di-vung-tau",label:"Xe Phú Nhuận đi Vũng Tàu"},{path:"/xe-tu-nha-ga-t3-di-vung-tau",label:"Xe nhà ga T3 đi Vũng Tàu"},{path:"/vung-tau",label:"Xe đi Vũng Tàu"}],cta:"Nhập địa chỉ Quận 1 và nơi trả để xem giá xe đi Vũng Tàu."}),
  "xe-dua-don-resort-long-hai": routeEditorial({title:"Xe đưa đón resort Long Hải: theo giờ check-in",description:"Đặt xe riêng đi resort Long Hải từ TP.HCM. Chọn điểm đón, tên resort và giờ về để xem giá theo chuyến.",h1:"Xe đưa đón resort Long Hải",intro:["Với chuyến Long Hải, tên resort và giờ nhận phòng quan trọng hơn việc chỉ chọn tên thị trấn. Chọn đúng địa chỉ để hành trình không dừng ở một điểm gần đó.","Nhóm gia đình nên tính số vali, đồ biển và giờ check-out khi chọn xe."],trip:{heading:"Chuyến resort theo lịch nghỉ dưỡng",paragraphs:["Điểm đón TP.HCM và resort/khách sạn Long Hải quyết định quãng đường hiển thị."],items:["Chọn khứ hồi khi đã biết giờ về.","Không mặc định xe chờ trong thời gian lưu trú."]},price:"Chưa có bảng giá xác thực riêng cho resort Long Hải. Xem giá theo điểm đón, nơi lưu trú, xe và lịch khứ hồi.",places:["Đón tại nhà, khách sạn hoặc văn phòng TP.HCM.","Trả tại resort/khách sạn Long Hải đã chọn."],useCases:["Phù hợp nghỉ dưỡng, họp nhóm và cuối tuần."],faqs:[{question:"Có đón tại nhiều nhà?",answer:"Khai báo các điểm đón để xem giá đúng."},{question:"Nếu check-out trễ?",answer:"Cập nhật giờ về hoặc trao đổi hỗ trợ trước."},{question:"Chọn xe bao nhiêu chỗ?",answer:"Dựa trên người và hành lý."}],links:[{path:"/xe-di-lan-rung-resort-phuoc-hai",label:"Xe đi Lan Rừng Resort"},{path:"/dat-xe-di-carmelina-beach-resort",label:"Xe đi Carmelina"},{path:"/long-hai",label:"Xe đi Long Hải"}],cta:"Nhập tên resort Long Hải và giờ check-in để xem giá."}),
  "thue-xe-cu-chi-di-phan-thiet": routeEditorial({title:"Thuê xe Củ Chi đi Phan Thiết: chốt khách sạn hoặc resort",description:"Xe riêng Củ Chi đi Phan Thiết cho du lịch, công tác và gia đình. Nhập địa chỉ lưu trú, lịch đi và xe để xem giá.",h1:"Thuê xe Củ Chi đi Phan Thiết",intro:["Phan Thiết có nhiều điểm trả như trung tâm, Mũi Né và resort ven biển; chọn đúng nơi lưu trú sẽ cho báo giá chính xác hơn.","Nếu đi cuối tuần, chốt giờ xuất phát, số vali và lịch về trước khi đặt xe."],trip:{heading:"Đi Phan Thiết theo điểm lưu trú",paragraphs:["Địa chỉ đón ở Củ Chi và khách sạn/resort Phan Thiết được dùng để tính hành trình."],items:["Ghi điểm ghé nếu đón thêm người.","Chọn xe theo hành khách và hành lý."]},price:"Poster Sài Gòn ↔ Phan Thiết ghi tham khảo 1.140.000đ xe 5 chỗ và 1.300.000đ xe 7 chỗ một chiều. Củ Chi là điểm đón riêng nên cần xem giá thực tế.",places:["Đón tại nhà hoặc văn phòng Củ Chi.","Trả tại khách sạn, resort hay địa chỉ cụ thể Phan Thiết."],useCases:["Phù hợp nghỉ biển, công tác và chuyến gia đình."],faqs:[{question:"Giá Sài Gòn có áp dụng Củ Chi?",answer:"Không mặc định; đây chỉ là tham khảo."},{question:"Đi Mũi Né có cùng giá?",answer:"Chọn đúng điểm trả để xem giá."},{question:"Có khứ hồi không?",answer:"Có khi đã có lịch về."}],links:[{path:"/phan-thiet",label:"Xe đi Phan Thiết"},{path:"/mui-ne",label:"Xe đi Mũi Né"},{path:"/thue-xe-di-tinh",label:"Thuê xe đi tỉnh"}],cta:"Nhập địa chỉ Củ Chi và nơi lưu trú Phan Thiết để xem giá."}),
  "thue-xe-tu-san-bay-tan-son-nhat-di-can-tho": routeEditorial({title:"Xe sân bay Tân Sơn Nhất đi Cần Thơ: theo giờ hạ cánh",description:"Đặt xe riêng từ sân bay Tân Sơn Nhất đi Cần Thơ. Nhập giờ bay, số hành lý và địa chỉ trả để xem giá theo chuyến.",h1:"Xe từ sân bay Tân Sơn Nhất đi Cần Thơ",intro:["Từ sân bay đi Cần Thơ là chuyến dài nên giờ hạ cánh, hành lý và điểm trả cuối cần được chốt trước. Gửi số chuyến bay để thuận tiện phối hợp điểm gặp.","Cần Thơ có nhiều khu vực; chọn đúng khách sạn, nhà riêng hoặc điểm làm việc thay vì chỉ nhập tên thành phố."],trip:{heading:"Sau chuyến bay, đi thẳng về Cần Thơ",paragraphs:["Dự phòng thời gian lấy hành lý và nhập địa chỉ trả chính xác trước khi xem giá."],items:["Chọn xe phù hợp người và vali.","Chọn khứ hồi khi đã có lịch quay lại sân bay."]},price:"Poster Sài Gòn ↔ Cần Thơ một chiều tham khảo: xe 5 chỗ 1.030.000đ, xe 7 chỗ 1.170.000đ. Sân bay là điểm đón đặc thù nên xem giá thực tế trước khi xác nhận.",places:["Đón tại điểm hẹn sân bay Tân Sơn Nhất.","Trả tại nhà, khách sạn hoặc địa chỉ Cần Thơ."],useCases:["Phù hợp khách vừa hạ cánh, về quê và công tác."],faqs:[{question:"Giá poster có áp dụng sân bay?",answer:"Không mặc định; đây là mức tham khảo Sài Gòn ↔ Cần Thơ."},{question:"Máy bay trễ?",answer:"Báo hỗ trợ sớm kèm số chuyến bay."},{question:"Có ghé thêm điểm?",answer:"Khai báo điểm ghé để báo giá đúng."}],links:[{path:"/can-tho",label:"Xe đi Cần Thơ"},{path:"/don-san-bay-tan-son-nhat-di-ben-tre",label:"Xe sân bay đi Bến Tre"},{path:"/xe-dua-don-san-bay",label:"Xe đưa đón sân bay"}],cta:"Nhập giờ hạ cánh và địa chỉ Cần Thơ để xem giá."}),
  "xe-tu-nha-ga-t3-di-vung-tau": routeEditorial({title:"Xe nhà ga T3 đi Vũng Tàu: chủ động sau chuyến bay",description:"Đặt xe riêng từ nhà ga T3 Tân Sơn Nhất đi Vũng Tàu. Nhập giờ bay, hành lý và nơi trả để xem giá theo hành trình.",h1:"Xe từ nhà ga T3 đi Vũng Tàu",intro:["Nhà ga T3 là điểm đón cụ thể, vì vậy cần xác nhận giờ hạ cánh và khu vực gặp xe thay vì áp dụng giờ đi từ trung tâm thành phố.","Điểm trả ở Vũng Tàu có thể là khách sạn, nhà người thân hay bãi biển; hãy chọn đúng địa chỉ."],trip:{heading:"Đón tại T3, trả thẳng Vũng Tàu",paragraphs:["Dự phòng thời gian lấy hành lý và gửi số chuyến bay để hỗ trợ phối hợp khi có thay đổi."],items:["Chọn xe theo số người và vali.","Khứ hồi cần giờ quay lại T3."]},price:"Giá Sài Gòn ↔ Vũng Tàu tham khảo là 700.000đ xe 5 chỗ và 790.000đ xe 7 chỗ một chiều. Nhà ga T3 có điểm đón riêng nên xem báo giá thực tế.",places:["Đón ở điểm hẹn được xác nhận tại nhà ga T3.","Trả tại khách sạn hoặc địa chỉ cụ thể Vũng Tàu."],useCases:["Phù hợp khách bay nội địa, công tác và nghỉ biển."],faqs:[{question:"Có cần số chuyến bay?",answer:"Nên gửi để hỗ trợ theo dõi thay đổi."},{question:"Giá Sài Gòn áp dụng T3?",answer:"Không mặc định; đây là giá tham khảo."},{question:"Đặt cho gia đình nhiều vali?",answer:"Chọn xe theo cả người và hành lý."}],links:[{path:"/thue-xe-tu-quan-1-di-vung-tau",label:"Xe Quận 1 đi Vũng Tàu"},{path:"/xe-dua-don-san-bay",label:"Xe đưa đón sân bay"},{path:"/vung-tau",label:"Xe đi Vũng Tàu"}],cta:"Nhập giờ hạ cánh T3 và địa chỉ Vũng Tàu để xem giá."}),
  "xe-tu-ben-xe-mien-dong-di-ho-tram": routeEditorial({title:"Xe Bến xe Miền Đông đi Hồ Tràm: đến đúng resort, villa",description:"Đặt xe riêng từ Bến xe Miền Đông đi Hồ Tràm. Chọn điểm đón, nơi lưu trú và giờ về để xem giá chuyến đi.",h1:"Xe từ Bến xe Miền Đông đi Hồ Tràm",intro:["Bến xe Miền Đông có khu vực đón rộng; hãy chốt đúng cổng hoặc điểm gặp trước khi đến. Tại Hồ Tràm, chọn tên resort, villa hoặc ghim vị trí thay vì chỉ chọn khu vực.","Chuyến cuối tuần nên tính hành lý, giờ nhận phòng và check-out từ đầu."],trip:{heading:"Từ bến xe đến nơi nghỉ ở Hồ Tràm",paragraphs:["Địa chỉ đón và nơi lưu trú cụ thể giúp tính quãng đường, thời gian và giá chính xác."],items:["Gửi điểm gặp dễ nhận diện tại bến xe.","Chọn khứ hồi khi đã chốt giờ về."]},price:"Chưa có bảng giá xác thực riêng Bến xe Miền Đông – Hồ Tràm. Giá phụ thuộc điểm gặp, resort/villa, loại xe và lịch đi.",places:["Đón tại cổng hoặc điểm hẹn Bến xe Miền Đông.","Trả tại resort, villa hoặc địa chỉ Hồ Tràm cụ thể."],useCases:["Phù hợp nối chuyến, nghỉ dưỡng gia đình và nhóm bạn."],faqs:[{question:"Đón ở cổng nào?",answer:"Thống nhất điểm gặp rõ ràng trước chuyến."},{question:"Hồ Tràm rộng, chọn sao?",answer:"Chọn đúng resort/villa hoặc ghim vị trí."},{question:"Có chờ check-out?",answer:"Cần chốt lịch khứ hồi hoặc trao đổi thời gian chờ."}],links:[{path:"/ho-tram",label:"Xe đi Hồ Tràm"},{path:"/dat-xe-di-carmelina-beach-resort",label:"Xe đi Carmelina"},{path:"/xe-dua-don-resort-long-hai",label:"Xe resort Long Hải"}],cta:"Nhập điểm gặp ở bến xe và nơi lưu trú Hồ Tràm để xem giá."}),
  "thue-xe-tphcm-di-tp-ca-mau": routeEditorial({
    title: "Thuê xe TP.HCM đi TP. Cà Mau | GoViet247",
    description: "Xe riêng từ TP.HCM đến trung tâm Cà Mau. Chọn địa chỉ trả, điểm dừng nghỉ và lịch về để xem báo giá theo hành trình.",
    h1: "Thuê xe TP.HCM đi TP. Cà Mau",
    intro: [
      "Cho chuyến về quê, công tác hay dự tiệc, dùng địa chỉ nhà, cơ quan hoặc nơi tổ chức làm điểm trả. Nếu cần đến đúng giờ, tính thêm thời gian dừng nghỉ và thời gian đón người ở TP.HCM.",
      "Nếu nghỉ một đêm tại trung tâm rồi mới đi Đất Mũi, chốt khách sạn và thời gian rời Cà Mau. Khi muốn xe đưa đi tiếp, đưa chặng đó vào lịch trước khi xem giá.",
    ],
    trip: {
      heading: "Đi thẳng về trung tâm hay đi tiếp Đất Mũi",
      paragraphs: ["Chọn điểm cuối tại Cà Mau theo lịch thực tế. Nếu xe cần quay lại đón ở một nơi khác, xác nhận địa chỉ và giờ hẹn trước khi đặt."],
      items: ["Chọn sảnh hoặc cổng xe dễ dừng khi có nhiều hành lý.", "Ghi rõ điểm ghé và giờ hẹn chiều về nếu đặt khứ hồi."],
    },
    price: "Nhập địa chỉ đón, điểm đến ở Cà Mau, loại xe và các điểm ghé để xem giá theo chuyến. Nếu đặt khứ hồi, thêm ngày giờ quay về trước khi xác nhận.",
    places: ["Đón tại nhà, nơi lưu trú hoặc điểm hẹn đã chọn.", "Trả tại địa chỉ cụ thể ở Cà Mau hoặc điểm hẹn đã ghim."],
    useCases: [],
    faqs: [
      { question: "Giá đi trung tâm Cà Mau và đi tiếp Đất Mũi tính thế nào?", answer: "Nhập đúng điểm kết thúc chặng xe và các điểm ghé. Giá hiển thị theo hành trình đã nhập." },
      { question: "Có thể dừng ăn hoặc nghỉ dọc đường không?", answer: "Thêm điểm dừng dự kiến trước khi tính giá và chừa thời gian cho điểm dừng đó." },
      { question: "Đi dự tiệc rồi quay lại TP.HCM trong ngày được không?", answer: "Chọn khứ hồi và giờ đón chiều về phù hợp với lịch tiệc. Dự phòng thời gian tập trung cả nhóm trước khi lên xe." },
    ],
    links: [
      { path: "/thue-xe-tphcm-di-ngoc-hien-ca-mau", label: "Xe TP.HCM đi Ngọc Hiển" },
      { path: "/dat-xe-di-bac-lieu", label: "Đặt xe đi Bạc Liêu" },
    ],
    cta: "Nhập điểm đón và địa chỉ trả tại Cà Mau để xem giá xe.",
  }),
  "dat-xe-di-bac-lieu": routeEditorial({
    title: "Đặt xe riêng đi Bạc Liêu | GoViet247",
    description: "Đặt xe riêng đi Bạc Liêu, ghé Nhà Công tử hoặc khu điện gió. Nhập điểm đón, các điểm ghé và lịch về để xem giá.",
    h1: "Đặt xe riêng đi Bạc Liêu",
    intro: [
      "Nếu muốn tham quan cả Nhà Công tử Bạc Liêu và khu điện gió, lên thứ tự ghé theo giờ hẹn của đoàn. Ghim từng điểm để báo giá theo cả hành trình.",
      "Nếu đi thăm người thân hoặc dự tiệc, chọn địa chỉ nhà hay nơi tổ chức làm điểm trả. Với nhóm có trẻ nhỏ, tính cả vali và đồ mang theo khi chọn xe.",
    ],
    trip: {
      heading: "Từ trung tâm Bạc Liêu ra khu điện gió",
      paragraphs: ["Chọn điểm cuối tại Bạc Liêu theo lịch thực tế. Nếu xe cần quay lại đón ở một nơi khác, xác nhận địa chỉ và giờ hẹn trước khi đặt."],
      items: ["Ghi địa chỉ lưu trú nếu đoàn ở lại qua đêm.", "Chốt điểm đón lại nếu chiều về xuất phát từ nơi khác."],
    },
    price: "Nhập địa chỉ đón, điểm đến ở Bạc Liêu, loại xe và các điểm ghé để xem giá theo chuyến. Nếu đặt khứ hồi, thêm ngày giờ quay về trước khi xác nhận.",
    places: ["Đón tại nhà, nơi lưu trú hoặc điểm hẹn đã chọn.", "Trả tại địa chỉ cụ thể ở Bạc Liêu hoặc điểm hẹn đã ghim."],
    useCases: [],
    faqs: [
      { question: "Có thể ghé điện gió sau khi tham quan Nhà Công tử không?", answer: "Thêm hai điểm theo thứ tự ghé và kiểm tra trước giờ tham quan của từng nơi." },
      { question: "Có đón thẳng từ sân bay Tân Sơn Nhất không?", answer: "Chọn nhà ga và giờ gặp dự kiến sau khi lấy hành lý. Xem trang tuyến sân bay nếu cần lên lịch riêng." },
      { question: "Nhóm đi hai ngày nên đặt thế nào?", answer: "Chốt ngày giờ đi và về. Nếu cần di chuyển thêm trong thời gian lưu trú, ghi rõ các chặng để kiểm tra báo giá." },
    ],
    links: [
      { path: "/dat-xe-san-bay-tan-son-nhat-di-bac-lieu", label: "Xe Tân Sơn Nhất đi Bạc Liêu" },
      { path: "/thue-xe-tphcm-di-tp-ca-mau", label: "Xe TP.HCM đi Cà Mau" },
    ],
    cta: "Nhập điểm đón và địa chỉ trả tại Bạc Liêu để xem giá xe.",
  }),
  "dat-xe-di-tra-vinh": routeEditorial({
    title: "Đặt xe riêng đi Trà Vinh | GoViet247",
    description: "Đặt xe riêng đi Trà Vinh để về quê hoặc ghé Ao Bà Om, chùa Âng. Xem giá theo địa chỉ đón trả, điểm ghé và lịch về.",
    h1: "Đặt xe riêng đi Trà Vinh",
    intro: [
      "Ao Bà Om và chùa Âng ở gần nhau. Nếu muốn dành thời gian đi bộ tham quan cả hai nơi, chọn điểm xuống thuận tiện rồi thống nhất điểm gặp lại trước khi lên xe.",
      "Nếu còn lịch về nhà người thân hoặc dự đám tiệc, nhập địa chỉ đó làm điểm trả. Tính thời gian ghé cụm Ao Bà Om dựa trên giờ cần có mặt ở điểm cuối.",
    ],
    trip: {
      heading: "Ghé Ao Bà Om và chùa Âng theo lịch của đoàn",
      paragraphs: ["Chọn điểm cuối tại Trà Vinh theo lịch thực tế. Nếu xe cần quay lại đón ở một nơi khác, xác nhận địa chỉ và giờ hẹn trước khi đặt."],
      items: ["Ghim địa chỉ chính xác nếu điểm đến nằm ngoài trung tâm Trà Vinh.", "Nếu đoàn hẹn ăn trưa ở địa chỉ khác, thêm điểm ghé trước khi xem giá."],
    },
    price: "Nhập địa chỉ đón, điểm đến ở Trà Vinh, loại xe và các điểm ghé để xem giá theo chuyến. Nếu đặt khứ hồi, thêm ngày giờ quay về trước khi xác nhận.",
    places: ["Đón tại nhà, nơi lưu trú hoặc điểm hẹn đã chọn.", "Trả tại địa chỉ cụ thể ở Trà Vinh hoặc điểm hẹn đã ghim."],
    useCases: [],
    faqs: [
      { question: "Đi Ao Bà Om và chùa Âng có cần đặt hai chuyến xe?", answer: "Nếu đoàn đi bộ giữa hai điểm, hẹn một chỗ xuống và một chỗ đón lại thuận tiện. Khai báo lịch trình để xem phương án phù hợp." },
      { question: "Có thể đón thêm người trước khi rời TP.HCM không?", answer: "Nhập địa chỉ từng điểm đón và thông báo giờ hẹn cho người đi cùng." },
      { question: "Về TP.HCM cùng ngày thì nên chọn giờ về thế nào?", answer: "Chừa thời gian tham quan, ăn uống và tập trung lại. Dùng giờ đoàn có mặt ở điểm hẹn làm giờ đón về." },
    ],
    links: [
      { path: "/thue-xe-tphcm-di-thanh-pho-vinh-long", label: "Xe TP.HCM đi Vĩnh Long" },
      { path: "/thue-xe-tphcm-di-ben-tre", label: "Xe TP.HCM đi Bến Tre" },
    ],
    cta: "Nhập điểm đón và địa chỉ trả tại Trà Vinh để xem giá xe.",
  }),
  "dat-xe-di-mui-ne": routeEditorial({
    "title": "Đặt xe riêng đi Mũi Né | GoViet247",
    "description": "Đặt xe riêng đi Mũi Né. Chọn đúng khách sạn, thêm điểm ghé làng chài và xem giá theo lịch đi hoặc khứ hồi.",
    "h1": "Đặt xe riêng đi Mũi Né",
    "intro": [
      "Nếu đi nghỉ ở Mũi Né, lấy địa chỉ trên xác nhận đặt phòng để làm điểm trả. Khi đi cùng trẻ nhỏ hoặc mang xe đẩy, tính cả hành lý khi chọn xe."
    ],
    "trip": {
      "heading": "Từ chuyến xe đến giờ nhận phòng",
      "paragraphs": [
        "Nếu muốn ghé làng chài trước khi nhận phòng, ghi thứ tự ghé và dự phòng thời gian dừng. Với chuyến về khác ngày, chọn giờ đón theo lịch trả phòng."
      ],
      "items": []
    },
    "price": "Nhập điểm đón, địa chỉ trả tại Mũi Né, loại xe và các điểm ghé để xem giá theo hành trình. Với khứ hồi, nhập cả ngày giờ về trước khi xác nhận.",
    "places": [
      "Trả tại địa chỉ hoặc điểm hẹn đã chọn ở Mũi Né."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Có thể ghé làng chài trước khi nhận phòng không?",
        "answer": "Thêm làng chài làm điểm ghé và nhập khách sạn làm điểm trả."
      },
      {
        "question": "Đi một chiều hay khứ hồi phù hợp hơn?",
        "answer": "Chọn một chiều nếu chưa chốt lịch về. Khi đã có ngày giờ về, nhập cả hai chiều để xem giá theo lịch."
      },
      {
        "question": "Điểm đón ở sân bay thì nhập gì?",
        "answer": "Chọn đúng nhà ga và tính thời gian lấy hành lý trước khi hẹn xe."
      }
    ],
    "links": [
      {
        "path": "/thue-xe-tphcm-di-phan-thiet",
        "label": "Xe TP.HCM đi Phan Thiết"
      },
      {
        "path": "/airport-transfer-to-mui-ne",
        "label": "Xe sân bay đi Mũi Né"
      }
    ],
    "cta": "Chọn điểm đón và địa chỉ trả tại Mũi Né để xem giá xe."
  }),
  "sai-gon-di-cang-ha-tien": routeEditorial({
    "title": "Xe riêng Sài Gòn đi cảng Hà Tiên | GoViet247",
    "description": "Đặt xe riêng Sài Gòn đi cảng Hà Tiên. Đối chiếu địa chỉ bến trên vé tàu và chọn giờ đón theo giờ cần có mặt.",
    "h1": "Xe riêng Sài Gòn đi cảng Hà Tiên",
    "intro": [
      "Lấy giờ hãng tàu yêu cầu có mặt làm mốc, rồi tính ngược thời gian đi đường, đón thêm người và dừng nghỉ. Gửi tên bến, địa chỉ hoặc ghim vị trí ghi trên vé khi đặt xe."
    ],
    "trip": {
      "heading": "Chốt giờ xe theo giờ có mặt ở bến",
      "paragraphs": [
        "Nếu giờ tàu quá sát với giờ xe dự kiến đến, cân nhắc đi Hà Tiên từ hôm trước và chọn khách sạn làm điểm trả. Chốt phương án sau khi xác nhận lịch với hãng tàu."
      ],
      "items": []
    },
    "price": "Nhập điểm đón, địa chỉ trả tại Hà Tiên, loại xe và các điểm ghé để xem giá theo hành trình. Với khứ hồi, nhập cả ngày giờ về trước khi xác nhận.",
    "places": [
      "Trả tại địa chỉ hoặc điểm hẹn đã chọn ở Hà Tiên."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Có thể nhập giờ tàu chạy làm giờ xe đón không?",
        "answer": "Hãy nhập giờ xe đón ở Sài Gòn. Tính ngược từ giờ hãng tàu yêu cầu có mặt tại bến, có thời gian dự phòng."
      },
      {
        "question": "Giá xe có gồm vé tàu không?",
        "answer": "Giá hiển thị cho hành trình xe đã nhập. Kiểm tra giá vé và điều kiện hành lý với hãng tàu."
      },
      {
        "question": "Tàu đổi giờ thì xử lý thế nào?",
        "answer": "Xác nhận lại lịch với hãng tàu rồi liên hệ hỗ trợ để kiểm tra việc đổi giờ xe."
      }
    ],
    "links": [
      {
        "path": "/taxi-san-bay-tan-son-nhat-di-cang-ha-tien",
        "label": "Xe Tân Sơn Nhất đi cảng Hà Tiên"
      },
      {
        "path": "/sai-gon-di-ben-tau-rach-gia",
        "label": "Xe Sài Gòn đi bến tàu Rạch Giá"
      }
    ],
    "cta": "Chọn điểm đón và địa chỉ trả tại Hà Tiên để xem giá xe."
  }),
  "sai-gon-di-rach-gia": routeEditorial({
    "title": "Xe riêng Sài Gòn đi Rạch Giá | GoViet247",
    "description": "Xem giá xe riêng Sài Gòn đi Rạch Giá. Chọn địa chỉ nhà, khách sạn hoặc bến tàu và thêm lịch về nếu cần.",
    "h1": "Xe riêng Sài Gòn đi Rạch Giá",
    "intro": [
      "Nếu về thăm người thân hoặc dự tiệc, dùng địa chỉ trên giấy mời hoặc ghim vị trí làm điểm trả. Với điểm hẹn ở trung tâm, thống nhất nơi xe có thể dừng và đoàn dễ tập trung."
    ],
    "trip": {
      "heading": "Chọn điểm trả ở trung tâm hay bến tàu",
      "paragraphs": [
        "Nếu đi tiếp bằng tàu, dùng đúng tên và địa chỉ bến trên vé. Nếu có kế hoạch ghé đền Nguyễn Trung Trực, nhập điểm ghé và tính thời gian tham quan riêng."
      ],
      "items": []
    },
    "price": "Nhập điểm đón, địa chỉ trả tại Rạch Giá, loại xe và các điểm ghé để xem giá theo hành trình. Với khứ hồi, nhập cả ngày giờ về trước khi xác nhận.",
    "places": [
      "Trả tại địa chỉ hoặc điểm hẹn đã chọn ở Rạch Giá."
    ],
    "useCases": [],
    "faqs": [
      {
        "question": "Đến Rạch Giá để đi tàu thì chọn điểm trả nào?",
        "answer": "Chọn địa chỉ bến ghi trên vé và dự phòng thời gian làm thủ tục theo hướng dẫn của hãng tàu."
      },
      {
        "question": "Ghé đền rồi đi khách sạn được không?",
        "answer": "Thêm đền Nguyễn Trung Trực làm điểm ghé, khách sạn làm điểm trả và chốt giờ cần đến."
      },
      {
        "question": "Có đón lại sau vài ngày không?",
        "answer": "Chọn ngày giờ chiều về và ghi địa chỉ đón lại tại Rạch Giá."
      }
    ],
    "links": [
      {
        "path": "/sai-gon-di-ben-tau-rach-gia",
        "label": "Xe Sài Gòn đi bến tàu Rạch Giá"
      },
      {
        "path": "/sai-gon-di-cang-ha-tien",
        "label": "Xe Sài Gòn đi cảng Hà Tiên"
      }
    ],
    "cta": "Chọn điểm đón và địa chỉ trả tại Rạch Giá để xem giá xe."
  }),
};

export function applySeoRouteEditorial(route) {
  const editorial = editorialByPath[route.path];
  if (!editorial) return route;
  return { ...route, title: editorial.title, description: editorial.description, editorial };
}
