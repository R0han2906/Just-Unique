/** Preview wrapper: starts the real Express + Socket.IO game server next to Next.js. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build") {
    const { startGameServer } = await import("./previewGameServer");
    await startGameServer();
  }
}
