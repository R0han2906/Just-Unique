import path from "node:path";
import { createGameServer } from "../server/app";

const holder = globalThis as typeof globalThis & { __justUnique?: Promise<void> };

/** Resolves once the game server accepts requests, so Next.js never proxies to a closed port. */
export function startGameServer(): Promise<void> {
  holder.__justUnique ??= new Promise((resolve, reject) => {
    const port = Number(process.env.GAME_PORT ?? 4100);
    const { http } = createGameServer({ distDir: path.join(process.cwd(), "dist") });
    const listen = () => http.listen(port, "127.0.0.1");

    http.on("listening", () => resolve());
    // During a restart the previous process can hold the port for a moment.
    http.on("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "EADDRINUSE") setTimeout(listen, 300);
      else reject(error);
    });
    listen();
  });
  return holder.__justUnique;
}
