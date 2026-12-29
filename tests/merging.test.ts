import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { codeOf, groupId, makeRoom } from "./game";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const five = ["A", "B", "C", "D", "E"];

function atReveal(texts: string[], names = five) {
  const game = makeRoom(names);
  game.start();
  game.answer(...texts);
  expect(game.room.phase).toBe("reveal");
  return game;
}

describe("merge votes", () => {
  it("merges when more than half of the voters say yes, then scores the pair", () => {
    const { room, players, propose, vote, scores } = atReveal(["chai", "tea", "x", "y", "z"]);
    propose(players[0], "chai", "tea");
    vote(players[2], true);
    vote(players[3], true);
    vote(players[4], false);
    expect(room.groups.map((g) => g.labels)).toContainEqual(["chai", "tea"]);
    vi.advanceTimersByTime(30_000);
    expect(room.phase).toBe("scores");
    expect(scores()).toEqual([3, 3, 0, 0, 0]);
  });

  it("lets only connected players in neither group vote", () => {
    const { room, players, propose, vote } = atReveal(["chai", "tea", "x", "y", "z"]);
    propose(players[0], "chai", "tea");
    expect(codeOf(() => vote(players[0], true))).toBe("not_eligible");
    expect(codeOf(() => vote(players[1], true))).toBe("not_eligible");
    expect(room.viewFor(players[2]).vote).toMatchObject({ voterIds: ["p3", "p4", "p5"], yesNeeded: 2, canVote: true });
  });

  it("rejects a tie", () => {
    const { room, players, propose, vote } = atReveal(["chai", "tea", "x", "y"], five.slice(0, 4));
    propose(players[0], "chai", "tea");
    vote(players[2], true);
    vote(players[3], false);
    expect(room.viewFor(players[0]).lastVote).toMatchObject({ accepted: false, yes: 1, voters: 2 });
    expect(room.groups).toHaveLength(4);
  });

  it("rejects at once when nobody is allowed to vote", () => {
    const { room, players, propose } = atReveal(["chai", "chai", "tea", "tea"], five.slice(0, 4));
    propose(players[0], "chai", "tea");
    expect(room.viewFor(players[0])).toMatchObject({ vote: null, lastVote: { accepted: false, voters: 0 } });
    expect(room.viewFor(players[0]).timer?.running).toBe(true);
  });

  it("counts people who don't vote as not saying yes", () => {
    const { room, players, propose, vote } = atReveal(["chai", "tea", "x", "y", "z"]);
    propose(players[0], "chai", "tea");
    vote(players[2], true);
    vi.advanceTimersByTime(9_999);
    expect(room.viewFor(players[0]).vote).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(room.viewFor(players[0])).toMatchObject({ vote: null, lastVote: { accepted: false } });
  });

  it("pauses the 30-second reveal while a vote runs", () => {
    const { room, players, propose } = atReveal(["chai", "tea", "x", "y", "z"]);
    vi.advanceTimersByTime(12_000);
    propose(players[0], "chai", "tea");
    vi.advanceTimersByTime(10_000);
    expect(room.viewFor(players[0]).timer).toMatchObject({ remainingMs: 18_000, running: true });
    vi.advanceTimersByTime(17_999);
    expect(room.phase).toBe("reveal");
    vi.advanceTimersByTime(1);
    expect(room.phase).toBe("scores");
  });

  it("runs one vote at a time and one proposal per player per round", () => {
    const { players, propose, vote } = atReveal(["chai", "tea", "x", "y", "z"]);
    propose(players[0], "chai", "tea");
    expect(codeOf(() => propose(players[1], "x", "y"))).toBe("vote_running");
    for (const p of players.slice(2)) vote(p, false);
    expect(codeOf(() => propose(players[0], "x", "y"))).toBe("already_proposed");
    expect(codeOf(() => propose(players[1], "x", "y"))).toBe(null);
  });

  it("never votes twice on a rejected pair", () => {
    const { players, propose, vote } = atReveal(["chai", "tea", "x", "y", "z"]);
    propose(players[0], "chai", "tea");
    for (const p of players.slice(2)) vote(p, false);
    expect(codeOf(() => propose(players[1], "tea", "chai"))).toBe("pair_rejected");
  });

  it("does not use up a proposal that was refused", () => {
    const { players, propose } = atReveal(["chai", "tea", "x", "y", "z"]);
    expect(codeOf(() => propose(players[0], "chai", "chai"))).toBe("bad_request");
    expect(codeOf(() => propose(players[0], "chai", "nope"))).toBe("bad_request");
    expect(codeOf(() => propose(players[0], "chai", "tea"))).toBe(null);
  });

  it("rejects votes for a vote that is over", () => {
    const { room, players, propose, vote } = atReveal(["chai", "tea", "x", "y", "z"]);
    propose(players[0], "chai", "tea");
    const oldId = room.viewFor(players[2]).vote!.id;
    for (const p of players.slice(2)) vote(p, false);
    propose(players[1], "x", "y");
    expect(codeOf(() => room.castVote(players[4], room.phaseId, oldId, true))).toBe("stale");
  });

  it("stops merging once the reveal is over", () => {
    const { room, players } = atReveal(["chai", "tea", "x", "y", "z"]);
    const { phaseId } = room;
    const [a, b] = [groupId(room, "chai"), groupId(room, "tea")];
    vi.advanceTimersByTime(30_000);
    expect(codeOf(() => room.propose(players[0], phaseId, a, b))).toBe("stale");
  });
});

describe("scoring a round", () => {
  it("scores once, after the reveal ends", () => {
    const { room, scores } = atReveal(["chai", "Chai!", "x", "y", "z"]);
    vi.advanceTimersByTime(29_999);
    expect(scores()).toEqual([0, 0, 0, 0, 0]);
    vi.advanceTimersByTime(1);
    expect(room.phase).toBe("scores");
    expect(scores()).toEqual([3, 3, 0, 0, 0]);
    vi.advanceTimersByTime(5_000);
    expect(scores()).toEqual([3, 3, 0, 0, 0]);
  });
});
