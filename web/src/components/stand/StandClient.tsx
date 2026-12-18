"use client";

import dynamic from "next/dynamic";

// WebGL only runs in the browser, so the boutique is never server-rendered.
const StandExperience = dynamic(() => import("./StandExperience"), {
  ssr: false,
  loading: () => (
    <div className="st-loading" role="status">
      <span>Opening the boutique</span>
    </div>
  ),
});

export function StandClient() {
  return <StandExperience />;
}
