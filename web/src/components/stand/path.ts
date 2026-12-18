import { Vector3 } from "three";

/**
 * The move, as numbers. No steering: scroll sets where on the path the camera is, so scrolling back
 * up plays it backwards.
 *
 * 1. Tight on the Malik's sign, the camera pulls straight back at ceiling height, looking a little
 *    down, so the whole store passes under it.
 * 2. Near the shopfront it comes down a gentle slope to eye level, turning to face the stand from
 *    across the room: the whole boutique in view, stand in the middle.
 * 3. A beat, then it walks forward to the stand until the bottles fill the view, and the store
 *    behind falls out of focus.
 */
const PITCH = (-25 * Math.PI) / 180;
const START = new Vector3(0.12, 3.0, -2.75); // about 1 m from the sign (2.45 to 2.7 m up, at z = -3.71)
const SLOPE = new Vector3(0.06, 3.0, 2.6); // the curve's guide point: level, then down the slope
const FAR = new Vector3(0.0, 1.45, 3.25); // eye level, across the room (the shopfront glass is at z = 3.75)
const NEAR = new Vector3(0.0, 1.42, 1.85); // eye level, about 2.2 m from the trunk
const TRUNK = new Vector3(0, 1.3, -0.3); // the middle of the stand's bottles
const DIR = new Vector3(0, Math.sin(PITCH), -Math.cos(PITCH));
/** Scroll shares: pull back and slope down, hold across the room, walk to the stand. */
const BACK_END = 0.66;
const WALK_START = 0.72;

/** The gold crown on the counter wall, above the MALIK'S lettering (centre, width in metres). */
export const CROWN = { at: new Vector3(0.196, 3.065, -3.705), width: 0.8 };
/** The move opens tight on the crown, the page's crown carried into the room, and pulls back to the sign. */
/** The crown face: its back sits on the wall, its front (depth plus bevel) stands out from it. */
const CROWN_FACE = CROWN.at.z - 0.025 + (0.1 + 0.03) * (CROWN.width / 1.5528);
const CROWN_EYE = new Vector3();
/** How far the camera stands off the crown face so it fills CROWN_FILL of the width (set per frame by the rig). */
export const crownView = { d: 0.6 };
const CROWN_END = 0.09;

export const STAND_CENTER = new Vector3(0, 0, -0.3);

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (t: number) => t * t * (3 - 2 * t);
const dir = new Vector3();
const look = new Vector3();

/** Portrait screens start further from the sign, so the whole name fits across. */
const START_NARROW = START.clone().add(new Vector3(0, 0, 0.8));

export function moveAt(s: number, p: Vector3, t: Vector3, narrow = false) {
  const a = narrow ? START_NARROW : START;
  if (s < CROWN_END) {
    // Off the crown: straight back and down until the whole sign is in view.
    // Held square-on while the page's crown hands over, then off the crown.
    const c = smooth(clamp01((s - 0.035) / (CROWN_END - 0.035)));
    CROWN_EYE.set(CROWN.at.x, CROWN.at.y, CROWN_FACE + crownView.d);
    p.lerpVectors(CROWN_EYE, a, c);
    look.copy(CROWN.at).sub(p).normalize();
    dir.copy(look).lerp(DIR, c).normalize();
    t.copy(p).add(dir);
    return;
  }
  if (s <= WALK_START) {
    // Pull back and slope down: one curve (no corner where the level part meets the slope).
    const v = smooth(clamp01((s - CROWN_END) / (BACK_END - CROWN_END)));
    const k0 = (1 - v) * (1 - v);
    const k1 = 2 * (1 - v) * v;
    const k2 = v * v;
    p.set(k0 * a.x + k1 * SLOPE.x + k2 * FAR.x, k0 * a.y + k1 * SLOPE.y + k2 * FAR.y, k0 * a.z + k1 * SLOPE.z + k2 * FAR.z);
    // The angle stays fixed on the way back, then turns to the stand as it comes down.
    look.copy(TRUNK).sub(p).normalize();
    dir.copy(DIR).lerp(look, smooth(clamp01((v - 0.55) / 0.45))).normalize();
  } else {
    // Walk to the stand, straight on.
    const w = smooth(clamp01((s - WALK_START) / (0.99 - WALK_START)));
    p.lerpVectors(FAR, NEAR, w);
    dir.copy(TRUNK).sub(p).normalize();
  }
  t.copy(p).add(dir);
}

/** How far into the walk to the stand (0 across the room, 1 at the stand). */
export const walkAt = (s: number) => smooth(clamp01((s - WALK_START) / (0.99 - WALK_START)));

/** Depth of the stand's trunk along the camera's view: what the lens focuses on. */
export function standDepth(p: Vector3, t: Vector3) {
  dir.copy(t).sub(p).normalize();
  return TRUNK.clone().sub(p).dot(dir);
}
