import { useEffect, useState } from "react";
import { Button } from "@mui/material";
import { copyText } from "../../utils/clipboard";

export default function CopyAddress({ address }) {
  const value = String(address || "").trim();
  const [copied, setCopied] = useState("");
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  if (!value || /^[-–—]+$/.test(value)) return null;
  return (
    <Button type="button" size="small" aria-label={`Sao chép địa chỉ ${value}`}
      sx={{ ml: 0.75, minWidth: 56, minHeight: 32, textTransform: "none",
        color: "#174bad", bgcolor: "#e6efff", "&:hover": { bgcolor: "#d1e4ff" } }}
      onClick={async event => {
        event.preventDefault();
        event.stopPropagation();
        try {
          await copyText(value);
          setCopied(value);
        } catch {
          setCopied("");
          window.alert("Không thể sao chép địa chỉ. Vui lòng thử lại.");
        }
      }}
    >{copied === value ? "Copy ✓" : "Copy"}</Button>
  );
}
