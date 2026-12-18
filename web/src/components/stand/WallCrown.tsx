"use client";

import { useMemo } from "react";
import { Color, ExtrudeGeometry, MeshPhysicalMaterial, Path, Shape, Vector2 } from "three";
import { CROWN } from "./path";
import shape from "./crownShape.json";

/**
 * The Malik's crown in gold on the counter wall, above the lettering: traced from the logo and extruded,
 * so it catches the store's reflections like the bottle collars do. The move into the boutique starts on it.
 */
export function WallCrown() {
  const geo = useMemo(() => {
    const toV = (pts: number[][]) => pts.map(([x, y]) => new Vector2(x, y));
    const shapes = shape.shapes.map((s) => {
      const sh = new Shape(toV(s.outer));
      for (const h of s.holes) sh.holes.push(new Path(toV(h)));
      return sh;
    });
    // The outline is one unit tall; depth and bevel in the same units.
    const g = new ExtrudeGeometry(shapes, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 3, curveSegments: 4 });
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(
    () => new MeshPhysicalMaterial({ color: new Color(1.0, 0.74, 0.36), metalness: 1, roughness: 0.2, clearcoat: 0.4, clearcoatRoughness: 0.15, envMapIntensity: 2.2 }),
    [],
  );
  const h = CROWN.width / shape.aspect;
  return <mesh geometry={geo} material={mat} position={[CROWN.at.x, CROWN.at.y, CROWN.at.z - 0.012]} scale={[h, h, h]} />;
}
