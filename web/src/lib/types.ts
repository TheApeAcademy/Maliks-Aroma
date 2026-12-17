import type { Box3, Object3D } from "three";

export type Vec3 = [number, number, number];

/** A named camera pose: where the visitor stands and what they look at (Y-up world space). */
export type View = { position: Vec3; target: Vec3 };

export type Spawn = { position: Vec3; lookAt: Vec3; eyeHeight: number };

/** Everything the camera and interactions need, read from the GLB extras. */
export type World = {
  colliders: Box3[];
  walkables: Object3D[];
  spawn: Spawn;
  views: Record<string, View>;
  productSlots: number;
};
