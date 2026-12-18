import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { ComponentProps } from "react";
import { ActivityIndicator, Pressable, StyleSheet } from "react-native";

type Props = { icon: ComponentProps<typeof MaterialIcons>["name"]; label: string; onPress: () => void; busy?: boolean; active?: boolean };

/** Round floating button for map controls. */
export function MapButton({ icon, label, onPress, busy = false, active = false }: Props) {
  const color = active ? "#ffffff" : "#1a73e8";
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      style={[styles.button, active && styles.activeButton]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      aria-pressed={active}
    >
      {busy ? <ActivityIndicator color={color} /> : <MaterialIcons name={icon} size={24} color={color} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: "white", alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  activeButton: { backgroundColor: "#1a73e8" },
});
