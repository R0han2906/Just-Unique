// Preview wrapper only. The game is the Vite + Express app in client/ and server/.
// Next.js builds that frontend, starts that Express server (src/instrumentation.ts) and
// passes every request to it. Render does not use this file.
import { execFileSync } from "node:child_process";
import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

const gameServer = `http://127.0.0.1:${process.env.GAME_PORT ?? 4100}`;

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD && !process.env.JUST_UNIQUE_BUILT) {
    process.env.JUST_UNIQUE_BUILT = "1";
    execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build"], {
      stdio: "inherit",
      env: { ...process.env, NODE_ENV: "production" },
    });
  }
  return {
    serverExternalPackages: ["compression", "express", "socket.io"],
    async rewrites() {
      return {
        beforeFiles: [],
        afterFiles: [],
        fallback: [{ source: "/:path*", destination: `${gameServer}/:path*` }],
      };
    },
  };
}
