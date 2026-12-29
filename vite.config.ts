import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  root: path.resolve(process.cwd(), "client"),
  // Tailwind runs through the PostCSS config in the project root.
  css: { postcss: process.cwd() },
  plugins: [react()],
  build: { outDir: path.resolve(process.cwd(), "dist"), emptyOutDir: true },
  server: {
    // For local development: run the Express server on 3000 and `npx vite` next to it.
    proxy: { "/socket.io": { target: "http://localhost:3000", ws: true } },
  },
});
