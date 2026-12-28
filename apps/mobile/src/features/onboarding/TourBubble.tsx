import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { TOUR_STEPS, type TourStep } from "./useOnboarding";

type Props = {
  step: TourStep;
  text: string;
  error: string | null;
  /** Distance from the screen bottom to the bottom of the button the bubble points at. */
  bottom: number;
  onNext: () => void;
  onSkip: () => void;
};

/** Speech bubble left of a map button, asking the user to press it. */
export function TourBubble({ step, text, error, bottom, onNext, onSkip }: Props) {
  const { t } = useTranslation();
  const index = TOUR_STEPS.indexOf(step);
  const last = index === TOUR_STEPS.length - 1;
  return (
    <View style={[styles.area, { bottom }]} pointerEvents="box-none">
      <View style={styles.bubble} testID="tour">
        <Text style={styles.count}>{t("tour.count", { step: index + 1, total: TOUR_STEPS.length })}</Text>
        <Text style={styles.text} accessibilityLiveRegion="polite">{text}</Text>
        {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
        <View style={styles.actions}>
          {!last && (
            <Pressable onPress={onSkip} accessibilityRole="button" hitSlop={10}>
              <Text style={styles.action}>{t("tour.skip")}</Text>
            </Pressable>
          )}
          <Pressable onPress={onNext} accessibilityRole="button" hitSlop={10} style={styles.next}>
            <Text style={[styles.action, styles.strong]}>{t(last ? "tour.done" : "tour.next")}</Text>
          </Pressable>
        </View>
        <View style={styles.arrow} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  area: { position: "absolute", left: 16, right: 80, alignItems: "flex-end" },
  bubble: { width: "100%", maxWidth: 280, padding: 14, gap: 8, borderRadius: 10, backgroundColor: "#1a73e8" },
  count: { color: "white", fontSize: 12 },
  text: { color: "white", fontSize: 16, lineHeight: 22 },
  error: { color: "#222", fontSize: 14, backgroundColor: "white", padding: 8, borderRadius: 6, overflow: "hidden" },
  actions: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  action: { color: "white", fontSize: 15 },
  next: { marginLeft: "auto" },
  strong: { fontWeight: "700" },
  arrow: { // level with the middle of the 48 px button
    position: "absolute", bottom: 18, right: -6, width: 12, height: 12,
    backgroundColor: "#1a73e8", transform: [{ rotate: "45deg" }],
  },
});
