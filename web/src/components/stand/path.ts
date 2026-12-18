import { Vector3 } from "three";

/**
 * The move, as numbers: one camera, one angle, moving in a straight line. It starts tight on the
 * Malik's sign above the counter and pulls straight back through the boutique. The stand rises into
 * the frame from below as the camera passes over the back of it, and the move ends with the whole
 * stand in view, the store behind it. No steering: the visitor only controls the pace (scroll).
 */
const PITCH = (-25 * Math.PI) / 180; // looking down a little: centred on the sign at the start, on the stand at the end
const START = new Vector3(0.12, 3.0, -2.75); // about 1 m from the sign (it hangs at 2.45 to 2.7 m, at z = -3.71)
const END = new Vector3(0.05, 3.0, 2.65); // well inside the shopfront glass (z = 3.75)
const DIR = new Vector3(0, Math.sin(PITCH), -Math.cos(PITCH));

export const STAND_CENTER = new Vector3(0, 0, -0.3);
/** Distance from the end pose to the stand's trunk: what the lens focuses on when the background blurs. */
export const STAND_DISTANCE = Math.hypot(END.z - STAND_CENTER.z, END.y - 1.3);

const smooth = (t: number) => t * t * (3 - 2 * t);

export function moveAt(s: number, p: Vector3, t: Vector3) {
  // Hold a beat on the sign, then glide back and arrive softly.
  const u = smooth(Math.min(1, Math.max(0, (s - 0.04) / 0.94)));
  p.lerpVectors(START, END, u);
  t.copy(p).add(DIR);
}
