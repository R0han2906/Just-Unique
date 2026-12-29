import { QRCodeSVG } from "qrcode.react";
import type { PublicPlayer, RoomView } from "../../../shared/types";
import { Avatar } from "../Avatar";
import { joinLink, leaveRoom, send, setNotice } from "../net";
import { Button, Screen, tileColors, Title, Waiting } from "../ui";

const tilts = ["-rotate-3", "rotate-2", "-rotate-2", "rotate-3"];

export function Lobby({ view }: { view: RoomView }) {
  const here = view.players.filter((p) => p.connected).length;
  const missing = Math.max(0, view.minPlayers - here);
  const emptySeats = Math.max(0, view.minPlayers - view.players.length);
  const host = view.players.find((p) => p.isHost);
  const link = joinLink(view.code);

  const tagsOf = (p: PublicPlayer) =>
    [p.id === view.me.id && "You", p.isHost && "Host", !p.connected && "Offline"].filter(Boolean).join(" · ");

  async function start() {
    const reply = await send("start", { phaseId: view.phaseId });
    if (!reply.ok) setNotice(reply.message);
  }

  async function share() {
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "Just Unique", text: `Join room ${view.code}`, url: link });
      } else {
        await navigator.clipboard.writeText(link);
        setNotice("Link copied.");
      }
    } catch (error) {
      // Closing the share sheet is not a failure. Anything else: show the link so it can be copied by hand.
      if ((error as Error).name !== "AbortError") setNotice(link);
    }
  }

  async function remove(id: string) {
    const reply = await send("removeOffline", { id });
    if (!reply.ok) setNotice(reply.message);
  }

  return (
    <Screen
      dock={
        view.me.isHost ? (
          <Button disabled={missing > 0} onClick={start}>
            {missing > 0 ? `Need ${missing} more to start` : "Start game"}
          </Button>
        ) : (
          <Waiting>
            {missing > 0 ? `Need ${missing} more to start` : `Waiting for ${host?.name ?? "the host"} to start`}
          </Waiting>
        )
      }
    >
      <section className="flex flex-col gap-3">
        <Title className="text-2xl">Friends join with this code</Title>
        <p data-testid="code" className="grid grid-cols-4 gap-3 px-1">
          <span className="sr-only">{view.code.split("").join(" ")}</span>
          {view.code.split("").map((letter, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={`flex aspect-square animate-pop items-center justify-center rounded-3xl border-3 border-ink pt-1 font-display text-[clamp(3rem,17vw,5rem)] leading-none font-extrabold shadow-hard ${tileColors[i]} ${tilts[i]}`}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              {letter}
            </span>
          ))}
        </p>
      </section>

      <section className="flex items-center gap-4 rounded-3xl border-3 border-ink bg-white p-3 shadow-hard">
        <QRCodeSVG
          value={link}
          size={120}
          fgColor="#17141f"
          title={`QR code to join room ${view.code}`}
          className="shrink-0"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <p className="leading-snug font-semibold">Scan it with a phone camera, or send the link.</p>
          <Button kind="quiet" tone="bg-sun" onClick={share}>
            Share link
          </Button>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-display text-2xl leading-none font-extrabold">
          {view.players.length} of {view.maxPlayers} players
        </h2>
        <ul data-testid="players" className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-5">
          {view.players.map((p) => (
            <li key={p.id} className="flex animate-pop flex-col items-center gap-1 text-center leading-tight">
              <Avatar index={p.avatar} mood={p.connected ? "happy" : "asleep"} className="size-16" />
              <span className="max-w-full font-bold wrap-anywhere">{p.name}</span>
              {tagsOf(p) && (
                <span className="rounded-full bg-ink px-2 py-0.5 text-xs font-bold text-white">{tagsOf(p)}</span>
              )}
              {view.me.isHost && !p.connected && (
                <button
                  type="button"
                  className="min-h-11 rounded-xl border-3 border-ink bg-white px-3 text-sm font-bold shadow-hard-sm"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => remove(p.id)}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
          {Array.from({ length: emptySeats }, (_, i) => (
            <li key={i} aria-hidden="true" className="flex flex-col items-center gap-1 text-center leading-tight">
              <span className="flex size-16 items-center justify-center rounded-full border-3 border-dashed border-ink bg-white/40 text-2xl font-extrabold">
                ?
              </span>
              <span className="font-semibold">Waiting</span>
            </li>
          ))}
        </ul>
      </section>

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
