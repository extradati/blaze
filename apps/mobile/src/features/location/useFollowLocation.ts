import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import { shouldReplace } from "./better";
import { angleDiff } from "./compass";
import { watchHeading } from "./heading";
import type { UserPosition } from "./types";
import { watchLocation } from "./watch";

const MIN_TURN_DEG = 2;

/**
 * Live position after the user's first locate: GPS stays on while the app is in the foreground
 * and stops in the background (battery). Less precise fixes don't replace better recent ones.
 * The compass runs at the same times; `heading` stays null on devices without one.
 */
export function useFollowLocation() {
  const [position, setPosition] = useState<UserPosition | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [following, setFollowing] = useState(false);
  const [active, setActive] = useState(AppState.currentState !== "background");

  const accept = useCallback((p: UserPosition) => setPosition((cur) => (shouldReplace(cur, p) ? p : cur)), []);
  // The sensor reports many times a second: redraw only for a turn of at least MIN_TURN_DEG.
  const turn = useCallback((h: number) => setHeading((cur) => (cur !== null && angleDiff(cur, h) < MIN_TURN_DEG ? cur : h)), []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => setActive(s === "active"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (following && active) return watchLocation(accept);
  }, [following, active, accept]);

  useEffect(() => {
    if (following && active) return watchHeading(turn);
  }, [following, active, turn]);

  /** Starts following from a first fix. */
  const start = useCallback((first: UserPosition) => {
    accept(first);
    setFollowing(true);
  }, [accept]);

  return { position, heading, following, start };
}
