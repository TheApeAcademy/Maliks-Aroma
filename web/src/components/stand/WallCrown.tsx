"use client";

import { useMemo } from "react";
import { Color, MeshPhysicalMaterial } from "three";
import { CROWN } from "./path";
import { CROWN_ASPECT, CROWN_GOLD, crownGeometry } from "./crownGeo";

/**
 * The Malik's crown in solid polished gold on the counter wall, above the lettering. The move into the
 * boutique starts on it, at the size the page's crown (a render of this same model) hands over at.
 */
export function WallCrown() {
  const geo = useMemo(crownGeometry, []);
  const mat = useMemo(() => {
    const { color, ...rest } = CROWN_GOLD;
    return new MeshPhysicalMaterial({ ...rest, color: new Color(...color) });
  }, []);
  const h = CROWN.width / CROWN_ASPECT;
  return <mesh geometry={geo} material={mat} position={[CROWN.at.x, CROWN.at.y, CROWN.at.z - 0.025]} scale={[h, h, h]} />;
}
