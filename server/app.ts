import { createServer } from "node:http";
import path from "node:path";
import compression from "compression";
import express from "express";
import { Server, type Socket } from "socket.io";
import type { ClientToServer, Reply, ServerToClient } from "../shared/types";
import { defaultConfig, type GameConfig } from "./config";
import { GameError } from "./errors";
import { RateLimiter } from "./rateLimit";
import type { Player, Room } from "./room";
import { RoomManager } from "./rooms";

export interface GameServerOptions {
  config?: Partial<GameConfig>;
  /** Folder with the built frontend. Leave out in tests. */
  distDir?: string;
  /** Sends a strict Content-Security-Policy with the page. */
  csp?: boolean;
  makeCode?: () => string;
}

type GameSocket = Socket<ClientToServer, ServerToClient>;
type Payload = Record<string, unknown>;

export function createGameServer(options: GameServerOptions = {}) {
  const config: GameConfig = { ...defaultConfig, ...options.config };
  const app = express();
  const http = createServer(app);
  const io = new Server<ClientToServer, ServerToClient>(http, {
    addTrailingSlash: false,
    serveClient: false,
    pingInterval: 5_000,
    pingTimeout: 7_000,
    maxHttpBufferSize: 10_000,
  });

  // ---- Web pages --------------------------------------------------------------

  app.disable("x-powered-by");
  app.get(["/healthz", "/api/health"], (_req, res) => {
    res.json({ ok: true });
  });
  if (options.distDir) serveFrontend(app, options.distDir, options.csp ?? false);

  // ---- Rooms and who is connected to them ----------------------------------------

  /** Which socket currently speaks for each player. */
  const socketOf = new Map<Player, GameSocket>();
  const seatOf = new Map<GameSocket, { room: Room; player: Player }>();

  const manager = new RoomManager(
    config,
    (room) => {
      for (const player of room.players) socketOf.get(player)?.emit("state", room.viewFor(player));
    },
    options.makeCode,
  );

  function takeSeat(socket: GameSocket, room: Room, player: Player) {
    const current = seatOf.get(socket);
    if (current && current.player !== player) giveUpSeat(socket, true);
    const older = socketOf.get(player);
    if (older && older !== socket) {
      seatOf.delete(older);
      older.emit("replaced");
      older.disconnect();
    }
    socketOf.set(player, socket);
    seatOf.set(socket, { room, player });
    room.connect(player);
  }

  function giveUpSeat(socket: GameSocket, onPurpose: boolean) {
    const seat = seatOf.get(socket);
    if (!seat) return;
    seatOf.delete(socket);
    socketOf.delete(seat.player);
    if (onPurpose) seat.room.leave(seat.player);
    else seat.room.disconnect(seat.player);
  }

  function seat(socket: GameSocket) {
    const found = seatOf.get(socket);
    if (!found) throw new GameError("not_in_room");
    return found;
  }

  // ---- Events -----------------------------------------------------------------

  const eventLimit = new RateLimiter(config.eventBurst, config.eventsPerSecond);
  const joinLimit = new RateLimiter(config.joinBurst, config.joinsPerSecond);
  const sweeper = setInterval(() => joinLimit.sweep(), 60_000);
  sweeper.unref();

  io.on("connection", (socket: GameSocket) => {
    const ip = clientIp(socket);

    const on = (event: keyof ClientToServer, handle: (payload: Payload) => Partial<Reply> | void) => {
      const listener = (rawPayload: unknown, rawAck: unknown) => {
        const ack = typeof rawAck === "function" ? (rawAck as (reply: Reply) => void) : () => {};
        try {
          if (!eventLimit.allow(socket.id)) throw new GameError("rate_limited");
          const isObject = typeof rawPayload === "object" && rawPayload !== null;
          const extra = handle(isObject ? (rawPayload as Payload) : {});
          ack({ ok: true, ...(extra ?? {}) } as Reply);
        } catch (error) {
          if (!(error instanceof GameError)) console.error(`Unexpected error in "${event}"`, error);
          const known = error instanceof GameError ? error : new GameError("bad_request");
          ack({ ok: false, error: known.code, message: known.message });
        }
      };
      socket.on(event, listener as never);
    };

    const limitJoins = () => {
      if (!joinLimit.allow(ip)) throw new GameError("rate_limited");
    };

    on("create", ({ playerId, name }) => {
      limitJoins();
      const secret = readSecret(playerId);
      const room = manager.create();
      try {
        takeSeat(socket, room, room.join(secret, name));
      } catch (error) {
        manager.delete(room.code);
        throw error;
      }
      return { code: room.code };
    });

    on("join", ({ playerId, name, code }) => {
      limitJoins();
      const secret = readSecret(playerId);
      const room = manager.get(code);
      takeSeat(socket, room, room.join(secret, name));
      return { code: room.code };
    });

    on("resume", ({ playerId, code }) => {
      limitJoins();
      const secret = readSecret(playerId);
      const room = manager.get(code);
      const player = room.findBySecret(secret);
      if (!player) throw new GameError("not_in_room");
      takeSeat(socket, room, player);
      return { code: room.code };
    });

    on("sync", () => {
      const { room, player } = seat(socket);
      socket.emit("state", room.viewFor(player));
    });

    on("leave", () => giveUpSeat(socket, true));

    on("start", ({ phaseId }) => {
      const { room, player } = seat(socket);
      room.start(player, phaseId);
    });

    on("next", ({ phaseId }) => {
      const { room, player } = seat(socket);
      room.next(player, phaseId);
    });

    on("playAgain", ({ phaseId }) => {
      const { room, player } = seat(socket);
      room.playAgain(player, phaseId);
    });

    on("endGame", ({ phaseId }) => {
      const { room, player } = seat(socket);
      room.endGame(player, phaseId);
    });

    on("removeOffline", ({ id }) => {
      const { room, player } = seat(socket);
      room.removeOffline(player, id);
    });

    on("submit", ({ phaseId, text }) => {
      const { room, player } = seat(socket);
      room.submit(player, phaseId, text);
    });

    on("propose", ({ phaseId, a, b }) => {
      const { room, player } = seat(socket);
      room.propose(player, phaseId, a, b);
    });

    on("vote", ({ phaseId, voteId, yes }) => {
      const { room, player } = seat(socket);
      room.castVote(player, phaseId, voteId, yes);
    });

    socket.on("disconnect", () => {
      eventLimit.forget(socket.id);
      giveUpSeat(socket, false);
    });
  });

  return {
    app,
    http,
    io,
    manager,
    async close() {
      clearInterval(sweeper);
      manager.destroyAll();
      await io.close();
    },
  };
}

function serveFrontend(app: express.Express, distDir: string, csp: boolean) {
  app.use(compression());
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    if (csp) {
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'",
      );
    }
    next();
  });
  // Built files have a hash in their name, so browsers may keep them forever.
  app.use("/assets", express.static(path.join(distDir, "assets"), { immutable: true, maxAge: "1y", fallthrough: false }));
  app.use(express.static(distDir, { index: false }));
  app.get("/{*path}", (_req, res) => {
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(distDir, "index.html"));
  });
}

/** The random id each browser tab keeps in sessionStorage. */
function readSecret(value: unknown): string {
  if (typeof value !== "string" || !/^[a-f0-9]{32}$/.test(value)) throw new GameError("bad_request");
  return value;
}

/** Render's edge writes cf-connecting-ip and overwrites anything a visitor sends. */
function clientIp(socket: GameSocket): string {
  const { headers, address } = socket.handshake;
  const fromEdge = headers["cf-connecting-ip"];
  if (typeof fromEdge === "string" && fromEdge) return fromEdge;
  const forwarded = headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded) return forwarded.split(",")[0].trim();
  return address;
}
