import { StyleSheet, Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { appVersion } from "@/lib/appVersion";

// Bottom center: the native map shows its attribution as a small icon in a corner, the buttons use the right.
// On the web the version is in the map's attribution bar instead (AppVersion.web.tsx, TrekMap.web.tsx).
export function AppVersion() {
  const insets = useSafeAreaInsets();
  if (!appVersion) return null;
  return (
    <Text style={[styles.version, { bottom: insets.bottom + 4 }]} pointerEvents="none" testID="app-version">
      v{appVersion}
    </Text>
  );
}

const styles = StyleSheet.create({
  version: {
    position: "absolute", alignSelf: "center", paddingHorizontal: 6, borderRadius: 4,
    fontSize: 10, color: "rgba(0,0,0,0.6)", backgroundColor: "rgba(255,255,255,0.6)",
  },
});
