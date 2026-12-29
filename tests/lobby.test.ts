import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { randomCode } from "../server/rooms";
import { errorOf, startServer } from "./helpers";

let server: Awaited<ReturnType<typeof startServer>>;
beforeEach(async () => {
  server = await startServer();
});
afterEach(() => server.stop());

describe("rooms and nicknames", () => {
  it("makes 4-letter codes without I or O", () => {
    for (let i = 0; i < 2_000; i++) expect(randomCode()).toMatch(/^[A-HJ-NP-Z]{4}$/);
  });

  it("never gives two open rooms the same code", async () => {
    await server.stop();
    const codes = ["ABCD", "ABCD", "ABCD", "WXYZ"];
    server = await startServer({ makeCode: () => codes.shift()! });
    const first = await server.fill(["Asha"]);
    const second = await server.fill(["Ravi"]);
    expect([first.code, second.code]).toEqual(["ABCD", "WXYZ"]);
  });

  it("lets friends join and shows everyone the same list", async () => {
    const { players } = await server.fill(["Asha", "Ravi", "Meera"]);
    const view = await players[0].until((v) => v.players.length === 3);
    expect(view.players.map((p) => p.name)).toEqual(["Asha", "Ravi", "Meera"]);
    expect(view.players.filter((p) => p.isHost).map((p) => p.name)).toEqual(["Asha"]);
  });

  it("accepts a code typed in lowercase", async () => {
    const { code } = await server.fill(["Asha"]);
    expect((await server.client().join(code.toLowerCase(), "Ravi")).ok).toBe(true);
  });

  it("rejects duplicate names, ignoring case, spaces and invisible characters", async () => {
    const { code } = await server.fill(["Asha"]);
    for (const name of ["asha", "ASHA", "  Asha ", "Ash\u200ba"]) {
      expect(errorOf(await server.client().join(code, name))).toBe("name_taken");
    }
  });

  it("rejects empty names and names over 12 characters", async () => {
    const { code } = await server.fill(["Asha"]);
    expect(errorOf(await server.client().join(code, "   "))).toBe("bad_name");
    expect(errorOf(await server.client().join(code, "Thirteenchars"))).toBe("bad_name");
    expect((await server.client().join(code, "TwelveCharss")).ok).toBe(true);
  });

  it("rejects an 11th player", async () => {
    const { code, players } = await server.fill(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]);
    expect(errorOf(await server.client().join(code, "k"))).toBe("full");
    expect((await players[0].until((v) => v.players.length === 10)).players).toHaveLength(10);
  });

  it('says "Room expired" for a room that does not exist', async () => {
    const reply = await server.client().join("ZZZZ", "Asha");
    expect(reply).toEqual({ ok: false, error: "expired", message: "Room expired" });
  });

  it("never shares a player's secret id", async () => {
    const { players } = await server.fill(["Asha", "Ravi"]);
    await players[0].until((v) => v.players.length === 2);
    expect(players[0].raw.join()).not.toContain(players[1].secret);
  });

  it("passes the host on when the host leaves the lobby", async () => {
    const { players } = await server.fill(["Asha", "Ravi"]);
    await players[0].send("leave");
    const view = await players[1].until((v) => v.players.length === 1);
    expect(view.me.isHost).toBe(true);
  });
});

describe("abuse limits", () => {
  it("limits events from one connection", async () => {
    const { players } = await server.fill(["Asha"]);
    const replies = await Promise.all(Array.from({ length: 40 }, () => players[0].send("sync")));
    expect(replies.some((r) => errorOf(r) === "rate_limited")).toBe(true);
  });

  it("limits joins from one address", async () => {
    await server.stop();
    server = await startServer({ config: { joinBurst: 5, joinsPerSecond: 0.01 } });
    const replies = [];
    for (let i = 0; i < 8; i++) replies.push(errorOf(await server.client().join("ZZZZ", "Asha")));
    expect(replies.slice(0, 5)).toEqual(Array(5).fill("expired"));
    expect(replies.slice(5)).toEqual(Array(3).fill("rate_limited"));
  });

  it("survives garbage payloads", async () => {
    const client = server.client();
    for (const junk of [null, 7, "x", [], { playerId: {} }, { playerId: "short", name: "A" }]) {
      expect(errorOf(await client.send("create", junk))).toBe("bad_request");
    }
    expect(errorOf(await client.send("sync"))).toBe("not_in_room");
  });
});
