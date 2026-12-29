import type { TimerView } from "../shared/types";

/** A countdown the server can freeze and continue. */
export class PausableTimer {
  private handle: NodeJS.Timeout | null = null;
  private endsAt = 0;
  private left: number;

  constructor(
    readonly totalMs: number,
    private readonly onDone: () => void,
  ) {
    this.left = totalMs;
  }

  get running(): boolean {
    return this.handle !== null;
  }

  get remainingMs(): number {
    return this.running ? Math.max(0, this.endsAt - Date.now()) : this.left;
  }

  resume(): void {
    if (this.running) return;
    this.endsAt = Date.now() + this.left;
    this.handle = setTimeout(() => {
      this.handle = null;
      this.left = 0;
      this.onDone();
    }, this.left);
  }

  pause(): void {
    if (!this.handle) return;
    this.left = this.remainingMs;
    clearTimeout(this.handle);
    this.handle = null;
  }

  view(): TimerView {
    return { remainingMs: this.remainingMs, totalMs: this.totalMs, running: this.running };
  }
}
