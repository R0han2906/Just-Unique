import { randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";
import { io, type Socket } from "socket.io-client";
import type { ClientToServer, Reply, RoomView, ServerToClient } from "../shared/types";
import { createGameServer, type GameServerOptions } from "../server/app";

/** A real server on a random port, driven by real sockets. */
export async function startServer(options: GameServerOptions = {}) {
  const server = createGameServer(options);
  await new Promise<void>((resolve) => server.http.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${(server.http.address() as AddressInfo).port}`;
  const clients: TestClient[] = [];

  return {
    ...server,
    url,
    client(secret?: string) {
      const client = new TestClient(url, secret);
      clients.push(client);
      return client;
    },
    /** Creates a room and fills it. The first name is the host. */
    async fill(names: string[]) {
      const players = names.map(() => this.client());
      const created = await players[0].send("create", { playerId: players[0].secret, name: names[0] });
      if (!created.ok) throw new Error(created.message);
      for (let i = 1; i < names.length; i++) await players[i].join(created.code!, names[i]);
      return { code: created.code!, players };
    },
    async stop() {
      clients.forEach((c) => c.socket.disconnect());
      await server.close();
    },
  };
}

export class TestClient {
  readonly socket: Socket<ServerToClient, ClientToServer>;
  view: RoomView | null = null;
  replaced = false;
  /** Everything the server ever sent this client, for leak checks. */
  raw: string[] = [];

  constructor(
    url: string,
    readonly secret = randomBytes(16).toString("hex"),
  ) {
    this.socket = io(url, { addTrailingSlash: false, transports: ["websocket"], forceNew: true, reconnection: false });
    this.socket.on("state", (view) => {
      this.view = view;
      this.raw.push(JSON.stringify(view));
    });
    this.socket.on("replaced", () => {
      this.replaced = true;
    });
  }

  send(event: keyof ClientToServer, payload: unknown = {}): Promise<Reply> {
    return (this.socket as Socket).timeout(3_000).emitWithAck(event, payload) as Promise<Reply>;
  }

  /** Sends an event stamped with the phase this client currently sees. */
  act(event: keyof ClientToServer, payload: object = {}): Promise<Reply> {
    return this.send(event, { phaseId: this.view?.phaseId, ...payload });
  }

  join(code: string, name: string) {
    return this.send("join", { playerId: this.secret, name, code });
  }

  resume(code: string) {
    return this.send("resume", { playerId: this.secret, code });
  }

  async until(check: (view: RoomView) => boolean, what = "expected state", ms = 5_000): Promise<RoomView> {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (this.view && check(this.view)) return this.view;
      await wait(5);
    }
    throw new Error(`Timed out waiting for ${what}. Last phase: ${this.view?.phase}`);
  }
}

export function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function errorOf(reply: Reply) {
  return reply.ok ? null : reply.error;
}
