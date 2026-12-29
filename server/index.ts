import path from "node:path";
import { createGameServer } from "./app";

const port = Number(process.env.PORT ?? 3000);
const server = createGameServer({ distDir: path.resolve(process.cwd(), "dist"), csp: true });

server.http.listen(port, "0.0.0.0", () => {
  console.log(`Just Unique is running on http://localhost:${port}`);
});

process.on("SIGTERM", () => {
  void server.close().then(() => process.exit(0));
});
