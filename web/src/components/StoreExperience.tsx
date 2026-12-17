"use client";

import { useProgress } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useCallback, useRef, useState } from "react";
import type { Vector3 } from "three";
import type { World } from "@/lib/types";
import { StoreScene } from "./StoreScene";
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

export default function StoreExperience() {
  const [world, setWorld] = useState<World | null>(null);
  const [view, setView] = useState("entrance");
  const [hover, setHover] = useState<string | null>(null);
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
    <div className="stage" data-ready={world ? "true" : "false"} data-view={view}>
      <Canvas dpr={[1, 2]} camera={{ fov: 62, near: 0.02, far: 60, position: [0, 1.6, 3] }} gl={{ antialias: true }} aria-label="Interactive 3D boutique">
        <color attach="background" args={["#1a1512"]} />
        <Suspense fallback={null}>
          <StoreScene onWorld={setWorld} onFloorClick={walk} onHover={setHover} />
          {world && <Walker world={world} ref={nav} />}
        </Suspense>
      </Canvas>

      <Loading ready={!!world} />

      <header className="hud">
        <div>
          <strong>Malik&apos;s Aroma</strong>
          <span className="muted"> · 3D boutique · blockout</span>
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

      {world && <p className="hint">{hover ?? "Drag to look · Click the floor to walk · WASD / arrow keys to move"}</p>}
    </div>
  );
}
