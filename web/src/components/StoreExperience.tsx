"use client";

import { PerformanceMonitor, useProgress } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import type { Vector3 } from "three";
import { detectQuality } from "@/lib/quality";
import type { World } from "@/lib/types";
import { frameStats } from "./PostFX";
import { StoreScene } from "./StoreScene";
import { StoryOverlay } from "./story/StoryOverlay";
import { StoryRig } from "./story/StoryRig";
import { Walker, type NavApi } from "./Walker";

const VIEW_LABELS: Record<string, string> = {
  entrance: "Entrance",
  "prestige-stand": "Prestige stand",
  counter: "Counter",
  "signature-trio": "Signature trio",
  "left-wall": "Left wall",
  "right-wall": "Right wall",
};

function Loading({ ready }: { ready: boolean }) {
  const { progress } = useProgress();
  if (ready) return null;
  return (
    <div className="loading" role="status">
      <span>Loading boutique {Math.round(progress)}%</span>
    </div>
  );
}

type Stats = { fps: number; calls: number; triangles: number };

/** Frame rate and draw calls, for the ?perf overlay (open it on the target laptop or phone). */
function PerfProbe({ onStats }: { onStats: (s: Stats) => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  // For profiling from the browser console on the device under test (only with ?perf).
  (window as unknown as { __zbScene?: unknown }).__zbScene = scene;
  const acc = useRef({ frames: 0, t: performance.now() });
  useFrame(() => {
    const a = acc.current;
    a.frames++;
    const now = performance.now();
    if (now - a.t < 500) return;
    // With the post passes on, the renderer's own counter only holds the last full-screen pass.
    const calls = frameStats.sceneCalls || gl.info.render.calls;
    const triangles = frameStats.sceneTriangles || gl.info.render.triangles;
    onStats({ fps: (a.frames * 1000) / (now - a.t), calls, triangles });
    a.frames = 0;
    a.t = now;
  });
  return null;
}

export default function StoreExperience() {
  const quality = useMemo(detectQuality, []);
  const showPerf = useMemo(() => new URLSearchParams(window.location.search).has("perf"), []);
  const [stats, setStats] = useState<Stats | null>(null);
  // Start at the tier's best resolution; drop to its floor if the frame rate cannot keep up.
  const [dpr, setDpr] = useState(quality.dpr[1]);
  const [world, setWorld] = useState<World | null>(null);
  const [view, setView] = useState("entrance");
  const [hover, setHover] = useState<string | null>(null);
  // The scroll story is the front door; ?explore (or the button at the end of the film) opens the free walk.
  const [mode, setMode] = useState<"story" | "explore">(() => (new URLSearchParams(window.location.search).has("explore") ? "explore" : "story"));
  const [exposure, setExposure] = useState(0);
  const onWorld = useCallback((w: World, exp: number) => {
    setWorld(w);
    setExposure(exp);
  }, []);
  const explore = useCallback(() => {
    window.scrollTo(0, 0);
    setMode("explore");
  }, []);
  const nav = useRef<NavApi>(null);

  const goTo = useCallback(
    (id: string) => {
      const v = world?.views[id];
      if (!v) return;
      setView(id);
      void nav.current?.goTo(v);
    },
    [world],
  );

  const walk = useCallback((p: Vector3) => {
    if (nav.current?.walkTo(p)) setView("");
  }, []);

  return (
    <>
    <div className="stage" data-ready={world ? "true" : "false"} data-view={view} data-tier={quality.tier} data-mode={mode}>
      <Canvas dpr={dpr} camera={{ fov: 62, near: 0.02, far: 60, position: [0, 1.6, 3] }} gl={{ antialias: true }} aria-label="Interactive 3D boutique">
        <color attach="background" args={[mode === "story" ? "#000000" : "#1a1512"]} />
        <PerformanceMonitor onDecline={() => setDpr(quality.dpr[0])} onIncline={() => setDpr(quality.dpr[1])} />
        {showPerf && <PerfProbe onStats={setStats} />}
        <Suspense fallback={null}>
          <StoreScene quality={quality} onWorld={onWorld} onFloorClick={walk} onHover={setHover} />
          {world && mode === "explore" && <Walker world={world} ref={nav} />}
          {world && mode === "story" && <StoryRig exposure={exposure} world={world} />}
        </Suspense>
      </Canvas>

      {mode === "explore" && <Loading ready={!!world} />}

      {mode === "explore" && (
      <>
      <header className="hud">
        <div>
          <strong>Malik&apos;s Aroma</strong>
          <span className="muted"> · 3D boutique · preview</span>
        </div>
        {world && <span className="pill">{world.productSlots} product slots</span>}
      </header>

      {world && (
        <nav className="views" aria-label="Go to">
          {Object.keys(world.views).map((id) => (
            <button key={id} onClick={() => goTo(id)} aria-pressed={view === id}>
              {VIEW_LABELS[id] ?? id}
            </button>
          ))}
        </nav>
      )}

      {showPerf && stats && (
        <pre className="perf" aria-hidden>
          {`${quality.tier} · ${stats.fps.toFixed(0)} fps · ${stats.calls} draws · ${(stats.triangles / 1000).toFixed(0)}k tris · dpr ${dpr}`}
        </pre>
      )}

      {world && <p className="hint">{hover ?? "Drag to look · Click the floor to walk · WASD / arrow keys to move"}</p>}
      <button className="back-to-story" onClick={() => setMode("story")}>Back to the film</button>
      </>
      )}
    </div>
    {mode === "story" && <StoryOverlay ready={!!world} onExplore={explore} />}
    </>
  );
}
