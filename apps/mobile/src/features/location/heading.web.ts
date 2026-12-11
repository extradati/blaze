import { headingFromOrientation } from "./compass";

type IOSOrientationEvent = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<"granted" | "denied"> };

/** iOS Safari only gives compass data after asking, and only from a tap: call it at the start of a press handler, before any await. */
export async function requestHeadingPermission(): Promise<void> {
  const E = (globalThis as { DeviceOrientationEvent?: IOSOrientationEvent }).DeviceOrientationEvent;
  await E?.requestPermission?.().catch(() => {});
}

/**
 * Reports the compass heading of the top of the screen (degrees clockwise from north). Returns a stop function.
 * Android Chrome: `deviceorientationabsolute`; iOS Safari: `webkitCompassHeading` on `deviceorientation`.
 * No compass (most desktops): never reports.
 */
export function watchHeading(onHeading: (deg: number) => void): () => void {
  const type = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
  const listener = (e: Event) => {
    const h = headingFromOrientation(e as DeviceOrientationEvent & { webkitCompassHeading?: number }, screen.orientation?.angle ?? 0);
    if (h !== null) onHeading(h);
  };
  window.addEventListener(type, listener);
  return () => window.removeEventListener(type, listener);
}
