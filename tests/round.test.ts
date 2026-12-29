import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defaultConfig } from "../server/config";
import { errorOf, startServer, wait } from "./helpers";

const names = ["Asha", "Ravi", "Meera", "Kabir"];
let server: Awaited<ReturnType<typeof startServer>>;
const quick = (writeMs: number) => ({
  config: { levels: defaultConfig.levels.map((l) => ({ ...l, writeMs })), dropGraceMs: 30 },
});
beforeEach(async () => {
  server = await startServer(quick(400));
});
afterEach(() => server.stop());

describe("one round", () => {
  it("needs 4 connected players and the host to start", async () => {
    const { code, players } = await server.fill(["Asha", "Ravi", "Meera"]);
    expect(errorOf(await players[0].act("start"))).toBe("need_players");
    const kabir = server.client();
    await kabir.join(code, "Kabir");
    expect(errorOf(await kabir.act("start"))).toBe("not_host");
    expect((await players[0].act("start")).ok).toBe(true);
    expect((await kabir.until((v) => v.phase === "write")).round?.prompt).toBeTruthy();
  });

  it("never sends an answer to anyone else before the reveal", async () => {
    const { players } = await server.fill(names);
    await players[0].act("start");
    await Promise.all(players.map((p) => p.until((v) => v.phase === "write")));
    await players[0].act("submit", { text: "topsecretanswer" });
    const seen = await players[1].until((v) => v.players[0].submitted);
    expect(seen.groups).toBeNull();
    expect(players[1].raw.join()).not.toContain("topsecretanswer");
    expect(players[0].view?.me.answer).toBe("topsecretanswer");
    const reveal = await players[1].until((v) => v.phase === "reveal");
    expect(JSON.stringify(reveal.groups)).toContain("topsecretanswer");
  });

  it("lets answers change until everyone is in, then ends early", async () => {
    const { players } = await server.fill(names);
    await players[0].act("start");
    await Promise.all(players.map((p) => p.until((v) => v.phase === "write")));
    await players[0].act("submit", { text: "first" });
    await players[0].act("submit", { text: "second" });
    for (const p of players.slice(1)) await p.act("submit", { text: "x" });
    const reveal = await players[0].until((v) => v.phase === "reveal", "early reveal", 200);
    expect(JSON.stringify(reveal.groups)).toContain("second");
    expect(JSON.stringify(reveal.groups)).not.toContain("first");
  });

  it("ends on the server's clock and rejects late or stale answers", async () => {
    const { players } = await server.fill(names);
    await players[0].act("start");
    const write = await players[0].until((v) => v.phase === "write");
    await players[0].until((v) => v.phase === "reveal");
    expect(errorOf(await players[0].send("submit", { phaseId: write.phaseId, text: "late" }))).toBe("stale");
    expect(errorOf(await players[0].act("submit", { text: "wrong phase" }))).toBe("stale");
  });

  it("rejects answers over 25 characters and non-text", async () => {
    const { players } = await server.fill(names);
    await players[0].act("start");
    await players[0].until((v) => v.phase === "write");
    expect(errorOf(await players[0].act("submit", { text: "a".repeat(26) }))).toBe("too_long");
    expect(errorOf(await players[0].act("submit", { text: { a: 1 } }))).toBe("bad_request");
    expect((await players[0].act("submit", { text: "a".repeat(25) })).ok).toBe(true);
  });

  it("gives late joiners a seat but no turn until the next round", async () => {
    const { code, players } = await server.fill(names);
    await players[0].act("start");
    await players[0].until((v) => v.phase === "write");
    const late = server.client();
    expect((await late.join(code, "Late")).ok).toBe(true);
    const view = await late.until((v) => v.phase === "write");
    expect(view.me).toMatchObject({ playing: false });
    expect(view.players.find((p) => p.name === "Late")?.score).toBe(0);
    expect(errorOf(await late.act("submit", { text: "hi" }))).toBe("not_playing");
    await wait(10);
  });
});
