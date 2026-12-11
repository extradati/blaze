
export type LngLat = [number, number];

// Swap tile provider here (e.g. MapTiler or self-hosted) without touching map components.
export const TILE_SOURCE = {
  tiles: ["a", "b", "c"].map((s) => `https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`),
  tileSize: 256,
  maxzoom: 17,
  attribution:
    'Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Style © <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
};

export const MAP_STYLE = {
  version: 8 as const,
  sources: { topo: { type: "raster" as const, ...TILE_SOURCE } },
  layers: [{ id: "topo", type: "raster" as const, source: "topo" }],
};

export const DEFAULT_VIEW = { center: [10.5, 46.3] as LngLat, zoom: 6 }; // Alps
export const USER_ZOOM = 13;
export const LOCATE_ZOOM = 15;

export const TRACK_PADDING = 60; // px around a track when fitting it on screen

export const USER_LOCATION_SOURCE = "user-location";
export const HEADING_CONE_IMAGE = "heading-cone"; // assets/map/heading-cone.png, 192px with the tip in the middle, drawn at half size
// Shared by web and native renderers.
export const USER_LOCATION_LAYERS = [
  { id: "user-accuracy", type: "fill" as const, filter: ["==", ["get", "kind"], "accuracy"] as any, paint: { "fill-color": "#1a73e8", "fill-opacity": 0.15 } },
  { id: "user-accuracy-edge", type: "line" as const, filter: ["==", ["get", "kind"], "accuracy"] as any, paint: { "line-color": "#1a73e8", "line-opacity": 0.4, "line-width": 1 } },
  {
    id: "user-heading", type: "symbol" as const, filter: ["==", ["get", "kind"], "heading"] as any,
    layout: {
      "icon-image": HEADING_CONE_IMAGE, "icon-size": 0.5, "icon-rotate": ["get", "heading"] as any, "icon-rotation-alignment": "map" as const,
      "icon-pitch-alignment": "map" as const, "icon-allow-overlap": true, "icon-ignore-placement": true,
    },
  },
  { id: "user-dot", type: "circle" as const, filter: ["==", ["get", "kind"], "dot"] as any, paint: { "circle-radius": 7, "circle-color": ["case", ["boolean", ["get", "stale"], false], "#616161", "#1a73e8"] as any, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 } },
];

const kind = (k: string) => ["==", ["get", "kind"], k] as any;
export const TRACK_COLOR = "#e6007e"; // magenta: stands out from OpenTopoMap's red trails and blue water
export const TRACK_SOURCE = "track";
export const TRACK_ARROW_IMAGE = "track-arrow"; // assets/map/track-arrow.png, 48px, drawn at half size
// Order matters: later layers draw on top. Keep below USER_LOCATION_LAYERS.
export const TRACK_LAYERS = [
  { id: "track-casing", type: "line" as const, filter: kind("line"), layout: { "line-join": "round" as const, "line-cap": "round" as const }, paint: { "line-color": "#ffffff", "line-width": 8 } },
  { id: "track-line", type: "line" as const, filter: kind("line"), layout: { "line-join": "round" as const, "line-cap": "round" as const }, paint: { "line-color": TRACK_COLOR, "line-width": 4 } },
  {
    id: "track-arrows", type: "symbol" as const, filter: kind("line"),
    layout: {
      "symbol-placement": "line" as const, "symbol-spacing": 150, "icon-image": TRACK_ARROW_IMAGE, "icon-size": 0.5,
      "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-rotation-alignment": "map" as const,
    },
  },
];
