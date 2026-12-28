import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

type Props = { onStart: () => void; onSkip: () => void };

const POINTS: { key: "track" | "offline" | "position"; icon: ComponentProps<typeof MaterialIcons>["name"] }[] = [
  { key: "track", icon: "route" },
  { key: "offline", icon: "offline-pin" },
  { key: "position", icon: "my-location" },
];

/** Full-screen page that says what the app does. */
export function Welcome({ onStart, onSkip }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen} role="dialog" aria-modal accessibilityViewIsModal aria-label={t("welcome.title")} testID="welcome">
      <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.content}>
          <Image source={require("../../../assets/icon.png")} style={styles.logo} accessible={false} />
          <Text style={styles.title} accessibilityRole="header">{t("welcome.title")}</Text>
          <Text style={styles.intro}>{t("welcome.intro")}</Text>
          {POINTS.map(({ key, icon }) => (
            <View key={key} style={styles.point}>
              <MaterialIcons name={icon} size={26} color="#1a73e8" />
              <Text style={styles.pointText}>{t(`welcome.${key}`)}</Text>
            </View>
          ))}
          <Text style={styles.privacy}>{t("welcome.privacy")}</Text>
          <Pressable onPress={onStart} accessibilityRole="button" style={[styles.button, styles.primary]}>
            <Text style={styles.primaryText}>{t("welcome.start")}</Text>
          </Pressable>
          <Pressable onPress={onSkip} accessibilityRole="button" style={styles.button}>
            <Text style={styles.skipText}>{t("welcome.skip")}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill, backgroundColor: "white" },
  scroll: { flexGrow: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: 24 },
  content: { width: "100%", maxWidth: 420, gap: 16 },
  logo: { width: 72, height: 72, borderRadius: 16, alignSelf: "center" },
  title: { fontSize: 26, fontWeight: "700", color: "#222", textAlign: "center" },
  intro: { fontSize: 17, color: "#444", textAlign: "center", marginBottom: 8 },
  point: { flexDirection: "row", alignItems: "center", gap: 14 },
  pointText: { flex: 1, fontSize: 16, lineHeight: 22, color: "#222" },
  privacy: { fontSize: 14, lineHeight: 20, color: "#555", textAlign: "center", marginTop: 8 },
  button: { minHeight: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  primary: { backgroundColor: "#1a73e8", marginTop: 8 },
  primaryText: { color: "white", fontSize: 17, fontWeight: "600" },
  skipText: { color: "#1a73e8", fontSize: 16 },
});
