import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, Text, View } from "react-native";
import { AppVersion } from "@/components/AppVersion";
import { MapButton } from "@/components/MapButton";
import { requestHeadingPermission } from "@/features/location/heading";
import { locate } from "@/features/location/locate";
import { useFollowLocation } from "@/features/location/useFollowLocation";
import { LocationDeniedError, LocationTimeoutError, LocationUnavailableError, type UserPosition } from "@/features/location/types";
import { LOCATE_ZOOM, USER_ZOOM } from "@/features/map/config";
import { TrekMap } from "@/features/map/TrekMap";
import type { MapFocus } from "@/features/map/types";
import { useUserCenter } from "@/features/map/useUserCenter";
import { Hint } from "@/features/onboarding/Hint";
import { useHint } from "@/features/onboarding/useHint";
import { useOfflineMap } from "@/features/offline/useOfflineMap";
import { parseGpx } from "@/features/track/gpx";
import { pickTextFile } from "@/features/track/pickFile";
import { TrackCard } from "@/features/track/TrackCard";
import { GpxError } from "@/features/track/types";
import { useTrack } from "@/features/track/useTrack";
import { usePersistedState } from "@/lib/usePersistedState";

export default function MapScreen() {
  const { t } = useTranslation();
  const locateHint = useHint("locate");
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
  const [busy, setBusy] = useState<"locate" | "track" | null>(null);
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

  // Zoom used while tracking: keeps the same zoom level across recenters. Seeded with USER_ZOOM,
  // then updated by setMapFocus so it follows whatever zoom the user last chose.
  const trackingZoom = useRef(USER_ZOOM);
  const [tracking, setTracking] = useState(false);

  /** Set the camera target and remember the zoom level for tracking recenter. */
  const setMapFocus = useCallback((focus: MapFocus | null) => {
    // Tracking is ON: the zoom must stick to what the user has set. Keep the
    // requested center but never move the camera away from the stuck zoom, and
    // never let a new focus overwrite the tracked zoom.
    if (tracking && focus && "center" in focus) {
      focus = { center: focus.center, zoom: trackingZoom.current };
    }
    setFocus(focus);
    if (!tracking && focus && "center" in focus) trackingZoom.current = focus.zoom;
  }, [tracking]);

  async function doLocate(): Promise<UserPosition | null> {
    locateHint.dismiss();
    requestHeadingPermission(); // before any await: iOS Safari only asks from a tap
    if (follow.following && freshPosition) {
      setMapFocus({ center: freshPosition.center, zoom: LOCATE_ZOOM });
      return freshPosition;
    }
    setBusy("locate");
    setError(null);
    try {
      const pos = await locate();
      startupDone.current = true;
      follow.start(pos);
      lastSave.current = Date.now();
      lastPosition.save({ ...pos, savedAt: Date.now() });
      setMapFocus({ center: pos.center, zoom: LOCATE_ZOOM });
      return pos;
    } catch (e) {
      showError(t(locateErrorKey(e)));
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function onLocate() {
    await doLocate();
  }

  /** Toggle tracking modality: live recenter on position updates at the same zoom level. */
  async function onToggleTracking() {
    if (!tracking) {
      const pos = await doLocate();
      if (!pos) return; // locate failed: its error is shown, tracking stays off
      setTracking(true);
    } else {
      setTracking(false);
    }
  }

  // Tracking modality ON: recenters the map on every live fix at the same zoom level.
  useEffect(() => {
    if (!tracking || !freshPosition) return;
    setMapFocus({ center: freshPosition.center, zoom: trackingZoom.current });
  }, [tracking, freshPosition, setMapFocus]);

  async function onLoadTrack() {
    setBusy("track");
    setError(null);
    try {
      const text = await pickTextFile();
      if (text === null) return;
      const parsed = parseGpx(text);
      startupDone.current = true;
      saveTrack({ ...parsed, loadedAt: Date.now() });
      setFocus({ bounds: parsed.bounds });
    } catch (e) {
      showError(t(e instanceof GpxError ? `track.${e.reason}` : "track.readFailed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <TrekMap focus={focus} userPosition={userPosition} positionStale={!freshPosition && !!userPosition} heading={follow.heading} track={track} />
      {track && <TrackCard track={track} offline={offlineMap} onRemove={() => saveTrack(null)} />}
      <View style={styles.controls}>
        <MapButton icon="route" label={t("track.load")} onPress={onLoadTrack} busy={busy === "track"} />
        <MapButton icon="my-location" label={t("location.show")} onPress={onLocate} busy={busy === "locate"} />
        <MapButton
          icon="navigation"
          label={tracking ? t("tracking.stop") : t("tracking.start")}
          onPress={onToggleTracking}
          active={tracking}
          busy={busy === "locate"}
        />
      </View>
      {locateHint.visible && !error && <Hint text={t("hint.locate")} onClose={locateHint.dismiss} style={styles.hint} />}
      {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      <AppVersion />
    </View>
  );
}

function locateErrorKey(e: unknown) {
  if (e instanceof LocationDeniedError) return "location.denied";
  if (e instanceof LocationUnavailableError) return "location.unavailable";
  if (e instanceof LocationTimeoutError) return "location.timeout";
  return "location.failed";
}

const styles = StyleSheet.create({
  controls: { position: "absolute", right: 16, bottom: 72, gap: 12 },
  hint: { right: 76, bottom: 76 }, // left of the locate button (bottom of the controls column)
  error: {
    position: "absolute", left: 16, right: 80, bottom: 76, padding: 12, borderRadius: 8,
    backgroundColor: "rgba(0,0,0,0.75)", color: "white",
  },
});
