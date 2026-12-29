import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { identityReady, startNetwork } from "./net";
import "@fontsource-variable/bricolage-grotesque/opsz.css";
import "@fontsource/mukta/500.css";
import "@fontsource/mukta/700.css";
import "./styles.css";

startNetwork();

function show() {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

// Wait for the duplicate-tab check, so the first screen already knows which player this tab is.
void identityReady.then(show, show);
