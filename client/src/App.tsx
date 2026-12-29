import { useEffect } from "react";
import type { RoomView } from "../../shared/types";
import { setNotice, useGame } from "./net";
import { Final } from "./screens/Final";
import { Home } from "./screens/Home";
import { Lobby } from "./screens/Lobby";
import { OpenElsewhere, Paused, Restoring } from "./screens/Overlays";
import { Reveal } from "./screens/Reveal";
import { Scores } from "./screens/Scores";
import { Write } from "./screens/Write";

const levelThemes = ["sky", "sun", "pink"];
const pageColors: Record<string, string> = {
  lime: "#c9f65a",
  sky: "#92d2ff",
  sun: "#ffe054",
  pink: "#ff9bd6",
  lilac: "#cbb2ff",
};

function themeOf(view: RoomView | null): string {
  if (view?.phase === "final") return "lilac";
  const inGame = view?.phase === "write" || view?.phase === "reveal" || view?.phase === "scores";
  return (inGame && levelThemes[(view.round?.level ?? 1) - 1]) || "lime";
}

export function App() {
  const { view, connection, restoring } = useGame();
  const theme = connection === "replaced" ? "lime" : themeOf(view);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", pageColors[theme]);
  }, [theme]);

  if (connection === "replaced") return <OpenElsewhere />;
  if (!view) return restoring ? <Restoring /> : <Home />;
  return (
    <>
      <div inert={view.paused}>
        <PhaseScreen key={view.phaseId} view={view} />
      </div>
      {view.paused && <Paused view={view} />}
      <Toast />
    </>
  );
}

function PhaseScreen({ view }: { view: RoomView }) {
  switch (view.phase) {
    case "lobby":
      return <Lobby view={view} />;
    case "write":
      return <Write view={view} />;
    case "reveal":
      return <Reveal view={view} />;
    case "scores":
      return <Scores view={view} />;
    case "final":
      return <Final view={view} />;
  }
}

function Toast() {
  const { notice, connection } = useGame();
  const text = connection === "online" ? notice : "Reconnecting…";

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 4_000);
    return () => clearTimeout(id);
  }, [notice]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-5 top-[max(1rem,env(safe-area-inset-top))] z-30 flex justify-center"
    >
      {text && (
        <p
          key={text}
          className="animate-pop rounded-2xl border-3 border-ink bg-white px-5 py-2.5 text-center text-lg leading-snug font-bold shadow-hard"
        >
          {text}
        </p>
      )}
    </div>
  );
}
