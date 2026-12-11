import { expect, test } from "./test";
import { angleDiff, headingFromOrientation } from "../src/features/location/compass";
import { userLocationGeoJSON } from "../src/features/location/geo";

test("angleDiff takes the short way round", () => {
  expect(angleDiff(10, 350)).toBe(20);
  expect(angleDiff(90, 270)).toBe(180);
  expect(angleDiff(45, 45)).toBe(0);
});

test("heading from alpha (counter-clockwise) only when absolute", () => {
  expect(headingFromOrientation({ alpha: 270, absolute: true })).toBe(90); // phone top points east
  expect(headingFromOrientation({ alpha: 0, absolute: true })).toBe(0);
  expect(headingFromOrientation({ alpha: 270, absolute: false })).toBeNull(); // relative to an arbitrary start
  expect(headingFromOrientation({ alpha: null, absolute: true })).toBeNull();
});

test("heading from iOS webkitCompassHeading (clockwise)", () => {
  expect(headingFromOrientation({ alpha: 123, webkitCompassHeading: 45 })).toBe(45);
  expect(headingFromOrientation({ alpha: 123, webkitCompassHeading: -1 })).toBeNull(); // not calibrated
});

test("heading follows a turned screen", () => {
  expect(headingFromOrientation({ alpha: 0, absolute: true }, 90)).toBe(90); // landscape: screen top is the phone's side
  expect(headingFromOrientation({ webkitCompassHeading: 300, alpha: null }, 90)).toBe(30);
});

test("cone only for a live position with a known heading", () => {
  const pos = { center: [7.75, 46.02] as [number, number], accuracy: 10, time: 0 };
  const kinds = (fc: GeoJSON.FeatureCollection) => fc.features.map((f) => f.properties?.kind);
  expect(kinds(userLocationGeoJSON(pos, false, 90))).toEqual(["accuracy", "heading", "dot"]);
  expect(userLocationGeoJSON(pos, false, 90).features[1].properties?.heading).toBe(90);
  expect(kinds(userLocationGeoJSON(pos, false, null))).toEqual(["accuracy", "dot"]);
  expect(kinds(userLocationGeoJSON(pos, true, 90))).toEqual(["dot"]);
});
