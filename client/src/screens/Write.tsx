import { useEffect, useRef, useState, type FormEvent } from "react";
import { ANSWER_MAX, type RoomView } from "../../../shared/types";
import { Avatar } from "../Avatar";
import { leaveRoom, send, session, setNotice, useGame } from "../net";
import { Button, RoundHeader, Screen, TimerBar, Title } from "../ui";
import { useCountdown } from "../useCountdown";

export function Write({ view }: { view: RoomView }) {
  const { viewAt } = useGame();
  const left = useCountdown(view.timer, viewAt);
  const { me, round } = view;

  // The half-typed answer survives a refresh. It is stored per phase so it can never reach a later round.
  const draftKey = `ju:draft:${view.code}:${view.phaseId}`;
  const [text, setText] = useState(() => session.get(draftKey) ?? me.answer ?? "");
  const autoSent = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const saved = me.submitted && text.trim() === me.answer;

  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  useEffect(() => () => session.set(draftKey, null), [draftKey]);

  // iPhones lay the keyboard over the page instead of shrinking it, so make sure the input stays visible.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const keepVisible = () => {
      const box = input.current?.getBoundingClientRect();
      if (!box || document.activeElement !== input.current) return;
      if (box.top < viewport.offsetTop || box.bottom > viewport.offsetTop + viewport.height) {
        input.current?.scrollIntoView({ block: "center" });
      }
    };
    viewport.addEventListener("resize", keepVisible);
    return () => viewport.removeEventListener("resize", keepVisible);
  }, []);

  function type(value: string) {
    setText(value);
    session.set(draftKey, value);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return setNotice("Type an answer first.");
    const reply = await send("submit", { phaseId: view.phaseId, text });
    if (!reply.ok && reply.error !== "stale") setNotice(reply.message);
  }

  // Someone still typing when time runs out shouldn't end up with a blank.
  useEffect(() => {
    if (autoSent.current || me.submitted || !me.playing || !view.timer?.running) return;
    if (left > 0 && left < 700 && text.trim()) {
      autoSent.current = true;
      void send("submit", { phaseId: view.phaseId, text });
    }
  });

  return (
    <Screen>
      <RoundHeader view={view} />
      <TimerBar left={left} total={view.timer?.totalMs ?? 0} />

      <div className="relative mt-2 rounded-3xl border-3 border-ink bg-white px-5 pt-7 pb-5 shadow-hard-lg [@media(max-height:30rem)]:px-4 [@media(max-height:30rem)]:pt-5 [@media(max-height:30rem)]:pb-3">
        <span
          aria-hidden="true"
          className="absolute -top-4 left-4 -rotate-3 rounded-full border-3 border-ink bg-action px-3 py-0.5 text-sm font-extrabold tracking-wide uppercase"
        >
          Prompt
        </span>
        <Title className="text-[clamp(1.75rem,8.5vw,2.75rem)] [@media(max-height:30rem)]:text-2xl">
          {round?.prompt}
        </Title>
      </div>

      {me.playing ? (
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            ref={input}
            aria-label="Your answer"
            placeholder="Your answer"
            autoComplete="off"
            enterKeyHint="send"
            maxLength={ANSWER_MAX}
            value={text}
            onChange={(e) => type(e.target.value)}
            className="min-h-16 w-full rounded-2xl border-3 border-ink bg-white px-4 font-display text-2xl font-bold shadow-hard placeholder:font-semibold placeholder:text-ink/60"
          />
          <Button type="submit" disabled={saved}>
            {saved ? "Answer is in" : me.submitted ? "Change answer" : "Submit"}
          </Button>
          <div className="flex min-h-6 items-start justify-between gap-3 leading-snug font-semibold">
            <p role="status">
              {me.submitted &&
                (saved ? "You can still change it until everyone is in." : `Saved for now: ${me.answer || "blank"}`)}
            </p>
            <p aria-hidden="true" className="tabular-nums">
              {[...text].length}/{ANSWER_MAX}
            </p>
          </div>
        </form>
      ) : (
        <p className="rounded-2xl border-3 border-dashed border-ink bg-white/60 px-5 py-4 text-lg font-bold">
          You’re in from the next round.
        </p>
      )}

      <ul
        aria-label="Who has answered"
        className="mt-auto grid grid-cols-5 gap-x-1 gap-y-3 rounded-3xl border-3 border-ink bg-white/70 px-2 py-3"
      >
        {view.players.map((p) => {
          const status = !p.connected ? "offline" : !p.playing ? "next round" : p.submitted ? "done" : "thinking";
          return (
            <li key={p.id} className="flex flex-col items-center gap-0.5 text-center text-sm leading-tight font-semibold">
              <span className="relative">
                <Avatar
                  index={p.avatar}
                  mood={!p.connected ? "asleep" : p.submitted ? "happy" : "think"}
                  className={`size-12 ${p.playing ? "" : "opacity-60"}`}
                />
                {p.submitted && (
                  <svg
                    viewBox="0 0 20 20"
                    aria-hidden="true"
                    className="absolute -right-2 -bottom-1 size-6 animate-pop overflow-visible"
                  >
                    <circle cx="10" cy="10" r="9" fill="#c9f65a" stroke="#17141f" strokeWidth="2.5" />
                    <path
                      d="m6 10.5 2.8 2.8 5.4-6"
                      fill="none"
                      stroke="#17141f"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </span>
              <span className="max-w-full wrap-anywhere">{p.name}</span>
              <span className="sr-only">{status}</span>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={leaveRoom}
        className="min-h-11 self-center px-4 font-bold underline decoration-3 underline-offset-4"
      >
        Leave game
      </button>
    </Screen>
  );
}
