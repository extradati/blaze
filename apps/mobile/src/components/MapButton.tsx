import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { ComponentProps } from "react";
import { ActivityIndicator, Pressable, StyleSheet } from "react-native";

export const MAP_BUTTON_SIZE = 48;

type Props = {
  icon: ComponentProps<typeof MaterialIcons>["name"];
  label: string;
  onPress: () => void;
  busy?: boolean;
  active?: boolean;
  /** During the tour: "on" = the button to press now, "off" = greyed out and not pressable. */
  spotlight?: "on" | "off";
};

/** Round floating button for map controls. */
export function MapButton({ icon, label, onPress, busy = false, active = false, spotlight }: Props) {
  const color = active ? "#ffffff" : "#1a73e8";
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || spotlight === "off"}
      style={[styles.button, active && styles.activeButton, spotlight === "on" && styles.spotlight, spotlight === "off" && styles.dimmed]}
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
    width: MAP_BUTTON_SIZE, height: MAP_BUTTON_SIZE, borderRadius: MAP_BUTTON_SIZE / 2, backgroundColor: "white", alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  activeButton: { backgroundColor: "#1a73e8" },
  spotlight: { outlineWidth: 4, outlineStyle: "solid", outlineColor: "#ffc107", outlineOffset: 2 },
  dimmed: { opacity: 0.35 },
});
