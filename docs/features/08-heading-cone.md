# 08 — Direction cone

While the blue dot follows the user (07), a blue cone starts from the dot and points where the top of the phone points; it turns as the phone turns (like Google Maps).
- Compass: native `Location.watchHeadingAsync` (true north when known, else magnetic); web `deviceorientationabsolute` (Android Chrome) or `webkitCompassHeading` (iOS Safari), corrected for a turned screen (`heading*.ts`, `compass.ts`).
- iOS Safari only gives compass data after asking, from a tap: the locate button asks (`requestHeadingPermission`).
- Runs only while following and in the foreground, like GPS (`useFollowLocation.ts`). Redrawn only for a turn of 2° or more.
- No cone for a saved (grey) position, or on devices without a compass (most desktops).
- Drawn as a map symbol (`assets/map/heading-cone.png`, tip in the image centre) rotated with the map, under the dot.

Tests: `e2e/compass.spec.ts`, `e2e/map.spec.ts` (locate button › a cone shows where the phone points).
