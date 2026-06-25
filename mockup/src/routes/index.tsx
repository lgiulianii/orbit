import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { loadState } from "@/lib/orbit-store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Orbit — anonymous vibe map" },
      { name: "description", content: "Release an anonymous signal. See the live vibe of the crowds around you." },
    ],
  }),
  component: Landing,
});

function Landing() {
  const navigate = useNavigate();
  useEffect(() => {
    const s = loadState();
    if (!s.profile) navigate({ to: "/onboarding" });
    else if (!s.releasing) navigate({ to: "/gate" });
    else navigate({ to: "/map" });
  }, [navigate]);

  return (
    <div className="grid min-h-screen place-items-center" style={{ background: "#182045" }}>
      <div className="text-white/70 text-sm">opening Orbit…</div>
    </div>
  );
}
