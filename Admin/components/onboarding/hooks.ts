import { useCallback, useEffect, useRef, useState } from "react";

import { getOnboardingErrorMessage } from "@/components/onboarding/errors";
import { useAuth } from "@/contexts/AuthContext";
import { OnboardingError } from "@/services/auth/onboardingService";

const RESEND_SECONDS = 60;

/** Runs one action at a time and turns failures into a message safe to show. */
export function useSubmit(toMessage: (error: unknown) => string = getOnboardingErrorMessage) {
  const { refreshAdminState } = useAuth();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(toMessage(failure));
      if (failure instanceof OnboardingError && failure.code === "step_not_available") {
        await refreshAdminState().catch((refreshFailure) => setError(toMessage(refreshFailure)));
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return { busy, error, run, setError };
}

/** Counts from a deadline, so a throttled background tab still shows the right time. */
export function useResendCountdown(startImmediately: boolean) {
  const [now, setNow] = useState(() => Date.now());
  const [endsAt, setEndsAt] = useState(() => (startImmediately ? Date.now() + RESEND_SECONDS * 1000 : 0));

  useEffect(() => {
    if (endsAt <= Date.now()) return;
    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= endsAt) clearInterval(interval);
    }, 500);
    return () => clearInterval(interval);
  }, [endsAt]);

  const restart = useCallback(() => {
    const current = Date.now();
    setNow(current);
    setEndsAt(current + RESEND_SECONDS * 1000);
  }, []);

  return { restart, secondsLeft: Math.max(0, Math.ceil((endsAt - now) / 1000)) };
}
