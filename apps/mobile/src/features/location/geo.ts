import type { LngLat } from "@/features/map/config";
import type { UserPosition } from "./types";

const EARTH_RADIUS_M = 6_371_008.8;

/** Polygon ring approximating a circle of radiusM metres around center. */
export function circleRing([lng, lat]: LngLat, radiusM: number, steps = 64): LngLat[] {
  const dLat = (radiusM / EARTH_RADIUS_M) * (180 / Math.PI);
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  const ring = Array.from({ length: steps }, (_, i): LngLat => {
    const a = (2 * Math.PI * i) / steps;
    return [lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)];
  });
  return [...ring, ring[0]];
}

/** Live position: dot + accuracy circle, + direction cone when the heading is known. Stale (saved) position: grey dot only. */
export function userLocationGeoJSON(pos: UserPosition | null, stale = false, heading: number | null = null): GeoJSON.FeatureCollection {
  if (!pos) return { type: "FeatureCollection", features: [] };
  const dot: GeoJSON.Feature = { type: "Feature", properties: { kind: "dot", stale }, geometry: { type: "Point", coordinates: pos.center } };
  if (stale) return { type: "FeatureCollection", features: [dot] };
  return {
    type: "FeatureCollection",
    features: [
      { type: "Feature", properties: { kind: "accuracy" }, geometry: { type: "Polygon", coordinates: [circleRing(pos.center, pos.accuracy)] } },
      ...(heading === null ? [] : [{ type: "Feature" as const, properties: { kind: "heading", heading }, geometry: { type: "Point" as const, coordinates: pos.center } }]),
      dot,
    ],
  };
}

/** Great-circle distance in metres (haversine). */
export function distanceM([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lng2 - lng1) * r) / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}
