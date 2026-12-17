"use client";

import dynamic from "next/dynamic";

// WebGL only runs in the browser, so the 3D boutique is never server-rendered.
const StoreExperience = dynamic(() => import("./StoreExperience"), {
  ssr: false,
  loading: () => (
    <div className="loading" role="status">
      <span>Loading boutique</span>
    </div>
  ),
});

export function StoreClient() {
  return <StoreExperience />;
}
