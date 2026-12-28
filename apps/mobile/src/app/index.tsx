import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AppState, StyleSheet, Text, View } from "react-native";
import { AppVersion } from "@/components/AppVersion";
import { MAP_BUTTON_SIZE, MapButton } from "@/components/MapButton";
import { requestHeadingPermission } from "@/features/location/heading";
import { locate } from "@/features/location/locate";
import { useFollowLocation } from "@/features/location/useFollowLocation";
import { LocationDeniedError, LocationTimeoutError, LocationUnavailableError, type UserPosition } from "@/features/location/types";
import { LOCATE_ZOOM, USER_ZOOM } from "@/features/map/config";
import { TrekMap } from "@/features/map/TrekMap";
import type { MapFocus } from "@/features/map/types";
import { useUserCenter } from "@/features/map/useUserCenter";
import { TourBubble } from "@/features/onboarding/TourBubble";
import { type TourStep, useOnboarding } from "@/features/onboarding/useOnboarding";
import { Welcome } from "@/features/onboarding/Welcome";
import { useOfflineMap } from "@/features/offline/useOfflineMap";
import { parseGpx } from "@/features/track/gpx";
import { pickTextFile } from "@/features/track/pickFile";
import { TrackCard } from "@/features/track/TrackCard";
import { GpxError } from "@/features/track/types";
import { useTrack } from "@/features/track/useTrack";
import { usePersistedState } from "@/lib/usePersistedState";

export default function MapScreen() {
  const { t } = useTranslation();
  const onboarding = useOnboarding();
  const tourStep = onboarding.step === "welcome" ? null : onboarding.step;
  const { track, ready: trackReady, save: saveTrack } = useTrack();
  // Last position from the locate button, kept across sessions. Shown grey ("stale") until a new fix in this session.
  const offlineMap = useOfflineMap(track, trackReady);
  const lastPosition = usePersistedState<UserPosition & { savedAt?: number }>("location.last"); // savedAt: when the button was pressed (ms)
  const follow = useFollowLocation(); // live position after the first press (grey saved one until then)
  const freshPosition = follow.position;
  const userPosition = freshPosition ?? lastPosition.value;
  const storageReady = trackReady && lastPosition.ready;
  // Read live location at startup only if there's nothing saved to show (and permission was already given).
  const startCenter = useUserCenter(storageReady && !track && !lastPosition.value);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [tracking, setTracking] = useState(false);
  const [busy, setBusy] = useState<"locate" | "track" | "tracking" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startupDone = useRef(false);

  // Startup view: whichever was more recent of saved track / last known position, else live position (if already allowed), else the Alps.
  useEffect(() => {
    if (startupDone.current || !storageReady) return;
    const pos = lastPosition.value;
    if (pos && (!track || (pos.savedAt ?? pos.time) > (track.loadedAt ?? 0))) setFocus({ center: pos.center, zoom: LOCATE_ZOOM });
    else if (track) setFocus({ bounds: track.bounds });
    else if (startCenter) setFocus({ center: startCenter, zoom: USER_ZOOM });
    else return;
    startupDone.current = true;
  }, [storageReady, track, lastPosition.value, startCenter]);

  function showError(msg: string) {
    setError(msg);
    setTimeout(() => setError(null), 4000);
  }

  // Save the live position now and then (it changes every second or so while walking).
  const lastSave = useRef(0);
  useEffect(() => {
    if (!freshPosition || Date.now() - lastSave.current < 15_000) return;
    lastSave.current = Date.now();
    lastPosition.save({ ...freshPosition, savedAt: Date.now() });
  }, [freshPosition]);

  // Tracking: every accepted live fix recenters the map in the foreground. No zoom is
  // given, so the map keeps whatever zoom it currently has (incl. after a user pinch).
  // Panning does not stop this: the next accepted fix recenters again.
  useEffect(() => {
    if (!tracking || !freshPosition || AppState.currentState === "background") return;
    setFocus({ center: freshPosition.center });
  }, [tracking, freshPosition]);

  async function onLocate() {
    requestHeadingPermission(); // before any await: iOS Safari only asks from a tap
    if (follow.following && freshPosition) {
      // Already live: just recenter. While tracking, keep the current zoom; otherwise zoom to the position.
      onboarding.finishStep("locate");
      return setFocus(tracking ? { center: freshPosition.center } : { center: freshPosition.center, zoom: LOCATE_ZOOM });
    }
    setBusy("locate");
    setError(null);
    try {
      const pos = await locate();
      startupDone.current = true;
      follow.start(pos);
      lastSave.current = Date.now();
      lastPosition.save({ ...pos, savedAt: Date.now() });
      setFocus(tracking ? { center: pos.center } : { center: pos.center, zoom: LOCATE_ZOOM });
      onboarding.finishStep("locate");
    } catch (e) {
      showError(t(locateErrorKey(e)));
    } finally {
      setBusy(null);
    }
  }

  async function onToggleTracking() {
    if (tracking) {
      setTracking(false);
      onboarding.finishStep("follow"); // the tour asks to turn it on, then off
      return;
    }
    if (freshPosition) {
      setTracking(true); // the effect above recenters on the live position, zoom unchanged
      return;
    }
    // No live position yet: request one exactly like the locate button, then start tracking.
    requestHeadingPermission(); // before any await: iOS Safari only asks from a tap
    setBusy("tracking");
    setError(null);
    try {
      const pos = await locate();
      startupDone.current = true;
      follow.start(pos);
      lastSave.current = Date.now();
      lastPosition.save({ ...pos, savedAt: Date.now() });
      setTracking(true); // the effect above recenters on the obtained position, zoom unchanged
    } catch (e) {
      showError(t(locateErrorKey(e))); // tracking stays off
    } finally {
      setBusy(null);
    }
  }

  async function onLoadTrack() {
    setBusy("track");
    setError(null);
    try {
      const text = await pickTextFile();
      if (text === null) return onboarding.finishStep("load"); // no file yet: fine for the tour
      const parsed = parseGpx(text);
      startupDone.current = true;
      saveTrack({ ...parsed, loadedAt: Date.now() });
      setFocus({ bounds: parsed.bounds });
      onboarding.finishStep("load");
    } catch (e) {
      showError(t(e instanceof GpxError ? `track.${e.reason}` : "track.readFailed"));
    } finally {
      setBusy(null);
    }
  }

  const spotlight = (step: TourStep) => (tourStep ? (tourStep === step ? "on" : "off") : undefined);

  return (
    <View style={StyleSheet.absoluteFill}>
      <TrekMap focus={focus} userPosition={userPosition} positionStale={!freshPosition && !!userPosition} heading={follow.heading} track={track} />
      {track && !onboarding.step && <TrackCard track={track} offline={offlineMap} onRemove={() => saveTrack(null)} />}
      {tourStep && <View style={styles.dim} testID="tour-dim" />}
      {onboarding.step !== "welcome" && (
        <View style={styles.controls}>
          <MapButton icon="route" label={t("track.load")} onPress={onLoadTrack} busy={busy === "track"} spotlight={spotlight("load")} />
          <MapButton icon="directions-walk" label={t("location.track")} onPress={onToggleTracking} busy={busy === "tracking"} active={tracking} spotlight={spotlight("follow")} />
          <MapButton icon="my-location" label={t("location.show")} onPress={onLocate} busy={busy === "locate"} spotlight={spotlight("locate")} />
        </View>
      )}
      {!onboarding.step && (
        <View style={styles.help}>
          <MapButton icon="question-mark" label={t("welcome.open")} onPress={onboarding.open} />
        </View>
      )}
      {tourStep && (
        <TourBubble
          step={tourStep}
          text={t(tourStep === "follow" && tracking ? "tour.unfollow" : `tour.${tourStep}`)}
          error={error}
          bottom={BUTTON_BOTTOM[tourStep]}
          onNext={() => { setError(null); onboarding.finishStep(tourStep); }}
          onSkip={onboarding.close}
        />
      )}
      {error && !onboarding.step && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      <AppVersion />
      {onboarding.step === "welcome" && <Welcome onStart={onboarding.startTour} onSkip={onboarding.close} />}
    </View>
  );
}

function locateErrorKey(e: unknown) {
  if (e instanceof LocationDeniedError) return "location.denied";
  if (e instanceof LocationUnavailableError) return "location.unavailable";
  if (e instanceof LocationTimeoutError) return "location.timeout";
  return "location.failed";
}

const CONTROLS_BOTTOM = 72;
const CONTROLS_GAP = 12;
// Distance of each button from the screen bottom (the column is drawn top to bottom: load, follow, locate).
const BUTTON_BOTTOM: Record<TourStep, number> = {
  locate: CONTROLS_BOTTOM,
  follow: CONTROLS_BOTTOM + MAP_BUTTON_SIZE + CONTROLS_GAP,
  load: CONTROLS_BOTTOM + 2 * (MAP_BUTTON_SIZE + CONTROLS_GAP),
};

const styles = StyleSheet.create({
  controls: { position: "absolute", right: 16, bottom: CONTROLS_BOTTOM, gap: CONTROLS_GAP },
  help: { position: "absolute", left: 16, bottom: CONTROLS_BOTTOM },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.45)" },
  error: {
    position: "absolute", left: 76, right: 76, bottom: 76, padding: 12, borderRadius: 8,
    backgroundColor: "rgba(0,0,0,0.75)", color: "white",
  },
});
