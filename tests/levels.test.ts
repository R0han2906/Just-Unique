import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PromptPicker, promptBank } from "../server/prompts";
import { codeOf, makeRoom } from "./game";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const four = ["A", "B", "C", "D"];
type Game = ReturnType<typeof makeRoom>;

/** Plays the current round and moves on to the next phase after scores. */
function playRound(game: Game, ...texts: (string | null)[]) {
  game.answer(...texts);
  if (game.room.phase === "write") vi.advanceTimersByTime(game.room.round!.writeMs);
  expect(game.room.phase).toBe("reveal");
  vi.advanceTimersByTime(30_000);
  expect(game.room.phase).toBe("scores");
  vi.advanceTimersByTime(10_000);
}

describe("levels", () => {
  it("runs 9 rounds at 30, 25 and 20 seconds, then finishes", () => {
    const game = makeRoom(four);
    game.start();
    const seen = [];
    while (game.room.phase !== "final") {
      const { round, timer } = game.room.viewFor(game.players[0]);
      expect(timer?.totalMs).toBe(round!.seconds * 1000);
      expect(promptBank[round!.level]).toContain(round!.prompt);
      seen.push([round!.number, round!.level, round!.seconds]);
      playRound(game, "a", "b", "c", "d");
    }
    expect(seen).toEqual([
      [1, 1, 30],
      [2, 1, 30],
      [3, 1, 30],
      [4, 2, 25],
      [5, 2, 25],
      [6, 2, 25],
      [7, 3, 20],
      [8, 3, 20],
      [9, 3, 20],
    ]);
  });

  it("announces the next level on the scores screen", () => {
    const game = makeRoom(four);
    game.start();
    for (let i = 0; i < 2; i++) playRound(game, "a", "b", "c", "d");
    game.answer("a", "b", "c", "d");
    vi.advanceTimersByTime(30_000);
    expect(game.room.viewFor(game.players[0]).nextRound).toEqual({ number: 4, level: 2, seconds: 25, levelUp: true });
  });

  it("lets only the host skip the scores wait", () => {
    const game = makeRoom(four);
    game.start();
    game.answer("a", "b", "c", "d");
    vi.advanceTimersByTime(30_000);
    const { phaseId } = game.room;
    expect(codeOf(() => game.room.next(game.players[1], phaseId))).toBe("not_host");
    expect(codeOf(() => game.room.next(game.players[0], phaseId))).toBe(null);
    expect(game.room.round?.number).toBe(2);
    expect(codeOf(() => game.room.next(game.players[0], phaseId))).toBe("stale");
  });
});

describe("prompts", () => {
  it("has 20 different prompts per level", () => {
    for (const level of ["1", "2", "3"]) expect(new Set(promptBank[level]).size).toBe(20);
  });

  it("repeats nothing until all 20 are used", () => {
    const picker = new PromptPicker();
    for (let cycle = 0; cycle < 3; cycle++) {
      expect(new Set(Array.from({ length: 20 }, () => picker.pick(1))).size).toBe(20);
    }
  });

  it("keeps the no-repeat memory across games in the same room", () => {
    const game = makeRoom(four);
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      game.start();
      while (game.room.phase !== "final") {
        if (game.room.round!.level === 1) seen.push(game.room.round!.prompt);
        playRound(game, "a", "b", "c", "d");
      }
      game.room.playAgain(game.players[0], game.room.phaseId);
    }
    expect(seen).toHaveLength(18);
    expect(new Set(seen).size).toBe(18);
  });
});

describe("final result", () => {
  it("names the winner and the pair that matched most", () => {
    const game = makeRoom(four);
    game.start();
    playRound(game, "x", "x", "c", "d");
    playRound(game, "x", "x", "c", "d");
    playRound(game, "x", "b", "x", "d");
    while (game.room.phase !== "final") playRound(game, "a", "b", "c", "d");
    const { final } = game.room.viewFor(game.players[3]);
    expect(final!.winnerIds).toEqual(["p1"]);
    expect(final!.standings.map((s) => [s.name, s.score])).toEqual([
      ["A", 9],
      ["B", 6],
      ["C", 3],
      ["D", 0],
    ]);
    expect(final!.bestPairs).toEqual([{ a: "p1", b: "p2", count: 2 }]);
  });

  it("shares the win on a tie", () => {
    const game = makeRoom(four);
    game.start();
    playRound(game, "x", "x", "c", "d");
    while (game.room.phase !== "final") playRound(game, null, null, null, null);
    expect(game.room.viewFor(game.players[0]).final!.winnerIds).toEqual(["p1", "p2"]);
  });

  it("resets scores for Play again and keeps everyone in the room", () => {
    const game = makeRoom(four);
    game.start();
    while (game.room.phase !== "final") playRound(game, "x", "x", "c", "d");
    expect(codeOf(() => game.room.playAgain(game.players[1], game.room.phaseId))).toBe("not_host");
    game.room.playAgain(game.players[0], game.room.phaseId);
    expect(game.room.phase).toBe("lobby");
    expect(game.scores()).toEqual([0, 0, 0, 0]);
    game.start();
    expect(game.room.round).toMatchObject({ number: 1, level: 1 });
  });

  it("starts late joiners in the next round with 0 points", () => {
    const game = makeRoom(four);
    game.start();
    const late = game.add("Late");
    playRound(game, "x", "x", "c", "d");
    expect(late).toMatchObject({ playing: true, score: 0 });
    game.room.submit(late, game.room.phaseId, "hello");
    expect(late.submitted).toBe(true);
  });
});
