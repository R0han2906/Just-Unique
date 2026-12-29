import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultConfig } from "../server/config";
import { codeOf, makeRoom } from "./game";
import { errorOf, startServer, wait } from "./helpers";

const five = ["A", "B", "C", "D", "E"];
const GRACE = defaultConfig.dropGraceMs;

describe("disconnects", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("ignores a quick refresh", () => {
    const { room, players, start, answer } = makeRoom(five.slice(0, 4));
    start();
    answer("a", "b", "c", null);
    room.disconnect(players[3]);
    vi.advanceTimersByTime(GRACE - 1);
    expect(room.phase).toBe("write");
    expect(room.paused).toBe(false);
    room.connect(players[3]);
    vi.advanceTimersByTime(GRACE);
    expect(room.phase).toBe("write");
    expect(players[3].connected).toBe(true);
  });

  it("keeps the seat, score and answer of someone who drops", () => {
    const { room, players, start, answer } = makeRoom(five);
    start();
    answer("chai", "chai", "x", "y", null);
    room.disconnect(players[0]);
    vi.advanceTimersByTime(GRACE);
    expect(room.players).toHaveLength(5);
    vi.advanceTimersByTime(30_000 - GRACE);
    vi.advanceTimersByTime(30_000);
    expect(room.phase).toBe("scores");
    expect(players[0].score).toBe(3);
    room.connect(players[0]);
    expect(room.viewFor(players[0])).toMatchObject({ phase: "scores", me: { id: "p1", answer: "chai" } });
  });

  it("stops waiting for the answer of someone who is gone", () => {
    const { room, players, start, answer } = makeRoom(five);
    start();
    answer("a", "b", "c", "d", null);
    expect(room.phase).toBe("write");
    room.disconnect(players[4]);
    vi.advanceTimersByTime(GRACE);
    expect(room.phase).toBe("reveal");
  });

  it("takes a dropped player out of a running vote", () => {
    const { room, players, start, answer, propose, vote } = makeRoom(five);
    start();
    answer("chai", "tea", "x", "y", "z");
    propose(players[0], "chai", "tea");
    vote(players[2], true);
    vote(players[3], true);
    room.disconnect(players[4]);
    vi.advanceTimersByTime(GRACE);
    expect(room.viewFor(players[0]).lastVote).toMatchObject({ accepted: true, yes: 2, voters: 2 });
  });
});

describe("pausing", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("pauses below 4 and continues with the same time left", () => {
    const { room, players, start } = makeRoom(five.slice(0, 4));
    start();
    vi.advanceTimersByTime(10_000 - GRACE);
    room.disconnect(players[3]);
    vi.advanceTimersByTime(GRACE);
    expect(room.viewFor(players[0])).toMatchObject({ paused: true, timer: { remainingMs: 20_000, running: false } });
    vi.advanceTimersByTime(120_000);
    expect(room.phase).toBe("write");
    expect(codeOf(() => room.submit(players[0], room.phaseId, "hi"))).toBe("paused");
    room.connect(players[3]);
    expect(room.viewFor(players[0])).toMatchObject({ paused: false, timer: { remainingMs: 20_000, running: true } });
    vi.advanceTimersByTime(20_000);
    expect(room.phase).toBe("reveal");
  });

  it("freezes a running vote and the reveal behind it", () => {
    const { room, players, start, answer, propose } = makeRoom(five.slice(0, 4));
    start();
    answer("chai", "tea", "x", "y");
    propose(players[0], "chai", "tea");
    room.disconnect(players[3]);
    vi.advanceTimersByTime(60_000);
    expect(room.viewFor(players[0]).vote?.timer).toMatchObject({ remainingMs: 10_000 - GRACE, running: false });
    room.connect(players[3]);
    vi.advanceTimersByTime(10_000 - GRACE);
    expect(room.viewFor(players[0])).toMatchObject({
      phase: "reveal",
      vote: null,
      timer: { remainingMs: 30_000, running: true },
    });
  });

  it("lets the host end a paused game without scoring the open round", () => {
    const { room, players, start, answer } = makeRoom(five.slice(0, 4));
    start();
    expect(codeOf(() => room.endGame(players[0], room.phaseId))).toBe("stale");
    answer("chai", "chai", "x", "y");
    room.disconnect(players[3]);
    vi.advanceTimersByTime(GRACE);
    expect(codeOf(() => room.endGame(players[1], room.phaseId))).toBe("not_host");
    room.endGame(players[0], room.phaseId);
    expect(room.viewFor(players[0])).toMatchObject({ phase: "final", paused: false });
    expect(players[0].score).toBe(0);
    vi.advanceTimersByTime(300_000);
    expect(room.phase).toBe("final");
  });

  it("continues when a new player fills the gap", () => {
    const { room, players, start, answer, add } = makeRoom(five.slice(0, 4));
    start();
    answer("a", "b", "c", null);
    room.disconnect(players[3]);
    vi.advanceTimersByTime(GRACE);
    expect(room.paused).toBe(true);
    add("Late");
    expect(room.paused).toBe(false);
    expect(room.phase).toBe("reveal");
  });
});

describe("host transfer", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("passes the host on after 15 seconds, not before", () => {
    const { room, players } = makeRoom(five);
    room.disconnect(players[0]);
    vi.advanceTimersByTime(14_999);
    expect(room.hostId).toBe("p1");
    vi.advanceTimersByTime(1);
    expect(room.hostId).toBe("p2");
    room.connect(players[0]);
    expect(room.hostId).toBe("p2");
  });

  it("keeps the host who comes back in time", () => {
    const { room, players } = makeRoom(five);
    room.disconnect(players[0]);
    vi.advanceTimersByTime(14_000);
    room.connect(players[0]);
    vi.advanceTimersByTime(60_000);
    expect(room.hostId).toBe("p1");
  });

  it("skips players who are also gone", () => {
    const { room, players } = makeRoom(five);
    room.disconnect(players[1]);
    room.disconnect(players[0]);
    vi.advanceTimersByTime(15_000);
    expect(room.hostId).toBe("p3");
  });

  it("gives the host to the first person back when everyone was gone", () => {
    const { room, players } = makeRoom(five);
    players.forEach((p) => room.disconnect(p));
    vi.advanceTimersByTime(20_000);
    room.connect(players[2]);
    expect(room.hostId).toBe("p3");
  });
});

describe("empty rooms", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("deletes a room 10 minutes after the last person leaves", () => {
    const { room, players, expired } = makeRoom(five);
    players.forEach((p) => room.disconnect(p));
    vi.advanceTimersByTime(10 * 60_000 - 1);
    expect(expired).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(expired).toHaveBeenCalledOnce();
  });

  it("keeps the room when someone returns in time", () => {
    const { room, players, expired } = makeRoom(five);
    players.forEach((p) => room.disconnect(p));
    vi.advanceTimersByTime(9 * 60_000);
    room.connect(players[1]);
    vi.advanceTimersByTime(60 * 60_000);
    expect(expired).not.toHaveBeenCalled();
  });
});

describe("over real sockets", () => {
  let server: Awaited<ReturnType<typeof startServer>>;
  beforeEach(async () => {
    server = await startServer({ config: { dropGraceMs: 40, hostGoneMs: 150, emptyRoomMs: 200 } });
  });
  afterEach(() => server.stop());

  it("restores name, score, answer and screen after a refresh", async () => {
    const { code, players } = await server.fill(five);
    await players[0].act("start");
    await players[1].until((v) => v.phase === "write");
    await players[1].act("submit", { text: "my answer" });
    players[1].socket.disconnect();
    const again = server.client(players[1].secret);
    expect((await again.resume(code)).ok).toBe(true);
    const view = await again.until((v) => v.phase === "write");
    expect(view.me).toMatchObject({ id: "p2", answer: "my answer", submitted: true });
    expect(view.players[1]).toMatchObject({ name: "B", score: 0, connected: true });
  });

  it("moves a player to the newest tab and closes the old one", async () => {
    const { code, players } = await server.fill(five);
    const twin = server.client(players[1].secret);
    await twin.resume(code);
    await wait(80);
    expect(players[1].replaced).toBe(true);
    expect((await twin.until((v) => v.players.length === 5)).players[1].connected).toBe(true);
  });

  it("does not let a stranger resume someone's seat", async () => {
    const { code } = await server.fill(five);
    expect(errorOf(await server.client().resume(code))).toBe("not_in_room");
  });

  it("passes the host on and expires the empty room", async () => {
    const { code, players } = await server.fill(five);
    players[0].socket.disconnect();
    expect((await players[1].until((v) => v.me.isHost)).players[0].connected).toBe(false);
    players.forEach((p) => p.socket.disconnect());
    await wait(350);
    expect(errorOf(await server.client(players[1].secret).resume(code))).toBe("expired");
    expect(server.manager.size).toBe(0);
  });

  it("lets the host free an offline seat in the lobby only", async () => {
    const { code, players } = await server.fill(five);
    expect(errorOf(await players[0].send("removeOffline", { id: "p5" }))).toBe("bad_request");
    players[4].socket.disconnect();
    await players[0].until((v) => !v.players[4].connected);
    expect(errorOf(await server.client().join(code, "E"))).toBe("name_taken");
    expect(errorOf(await players[1].send("removeOffline", { id: "p5" }))).toBe("not_host");
    expect((await players[0].send("removeOffline", { id: "p5" })).ok).toBe(true);
    expect((await server.client().join(code, "E")).ok).toBe(true);
  });
});
