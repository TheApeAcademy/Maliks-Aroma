import { ExtrudeGeometry, Path, Shape, Vector2 } from "three";
import shape from "./crownShape.json";

/** The crown's solid: traced from the logo, extruded deep with a rounded bevel (units: the crown's height). */
export const CROWN_DEPTH = 0.1;
export const CROWN_BEVEL = 0.03;
export const CROWN_ASPECT = shape.aspect;

export function crownGeometry() {
  const toV = (pts: number[][]) => pts.map(([x, y]) => new Vector2(x, y));
  const shapes = shape.shapes.map((s) => {
    const sh = new Shape(toV(s.outer));
    for (const h of s.holes) sh.holes.push(new Path(toV(h)));
    return sh;
  });
  const g = new ExtrudeGeometry(shapes, { depth: CROWN_DEPTH, bevelEnabled: true, bevelThickness: CROWN_BEVEL, bevelSize: 0.014, bevelSegments: 5, curveSegments: 4 });
  g.computeVertexNormals();
  return g;
}

/** Polished gold, like the bottle collars. */
export const CROWN_GOLD = { color: [1.0, 0.86, 0.5] as const, metalness: 1, roughness: 0.12, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 4.2 };
