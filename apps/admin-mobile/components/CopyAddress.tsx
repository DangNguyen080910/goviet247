import type { ReactNode } from "react";
import { View } from "react-native";
import CopyValue from "./CopyValue";

type Props = { address?: string | null };

export function CopyAddress({ address }: Props) {
  return <CopyValue value={address?.trim()} label="địa chỉ" />;
}

export function AddressRow({ address, children }: Props & { children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginVertical: 2 }}>
      <View style={{ flex: 1 }}>{children}</View>
      <CopyAddress address={address} />
    </View>
  );
}
