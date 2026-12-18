import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { ComponentProps } from "react";
import { ActivityIndicator, Pressable, StyleSheet } from "react-native";

type Props = {
  icon: ComponentProps<typeof MaterialIcons>["name"];
  label: string;
  onPress: () => void;
  active?: boolean;
  busy?: boolean;
};

/** Round floating button for map controls. `active` toggles the tint to show it's on. */
export function MapButton({ icon, label, onPress, active = false, busy = false }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={[styles.button, active && styles.active]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ checked: active }}
    >
      {busy ? <ActivityIndicator color="#ffffff" /> : <MaterialIcons name={icon} size={24} color="#ffffff" />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  active: {
    backgroundColor: "#1a73e8",
    shadowColor: "#1a73e8",
  },
});
