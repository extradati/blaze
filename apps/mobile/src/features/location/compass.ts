/** Smallest angle in degrees between two headings (0–180). */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** Degrees in [0, 360), rounded. */
export const normalize = (deg: number) => ((Math.round(deg) % 360) + 360) % 360;

type Orientation = { alpha: number | null; absolute?: boolean; webkitCompassHeading?: number };

/**
 * Compass heading (degrees clockwise from north) of the top of the screen, from a browser orientation event.
 * iOS Safari gives `webkitCompassHeading`; other browsers give `alpha` (counter-clockwise), which is a compass
 * only when `absolute`. `screenAngle`: how far the screen content is turned (screen.orientation.angle).
 * Null when the event has no usable compass data.
 */
export function headingFromOrientation(e: Orientation, screenAngle = 0): number | null {
  if (typeof e.webkitCompassHeading === "number" && e.webkitCompassHeading >= 0) return normalize(e.webkitCompassHeading + screenAngle);
  if (e.absolute && typeof e.alpha === "number") return normalize(360 - e.alpha + screenAngle);
  return null;
}
