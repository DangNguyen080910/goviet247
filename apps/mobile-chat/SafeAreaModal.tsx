import { Modal, type ModalProps } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

export default function SafeAreaModal({ children, ...props }: ModalProps) {
  return (
    <Modal {...props}>
      <SafeAreaProvider style={{ flex: 1 }}>
        {children}
      </SafeAreaProvider>
    </Modal>
  );
}
