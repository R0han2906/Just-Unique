import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { RoomView } from "../../shared/types";
import { Avatar } from "./Avatar";

/** One colour per letter of a room code, the same on every screen. */
export const tileColors = ["bg-pink", "bg-sun", "bg-sky", "bg-lilac"];

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  kind?: "main" | "quiet";
  /** Background class. Without it, a main button takes the page's action colour. */
  tone?: string;
}

/** Chunky and outlined. It lifts on hover and sinks into its shadow when pressed. */
export function Button({ kind = "main", tone, className = "", ...props }: ButtonProps) {
  const look =
    kind === "main"
      ? `min-h-15 px-5 text-2xl shadow-hard enabled:hover:-translate-0.5 enabled:hover:shadow-hard-lg enabled:active:translate-1 enabled:active:shadow-none disabled:border-dashed disabled:bg-white/60 disabled:shadow-none ${tone ?? "bg-action"}`
      : `min-h-12 px-3 text-lg shadow-hard-sm enabled:active:translate-0.5 enabled:active:shadow-none disabled:opacity-60 ${tone ?? "bg-white"}`;
  return (
    <button
      type="button"
      className={`flex w-full items-center justify-center gap-2 rounded-2xl border-3 border-ink py-1 text-center font-display leading-tight font-extrabold text-ink transition-[translate,box-shadow] duration-100 ${look} ${className}`}
      {...props}
    />
  );
}

/** Takes the main button's place when there is nothing to press. */
export function Waiting({ children }: { children: ReactNode }) {
  return (
    <p className="flex min-h-15 items-center justify-center rounded-2xl border-3 border-dashed border-ink bg-white/60 px-5 py-2 text-center text-lg leading-tight font-bold text-balance">
      {children}
    </p>
  );
}

/** One column on every device. `dock` holds the main action in a bar within thumb reach. */
export function Screen({ children, dock }: { children: ReactNode; dock?: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-6">
        {children}
      </main>
      {dock && (
        <div className="sticky bottom-0 z-10 border-t-3 border-ink bg-page transition-colors duration-500">
          <div className="mx-auto w-full max-w-xl px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">{dock}</div>
        </div>
      )}
    </div>
  );
}

/** Moves focus to the new screen's title, so Tab starts from the top and screen readers announce it. */
export function Title({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <h1
      ref={ref}
      tabIndex={-1}
      className={`font-display leading-[1.02] font-extrabold tracking-tight text-balance ${className}`}
    >
      {children}
    </h1>
  );
}

export function RoundHeader({ view }: { view: RoomView }) {
  const me = view.players.find((p) => p.id === view.me.id)!;
  return (
    <header className="flex items-center justify-between gap-3">
      <p className="flex items-center gap-2.5 leading-none font-extrabold">
        <span className="rounded-full bg-ink px-3 py-1.5 text-sm tracking-wide text-white uppercase">
          Level {view.round?.level}
        </span>
        <span>
          Round {view.round?.number} of {view.round?.total}
        </span>
      </p>
      <p className="flex items-center gap-1.5 rounded-full border-3 border-ink bg-white py-0.5 pr-3 pl-1 leading-none font-extrabold shadow-hard-sm">
        <Avatar index={me.avatar} className="size-8" />
        <span className="sr-only">Your score: </span>
        <span className="text-xl tabular-nums">{me.score}</span>
      </p>
    </header>
  );
}

export function TimerBar({ left, total, held = false }: { left: number; total: number; held?: boolean }) {
  const seconds = Math.ceil(left / 1000);
  const urgent = !held && seconds <= 5;
  return (
    <div className={`flex items-center gap-3 transition-opacity ${held ? "opacity-50" : ""}`}>
      <span
        data-testid="timer"
        aria-hidden="true"
        className={`w-14 text-center font-display text-5xl leading-none font-extrabold tabular-nums ${urgent ? "animate-wiggle" : ""}`}
      >
        {seconds}
      </span>
      <span className="h-6 flex-1 overflow-hidden rounded-full border-3 border-ink bg-white">
        <span
          className={`block h-full origin-left transition-transform duration-100 ease-linear ${urgent ? "bg-coral" : "bg-action"}`}
          style={{ transform: `scaleX(${total ? left / total : 0})` }}
        />
      </span>
      <span role="status" className="sr-only">
        {held ? "Timer on hold" : seconds === 10 || seconds === 5 ? `${seconds} seconds left` : ""}
      </span>
    </div>
  );
}

/** "Asha", "Asha and Ravi", "Asha, Ravi and Meera" */
export function listNames(names: string[]): string {
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

export function points(count: number): string {
  return `${count} ${count === 1 ? "point" : "points"}`;
}
