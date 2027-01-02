import CopyValue from "./CopyValue";

export default function CopyAddress({ address }) {
  return <CopyValue value={String(address || "").trim()} label="địa chỉ" />;
}
