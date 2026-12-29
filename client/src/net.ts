import { useSyncExternalStore } from "react";
import { io, type Socket } from "socket.io-client";
import type { ClientToServer, ErrorCode, Reply, RoomView, ServerToClient } from "../../shared/types";

export type Connection = "first" | "online" | "lost" | "replaced";

export interface GameStore {
  connection: Connection;
  view: RoomView | null;
  /** performance.now() when `view` arrived, used to run countdowns without trusting the phone's clock. */
  viewAt: number;
  /** True while a saved seat is being restored after a refresh. */
  restoring: boolean;
  notice: string | null;
}

// ---- Tab identity ---------------------------------------------------------------

const memory = new Map<string, string>();
const session = {
  get(key: string): string | null {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  },
  set(key: string, value: string | null) {
    try {
      if (value === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, value);
    } catch {
      if (value === null) memory.delete(key);
      else memory.set(key, value);
    }
  },
};

export { session };

function playerId(): string {
  let id = session.get("ju:player");
  if (!id) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    id = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    session.set("ju:player", id);
  }
  return id;
}

// ---- Store ----------------------------------------------------------------------

let store: GameStore = {
  connection: "first",
  view: null,
  viewAt: 0,
  restoring: session.get("ju:room") !== null,
  notice: null,
};
const listeners = new Set<() => void>();

function update(patch: Partial<GameStore>) {
  store = { ...store, ...patch };
  listeners.forEach((listener) => listener());
}

export function useGame(): GameStore {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => store,
  );
}

export function setNotice(notice: string | null) {
  update({ notice });
}

// ---- One player per tab -----------------------------------------------------------

/**
 * Duplicating a tab copies sessionStorage, so the copy would fight the original for one seat.
 * Each tab asks the others whether its id is in use, and a copy starts over as a new player.
 * Resolves once this tab knows who it is.
 */
export const identityReady = new Promise<void>((resolve) => {
  const tabs = openChannel();
  const saved = session.get("ju:player");

  const settle = () => {
    tabs?.addEventListener("message", ({ data }) => {
      if (data?.ask && data.ask === session.get("ju:player")) tabs.postMessage({ taken: data.ask });
    });
    resolve();
  };
  if (!tabs || !saved) return settle();

  const onReply = ({ data }: MessageEvent) => {
    if (data?.taken !== saved) return;
    for (const key of ["ju:player", "ju:room", "ju:name"]) session.set(key, null);
    update({ restoring: false });
    finish();
  };
  const finish = () => {
    clearTimeout(timeout);
    tabs.removeEventListener("message", onReply);
    settle();
  };
  const timeout = setTimeout(finish, 200);
  tabs.addEventListener("message", onReply);
  tabs.postMessage({ ask: saved });
});

/** Some embedded previews block talking to other tabs. The game then simply skips the check. */
function openChannel(): BroadcastChannel | null {
  try {
    return new BroadcastChannel("just-unique");
  } catch {
    return null;
  }
}

// ---- Socket ---------------------------------------------------------------------

let socket: Socket<ServerToClient, ClientToServer>;

export function startNetwork() {
  socket = io({ addTrailingSlash: false, reconnectionDelay: 500, reconnectionDelayMax: 3_000, timeout: 20_000 });

  socket.on("connect", () => {
    update({ connection: "online" });
    void restoreSeat();
  });
  socket.on("disconnect", () => {
    if (store.connection !== "replaced") update({ connection: "lost" });
  });
  socket.on("state", (view) => {
    const before = store.view;
    const becameHost = before?.code === view.code && !before.me.isHost && view.me.isHost;
    update({
      view,
      viewAt: performance.now(),
      restoring: false,
      ...(becameHost ? { notice: "You're the host now." } : {}),
    });
  });
  socket.on("replaced", () => update({ connection: "replaced" }));

  // A phone that wakes up often holds a dead socket that still looks connected.
  const wake = () => {
    if (document.visibilityState === "visible") void checkConnection();
  };
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("pageshow", wake);
  window.addEventListener("online", wake);
}

async function restoreSeat() {
  await identityReady;
  const code = session.get("ju:room");
  if (!code) return;
  const reply = await send("resume", { playerId: playerId(), code });
  if (reply.ok) return;
  if (reply.error === "expired" || reply.error === "not_in_room") return forgetRoom(reply.message);
  // Anything else is temporary, for example a rate limit. A dropped connection retries by itself on reconnect.
  if (socket.connected) setTimeout(() => socket.connected && void restoreSeat(), 3_000);
}

async function checkConnection() {
  if (store.connection === "replaced") return;
  if (!socket.connected) {
    socket.connect();
    return;
  }
  if (!store.view) return;
  const reply = await send("sync", {}, 2_500);
  if (!reply.ok && reply.error === "offline") socket.disconnect().connect();
}

type EventName = keyof ClientToServer;
type PayloadOf<E extends EventName> = Parameters<ClientToServer[E]>[0];

export async function send<E extends EventName>(event: E, payload: PayloadOf<E>, timeoutMs = 8_000): Promise<Reply> {
  // Sending while offline would queue the event and deliver it too late.
  if (!socket.connected) return failure("offline", "You're offline. Reconnecting…");
  try {
    const emitter = socket.timeout(timeoutMs) as unknown as {
      emitWithAck: (event: string, payload: unknown) => Promise<Reply>;
    };
    return await emitter.emitWithAck(event, payload);
  } catch {
    return failure("offline", "That didn't reach the server. Try again.");
  }
}

function failure(error: ErrorCode, message: string): Reply {
  return { ok: false, error, message };
}

// ---- Entering and leaving rooms -----------------------------------------------------

export function codeFromLink(): string {
  return (new URLSearchParams(location.search).get("room") ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
}

export function joinLink(code: string): string {
  return `${location.origin}/?room=${code}`;
}

/** Keeps the address bar shareable. Not worth failing a join over if a browser refuses. */
function showAddress(path: string) {
  try {
    history.replaceState(null, "", path);
  } catch {
    // The room still works without a tidy address.
  }
}

function rememberRoom(reply: Reply) {
  if (!reply.ok || !reply.code) return;
  session.set("ju:room", reply.code);
  showAddress(`/?room=${reply.code}`);
}

function forgetRoom(notice: string | null) {
  session.set("ju:room", null);
  showAddress("/");
  update({ view: null, restoring: false, notice });
}

export async function createRoom(name: string): Promise<Reply> {
  await identityReady;
  const reply = await send("create", { playerId: playerId(), name });
  rememberRoom(reply);
  return reply;
}

export async function joinRoom(name: string, code: string): Promise<Reply> {
  await identityReady;
  const reply = await send("join", { playerId: playerId(), name, code });
  rememberRoom(reply);
  return reply;
}

export async function leaveRoom() {
  const reply = await send("leave", {});
  if (reply.ok) forgetRoom(null);
  else setNotice(reply.message);
}

export function playInThisTab() {
  update({ connection: "lost" });
  socket.connect();
}
