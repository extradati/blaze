import * as Location from "expo-location";
import { normalize } from "./compass";

/** Nothing to ask on native: the compass needs no permission (true north uses the location one, already given). */
export async function requestHeadingPermission(): Promise<void> {}

/** Reports the compass heading (degrees clockwise from north, true north when known). Returns a stop function. Errors are ignored: no cone. */
export function watchHeading(onHeading: (deg: number) => void): () => void {
  let stopped = false;
  let sub: Location.LocationSubscription | null = null;
  Location.watchHeadingAsync(({ trueHeading, magHeading }) => onHeading(normalize(trueHeading >= 0 ? trueHeading : magHeading)))
    .then((s) => (stopped ? s.remove() : (sub = s)), () => {});
  return () => {
    stopped = true;
    sub?.remove();
  };
}
