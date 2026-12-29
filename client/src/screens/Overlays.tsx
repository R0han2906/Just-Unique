import type { RoomView } from "../../../shared/types";
import { Avatar } from "../Avatar";
import { playInThisTab, send, setNotice, useGame } from "../net";
import { Button, listNames, Title } from "../ui";

export function Paused({ view }: { view: RoomView }) {
  const gone = view.players.filter((p) => !p.connected);
  const missing = view.minPlayers - (view.players.length - gone.length);
  const host = view.players.find((p) => p.isHost);

  async function end() {
    const reply = await send("endGame", { phaseId: view.phaseId });
    if (!reply.ok && reply.error !== "stale") setNotice(reply.message);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game paused"
      className="fixed inset-0 z-20 flex items-end justify-center overflow-y-auto bg-ink/75 p-5 sm:items-center"
    >
      <div className="flex w-full max-w-md animate-rise flex-col gap-4 rounded-3xl border-3 border-ink bg-white p-6">
        <div className="flex -space-x-2">
          {gone.map((p) => (
            <Avatar key={p.id} index={p.avatar} mood="asleep" className="size-14" />
          ))}
        </div>
        <Title className="text-4xl">Game paused</Title>
        <p className="text-lg leading-snug font-semibold">
          {gone.length > 0 && `${listNames(gone.map((p) => p.name))} dropped out. `}
          {missing === 1 ? "One more player needs" : `${missing} more players need`} to be here. The timer picks up where
          it stopped.
        </p>
        {view.me.isHost ? (
          <Button tone="bg-pink" onClick={end}>
            End game now
          </Button>
        ) : (
          <p className="rounded-2xl border-3 border-dashed border-ink bg-cream px-4 py-3 text-lg leading-snug font-bold">
            {host?.name} can end the game if nobody comes back.
          </p>
        )}
      </div>
    </div>
  );
}

export function OpenElsewhere() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-5">
      <Avatar index={9} mood="asleep" className="size-28 animate-bob" />
      <Title className="text-4xl">You’re playing in another tab</Title>
      <Button onClick={playInThisTab}>Play here instead</Button>
    </main>
  );
}

/** Shown after a refresh, until the server hands the seat back. */
export function Restoring() {
  const { connection } = useGame();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-5 text-center">
      <Avatar index={0} mood="asleep" className="size-28 animate-bob" />
      <p
        role="status"
        className="rounded-2xl border-3 border-ink bg-white px-5 py-3 font-display text-2xl leading-tight font-extrabold shadow-hard"
      >
        {connection === "first" ? "Waking server, up to a minute" : "Finding your seat"}
      </p>
    </main>
  );
}
