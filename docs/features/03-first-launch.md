# 03 — First launch

- Welcome screen, once per device (AsyncStorage key `onboarding.seen`): what the app does, then "Show me how" (starts the tour) or "Skip".
- Tour of the map buttons: the map is dimmed, one button is highlighted and the user presses it for real. Order: show my location, follow my location (on, then off again), load a GPX file.
- A step ends when its action works; closing the file picker also ends the last one. If location fails, the error shows in the bubble. "Next" and "Skip tour" always work, so nobody gets stuck.
- The "?" button (bottom left) opens the welcome screen again.
- Location permission is requested only when a location button is pressed. If already granted, the map still opens on the user.

Code: `src/features/onboarding`. Tests: `e2e/onboarding.spec.ts`; the other tests start with the welcome screen already seen (`e2e/test.ts`).
