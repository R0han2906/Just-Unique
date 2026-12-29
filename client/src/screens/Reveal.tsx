import { useEffect, useRef, useState } from "react";
import type { AnswerGroup, PublicPlayer, RoomView, VoteView } from "../../../shared/types";
import { Avatar } from "../Avatar";
import { leaveRoom, send, setNotice, useGame } from "../net";
import { Button, listNames, RoundHeader, Screen, TimerBar, Title, Waiting } from "../ui";
import { useCountdown } from "../useCountdown";

export function Reveal({ view }: { view: RoomView }) {
  const { viewAt } = useGame();
  const left = useCountdown(view.timer, viewAt);
  const [picked, setPicked] = useState<string[]>([]);

  const groups = view.groups ?? [];
  const chosen = picked.filter((id) => groups.some((g) => g.id === id));
  const blocked = chosen.length === 2 && view.blockedPairs.some((pair) => chosen.every((id) => pair.includes(id)));
  const canPick = view.me.playing && !view.me.usedProposal && !view.vote && groups.length > 1;
  const playerOf = (id: string) => view.players.find((p) => p.id === id);
  const blanks = view.blankIds.map(playerOf).filter((p) => p !== undefined);

  function toggle(id: string) {
    setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen.slice(-1), id]);
  }

  async function propose() {
    const reply = await send("propose", { phaseId: view.phaseId, a: chosen[0], b: chosen[1] });
    setPicked([]);
    if (!reply.ok) setNotice(reply.message);
  }

  const hint = !view.me.playing
    ? "You’re in from the next round."
    : groups.length < 2
      ? "Nothing to merge this time."
      : view.me.usedProposal
        ? "You’ve used your merge for this round."
        : blocked
          ? "The group already said no to this pair."
          : chosen.length === 1
            ? "Now tap the answer it matches."
            : "Same thing, different words? Tap both answers.";

  return (
    <Screen
      dock={
        <div className="flex flex-col gap-3">
          <p role="status" className="text-center text-lg leading-snug font-bold empty:hidden">
            {view.lastVote &&
              !view.vote &&
              (view.lastVote.accepted
                ? `Merged: ${view.lastVote.a} and ${view.lastVote.b}`
                : `Not merged: ${view.lastVote.a} and ${view.lastVote.b}`)}
          </p>
          {view.vote ? (
            <Vote key={view.vote.id} view={view} vote={view.vote} />
          ) : chosen.length === 2 && !blocked && canPick ? (
            <Button className="animate-pop" onClick={propose}>
              Ask to merge
            </Button>
          ) : (
            <Waiting>{hint}</Waiting>
          )}
        </div>
      }
    >
      <RoundHeader view={view} />
      <TimerBar left={left} total={view.timer?.totalMs ?? 0} held={view.vote !== null} />
      <Title className="text-3xl">{view.round?.prompt}</Title>

      <ul data-testid="groups" className="flex flex-col gap-3">
        {groups.map((group, i) => {
          const inVote = view.vote !== null && (view.vote.a === group.id || view.vote.b === group.id);
          const isChosen = chosen.includes(group.id);
          const isPair = group.playerIds.length === 2;
          const className = `flex min-h-18 w-full animate-pop items-center gap-3 rounded-2xl border-3 border-ink py-2.5 pr-3 pl-2.5 text-left transition-[translate,box-shadow,background-color,opacity] duration-100 ${
            isChosen || inVote ? "-translate-0.5 bg-lilac shadow-hard-lg" : `shadow-hard ${isPair ? "bg-lime" : "bg-white"}`
          } ${view.vote && !inVote ? "opacity-50" : ""}`;
          const style = { animationDelay: `${i * 70}ms` };
          const content = <Answer group={group} players={group.playerIds.map(playerOf).filter((p) => p !== undefined)} />;
          return (
            <li key={`${group.id}:${group.labels.length}`}>
              {canPick ? (
                <button
                  type="button"
                  aria-pressed={isChosen}
                  onClick={() => toggle(group.id)}
                  className={className}
                  style={style}
                >
                  {content}
                </button>
              ) : (
                <div className={className} style={style}>
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {blanks.length > 0 && (
        <p className="flex items-center gap-3 px-1 font-semibold">
          <span className="flex -space-x-3">
            {blanks.map((p) => (
              <Avatar key={p.id} index={p.avatar} mood={p.connected ? "idle" : "asleep"} className="size-9" />
            ))}
          </span>
          No answer: {listNames(blanks.map((p) => p.name))}
        </p>
      )}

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

function Answer({ group, players }: { group: AnswerGroup; players: PublicPlayer[] }) {
  const isPair = players.length === 2;
  return (
    <>
      <span className={`flex min-w-20 justify-center ${isPair ? "-space-x-1" : "-space-x-5"}`}>
        {players.slice(0, 4).map((p, i) => (
          <Avatar
            key={p.id}
            index={p.avatar}
            mood={isPair ? "happy" : "idle"}
            look={isPair ? (i === 0 ? 1 : -1) : 0}
            className={`size-11 ${isPair ? (i === 0 ? "animate-from-left" : "animate-from-right") : ""}`}
          />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-2xl leading-tight font-extrabold wrap-anywhere">
          {group.labels.join(" + ")}
        </span>
        <span className="block leading-tight font-semibold">{listNames(players.map((p) => p.name))}</span>
      </span>
      {isPair ? (
        <span className="-rotate-3 rounded-full border-3 border-ink bg-white px-2.5 py-1 text-lg leading-none font-extrabold whitespace-nowrap">
          +3 each
        </span>
      ) : (
        <span className="px-2 text-xl leading-none font-extrabold">0</span>
      )}
    </>
  );
}

function Vote({ view, vote }: { view: RoomView; vote: VoteView }) {
  const { viewAt } = useGame();
  const left = useCountdown(vote.timer, viewAt);
  const panel = useRef<HTMLDivElement>(null);
  const labelOf = (id: string) => view.groups?.find((g) => g.id === id)?.labels.join(" + ");
  const names = (ids: string[]) => ids.map((id) => view.players.find((p) => p.id === id)?.name ?? "");

  // Focus the panel, not a button, so an Enter meant for something else can't cast a vote.
  useEffect(() => panel.current?.focus({ preventScroll: true }), []);

  async function cast(yes: boolean) {
    const reply = await send("vote", { phaseId: view.phaseId, voteId: vote.id, yes });
    if (!reply.ok && reply.error !== "stale") setNotice(reply.message);
  }

  return (
    <div
      ref={panel}
      tabIndex={-1}
      role="group"
      aria-labelledby="vote-question"
      data-testid="vote"
      className="flex animate-rise flex-col gap-4 rounded-3xl border-3 border-ink bg-white p-4 shadow-hard-lg"
    >
      <p id="vote-question" className="font-display text-2xl leading-tight font-extrabold wrap-anywhere">
        Is “{labelOf(vote.a)}” the same as “{labelOf(vote.b)}”?
      </p>
      <TimerBar left={left} total={vote.timer.totalMs} />
      {vote.canVote && vote.myVote === null ? (
        <div className="grid grid-cols-2 gap-4">
          <Button tone="bg-lime" onClick={() => cast(true)}>
            Yes
          </Button>
          <Button tone="bg-coral" onClick={() => cast(false)}>
            No
          </Button>
        </div>
      ) : (
        <p className="flex min-h-15 items-center text-lg leading-snug font-semibold">
          {vote.canVote
            ? `You said ${vote.myVote ? "yes" : "no"}. ${vote.votedCount} of ${vote.voterIds.length} have voted.`
            : `${listNames(names(vote.voterIds))} ${vote.voterIds.length === 1 ? "decides" : "decide"}. It needs ${vote.yesNeeded} yes.`}
        </p>
      )}
    </div>
  );
}
