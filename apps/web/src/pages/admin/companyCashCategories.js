export const CASH_FORM_CATEGORY_OPTIONS_BY_TYPE = {
  IN: [
    { value: "OWNER_CAPITAL", label: "Chủ sở hữu góp vốn" },
    { value: "OWNER_LOAN_IN", label: "Chủ sở hữu cho công ty vay (không lãi)" },
    { value: "DRIVER_TOPUP", label: "Tài xế nạp ví" },
    { value: "COMMISSION_IN", label: "Phí môi giới" },
    { value: "OTHER_IN", label: "Thu khác" },
  ],
  OUT: [
    { value: "MARKETING", label: "Marketing" },
    { value: "AWS", label: "AWS" },
    { value: "SERVER", label: "Máy chủ" },
    { value: "SOFTWARE_API", label: "Phần mềm, API và dịch vụ số" },
    { value: "BANK_FEES", label: "Phí ngân hàng và thanh toán" },
    { value: "TAXES_FEES", label: "Thuế và phí công ty" },
    { value: "INTEREST_EXPENSE", label: "Lãi vay" },
    { value: "SALARY", label: "Lương" },
    { value: "OPERATIONS", label: "Vận hành" },
    { value: "DRIVER_WITHDRAW", label: "Tài xế rút ví" },
    { value: "OWNER_WITHDRAW", label: "Chủ sở hữu rút tiền" },
    { value: "OWNER_LOAN_REPAYMENT", label: "Công ty trả gốc vay chủ sở hữu (không lãi)" },
    { value: "REFUND", label: "Chi hoàn tiền" },
    { value: "OTHER_OUT", label: "Chi khác" },
  ],
};

export const CATEGORY_OPTIONS = [
  ...CASH_FORM_CATEGORY_OPTIONS_BY_TYPE.IN,
  ...CASH_FORM_CATEGORY_OPTIONS_BY_TYPE.OUT,
  { value: "DRIVER_CANCEL_PENALTY", label: "Phạt hủy chuyến tài xế" },
];
