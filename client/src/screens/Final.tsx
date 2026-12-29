import type { RoomView } from "../../../shared/types";
import { Avatar } from "../Avatar";
import { leaveRoom, send, setNotice } from "../net";
import { Button, listNames, points, Screen, Title, Waiting } from "../ui";

export function Final({ view }: { view: RoomView }) {
  const { final } = view;
  if (!final) return null;
  const find = (id: string) => final.standings.find((s) => s.id === id)!;
  const winners = final.winnerIds.map(find);
  const top = winners[0]?.score ?? 0;
  // With no points on the board there is a tie, but nothing to celebrate.
  const nobodyScored = top === 0;
  const host = view.players.find((p) => p.isHost);

  async function again() {
    const reply = await send("playAgain", { phaseId: view.phaseId });
    if (!reply.ok && reply.error !== "stale") setNotice(reply.message);
  }

  return (
    <Screen
      dock={
        view.me.isHost ? (
          <Button onClick={again}>Play again</Button>
        ) : (
          <Waiting>{host?.name ?? "The host"} can start another game</Waiting>
        )
      }
    >
      <section className="flex flex-col items-center gap-3 pt-2 text-center">
        <span
          aria-hidden="true"
          className="-rotate-3 rounded-full border-3 border-ink bg-sun px-4 py-1 text-sm font-extrabold tracking-widest uppercase shadow-hard-sm"
        >
          Game over
        </span>
        <div className="flex flex-wrap justify-center gap-1">
          {winners.map((w, i) => (
            <span key={w.id} className="animate-pop" style={{ animationDelay: `${i * 90}ms` }}>
              <Avatar
                index={w.avatar}
                mood={nobodyScored ? "idle" : "happy"}
                className={`${nobodyScored ? "" : "animate-bob"} ${winners.length > 4 ? "size-16" : winners.length > 1 ? "size-24" : "size-36"}`}
              />
            </span>
          ))}
        </div>
        <Title className="text-[clamp(2.25rem,10vw,3.5rem)] wrap-anywhere">
          <span data-testid="winner">
            {nobodyScored
              ? "Nobody scored this time"
              : `${listNames(winners.map((w) => w.name))} ${winners.length > 1 ? "share the win" : "wins"}`}
          </span>
        </Title>
        {!nobodyScored && (
          <p className="rounded-full border-3 border-ink bg-white px-4 py-1 text-xl leading-snug font-extrabold">
            {winners.length > 1 ? `${points(top)} each` : points(top)}
          </p>
        )}
      </section>

      <section
        data-testid="best-pair"
        className="flex flex-col gap-3 rounded-3xl border-3 border-ink bg-lime p-5 shadow-hard-lg"
      >
        <h2 className="font-display text-2xl leading-none font-extrabold">
          {final.bestPairs.length > 1 ? "Pairs that matched most" : "Pair that matched most"}
        </h2>
        {final.bestPairs.length === 0 && <p className="font-semibold">No two players matched in this game.</p>}
        <ul className="flex flex-col gap-3">
          {final.bestPairs.map((pair) => {
            const [a, b] = [find(pair.a), find(pair.b)];
            return (
              <li key={pair.a + pair.b} className="flex items-center gap-3">
                <span className="flex -space-x-1">
                  <Avatar index={a.avatar} mood="happy" look={1} className="size-12 animate-from-left" />
                  <Avatar index={b.avatar} mood="happy" look={-1} className="size-12 animate-from-right" />
                </span>
                <span className="leading-tight font-semibold">
                  <span className="block font-display text-xl leading-tight font-extrabold wrap-anywhere">
                    {a.name} and {b.name}
                  </span>
                  {pair.count === 1 ? "Matched once" : `Matched ${pair.count} times`}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <ol className="flex flex-col rounded-3xl border-3 border-ink bg-white px-4 py-2 text-xl font-extrabold shadow-hard">
        {final.standings.map((s) => (
          <li key={s.id} className="flex min-h-11 items-center gap-3 leading-tight">
            <span className="w-6 text-center tabular-nums">
              {final.standings.findIndex((other) => other.score === s.score) + 1}
            </span>
            <Avatar index={s.avatar} className="size-9" />
            <span className="min-w-0 flex-1 wrap-anywhere">{s.name}</span>
            <span className="tabular-nums">
              {s.score}
              <span className="sr-only"> points</span>
            </span>
          </li>
        ))}
      </ol>

      <button
        type="button"
        onClick={leaveRoom}
        className="min-h-11 self-center px-4 font-bold underline decoration-3 underline-offset-4"
      >
        Leave room
      </button>
    </Screen>
  );
}
