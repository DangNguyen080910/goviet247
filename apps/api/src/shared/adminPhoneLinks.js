// Use the displayed prefix for copy and tel. Zalo links use the country code without "+".
export function adminPhoneLinks(phone) {
  const value = String(phone ?? "").trim().replace(/[\s().-]/g, "");
  if (!/^\+?\d+$/.test(value)) return null;
  const digits = value.replace(/^\+/, "");
  if (digits.length < 6 || digits.length > 15) return { value, tel: "", zalo: "" };
  const zaloNumber = value.startsWith("00") ? value.slice(2)
    : value.startsWith("0") ? "84" + value.slice(1) : digits;
  return { value, tel: "tel:" + value, zalo: "https://zalo.me/" + zaloNumber };
}
