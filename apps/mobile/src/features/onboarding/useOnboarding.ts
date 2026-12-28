import { useCallback, useEffect, useState } from "react";
import { usePersistedState } from "@/lib/usePersistedState";

/** Tour steps, in order; each one is about one map button. */
export const TOUR_STEPS = ["locate", "follow", "load"] as const;
export type TourStep = (typeof TOUR_STEPS)[number];

/** Welcome screen, then the button tour. Opens by itself once per device; `open` shows it again. */
export function useOnboarding() {
  const seen = usePersistedState<boolean>("onboarding.seen");
  const [step, setStep] = useState<"welcome" | TourStep | null>(null);

  useEffect(() => {
    if (seen.ready && !seen.value) setStep("welcome");
  }, [seen.ready]); // only once storage is read, not when `seen` is saved below

  const open = useCallback(() => setStep("welcome"), []);

  /** Closes the welcome screen, or the tour at any step. */
  const close = useCallback(() => {
    seen.save(true);
    setStep(null);
  }, [seen.save]);

  const startTour = useCallback(() => {
    seen.save(true);
    setStep(TOUR_STEPS[0]);
  }, [seen.save]);

  /** Goes to the step after `from`. Does nothing if the tour is elsewhere: a slow action may end after the user moved on. */
  const finishStep = useCallback((from: TourStep) => {
    setStep((cur) => (cur === from ? (TOUR_STEPS[TOUR_STEPS.indexOf(from) + 1] ?? null) : cur));
  }, []);

  return { step, open, close, startTour, finishStep };
}
