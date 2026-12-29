import { useEffect, useState } from "react";
import type { TimerView } from "../../shared/types";

/** Milliseconds left on a server timer, updated ten times a second. */
export function useCountdown(timer: TimerView | null, receivedAt: number): number {
  const [now, setNow] = useState(() => performance.now());

  useEffect(() => {
    if (!timer?.running) return;
    const id = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(id);
  }, [timer, receivedAt]);

  if (!timer) return 0;
  if (!timer.running) return timer.remainingMs;
  return Math.max(0, Math.min(timer.remainingMs, timer.remainingMs - (now - receivedAt)));
}
