import type { NextRound, RoomView } from "../../../shared/types";
import { Avatar } from "../Avatar";
import { leaveRoom, send, setNotice, useGame } from "../net";
import { Button, listNames, RoundHeader, Screen, Title } from "../ui";
import { useCountdown } from "../useCountdown";

const levelLooks = ["", "bg-sky", "bg-sun", "bg-pink"];
const levelNotes = ["", "Narrow prompts", "Broader prompts", "Wide open prompts"];

export function Scores({ view }: { view: RoomView }) {
  const { viewAt } = useGame();
  const left = useCountdown(view.timer, viewAt);
  const gained = view.roundPoints ?? {};
  const ranked = view.players.filter((p) => p.playing).sort((a, b) => b.score - a.score);
  const scorers = ranked.filter((p) => gained[p.id]);
  const seconds = Math.ceil(left / 1000);
  const compact = ranked.length > 7;

  async function next() {
    const reply = await send("next", { phaseId: view.phaseId });
    if (!reply.ok && reply.error !== "stale") setNotice(reply.message);
  }

  return (
    <Screen
      dock={
        <div className="flex flex-col gap-3">
          {view.nextRound?.levelUp ? (
            <LevelUp next={view.nextRound} seconds={seconds} />
          ) : (
            <p className="text-center font-bold">
              {view.nextRound ? "Next round" : "Final result"} in {seconds}
            </p>
          )}
          {view.me.isHost && <Button onClick={next}>{view.nextRound ? "Next round" : "See final result"}</Button>}
        </div>
      }
    >
      <RoundHeader view={view} />
      <Title className="text-4xl">
        {gained[view.me.id]
          ? "You found your match"
          : scorers.length === 0
            ? "Nobody matched"
            : scorers.length === 2
              ? `${listNames(scorers.map((p) => p.name))} matched`
              : `${scorers.length} players matched`}
      </Title>

      <ol data-testid="scores" className="flex flex-col rounded-3xl border-3 border-ink bg-white px-3 py-2 shadow-hard-lg">
        {ranked.map((p) => {
          const rank = ranked.findIndex((other) => other.score === p.score) + 1;
          return (
            <li
              key={p.id}
              className={`flex items-center gap-3 px-1 text-xl leading-tight font-extrabold ${compact ? "min-h-11" : "min-h-14"}`}
            >
              <span className="w-6 text-center tabular-nums">{rank}</span>
              <Avatar
                index={p.avatar}
                mood={!p.connected ? "asleep" : gained[p.id] ? "happy" : "idle"}
                className={compact ? "size-9" : "size-11"}
              />
              <span className="min-w-0 flex-1 wrap-anywhere">
                {p.name}
                {p.id === view.me.id && <span className="text-base font-semibold"> (you)</span>}
              </span>
              {gained[p.id] && (
                <span className="animate-pop -rotate-3 rounded-full border-3 border-ink bg-lime px-2.5 text-lg leading-snug">
                  +{gained[p.id]}
                </span>
              )}
              <span className="w-10 text-right text-2xl tabular-nums">
                {p.score}
                <span className="sr-only"> points</span>
              </span>
            </li>
          );
        })}
      </ol>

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

/** Wears the next level's colour, as a warning of what's coming. */
function LevelUp({ next, seconds }: { next: NextRound; seconds: number }) {
  return (
    <section
      className={`-rotate-1 animate-rise rounded-2xl border-3 border-ink px-4 pt-3 pb-2.5 shadow-hard ${levelLooks[next.level] ?? "bg-white"}`}
    >
      <h2 className="font-display text-2xl leading-tight font-extrabold">
        Level {next.level} in {seconds}
      </h2>
      <p className="leading-snug font-semibold">
        {levelNotes[next.level] ?? "Harder prompts"}, and only {next.seconds} seconds to write.
      </p>
    </section>
  );
}
