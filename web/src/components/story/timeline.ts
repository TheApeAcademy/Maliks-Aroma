import { Vector3 } from "three";

/**
 * THE DROP, as numbers. Everything is a pure function of `s`, the scroll position measured in screen
 * heights, so any frame of the film can be reproduced exactly (tests jump straight to a scene).
 */
export const STORY_LENGTH = 29.5; // screens of scroll

/** Scene boundaries, in screens. */
export const S = {
  darkness: 0,
  rise: 1.2,
  swell: 2.2,
  letGo: 2.95,
  impact: 4.15,
  wakeStart: 4.3,
  wakeEnd: 8.2,
  house: 8.2,
  standStart: 9.6,
  growStart: 10.0,
  growEnd: 12.2,
  walls: 13.4,
  scent: 16.8,
  moods: [16.9, 17.8, 18.7] as const,
  choose: 19.3,
  portal: 19.4, // from here the camera path is in "virtual" coordinates (see PORTAL)
  heroRise: [19.6, 20.4] as const,
  archOpen: [20.4, 21.0] as const,
  through: [21.1, 22.0] as const,
  world: 22.0,
  name: 22.15,
  notes: [22.6, 23.6] as const,
  dial: 24.2,
  dialTurn: [24.9, 26.2] as const,
  fade: [26.3, 26.8, 27.25] as const, // to black, teleport home, back from black
  endStart: 26.8,
  dimStart: 27.8,
  dimEnd: 28.8,
  footer: 28.6,
};

/**
 * The portal. In the store an arch opens at ARCH_Z; beyond it lies the scent world, built far away at
 * WORLD. The camera path is written as if the world sat right behind the arch ("virtual" coordinates);
 * anything past the arch is shifted by OFFSET into the real world set. The arch shows a live view of
 * that same place, so stepping through is seamless.
 */
export const PORTAL = {
  archZ: -1.9,
  archCenter: new Vector3(-0.15, 1.45, -1.9),
  archSize: [0.66, 1.02] as const,
  world: new Vector3(0, 1.45, 60),
  /** The hero bottle's home in virtual coordinates (WORLD minus OFFSET). */
  heroVirtual: new Vector3(-0.15, 1.45, -2.95),
  offset: new Vector3(0.15, 0, 62.95),
  dialRadius: 0.5,
  dialCount: 10,
};
/** Dial centre (virtual): below where the hero bottle floats. */
export const DIAL_CENTER_V = new Vector3(-0.15, 0.88, -2.95);

export const IMPACT = new Vector3(0, 0, 1.25);
export const STOPPER_TIP = 3.25;
export const DROP_RADIUS = 0.028;
export const STAND_CENTER = new Vector3(0, 0, -0.3);

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const range = (s: number, a: number, b: number) => clamp01((s - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeIn = (t: number) => t * t;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Ease = "inOut" | "linear" | "in" | "out";
type Key = { s: number; p: [number, number, number]; t: [number, number, number]; ease?: Ease; stop?: boolean };

const orbit = (deg: number, r: number, y: number): [number, number, number] => {
  const a = (deg * Math.PI) / 180;
  return [STAND_CENTER.x + Math.cos(a) * r, y, STAND_CENTER.z + Math.sin(a) * r];
};

/** The camera's shot list. Repeated poses are holds; the fall (scene 3) is computed from the drop itself. */
const KEYS: Key[] = [
  { s: 0, p: [0.15, 0.5, 3.3], t: [0, 1.0, 0.4] },
  { s: 1.2, p: [0.12, 0.7, 3.2], t: [0, 1.6, 1.0] },
  { s: 2.2, p: [0.06, 2.95, 1.95], t: [0, 3.2, 1.25] },
  { s: 2.9, p: [0.03, 3.18, 1.6], t: [0, 3.2, 1.25], stop: true },
  // 2.9 to 4.15: following the drop down (see fallCamera)
  { s: 4.15, p: [0.03, 0.07, 1.62], t: [0, 0.03, 1.25], stop: true },
  { s: 4.9, p: [0.12, 0.42, 2.3], t: [0, 0.12, 1.0] },
  { s: 6.6, p: [0.3, 1.05, 3.15], t: [0, 1.0, 0.3] },
  { s: 8.2, p: [0.12, 1.6, 2.9], t: [0, 1.7, -3.6] },
  { s: 9.6, p: [0.12, 1.6, 2.9], t: [0, 1.7, -3.6] },
  { s: 10.2, p: orbit(72, 2.1, 1.05), t: [0, 1.0, -0.3], ease: "in" },
  { s: 11.0, p: orbit(15, 1.95, 1.5), t: [0, 1.45, -0.3], ease: "linear" },
  { s: 11.8, p: orbit(-50, 1.8, 1.95), t: [0, 1.8, -0.3], ease: "linear" },
  { s: 12.5, p: [0.08, 3.55, -0.12], t: [0, 0.9, -0.32], ease: "out" },
  { s: 13.4, p: [-0.12, 3.5, -0.1], t: [0, 0.9, -0.32] },
  // The walls: down the stand's left side, along the left wall, then across the front to the right wall
  // (kept clear of the stand's branches, which reach about 0.7 m from its trunk).
  { s: 13.9, p: [-0.95, 2.75, -0.7], t: [-2.65, 1.6, -2.4] },
  { s: 14.3, p: [-1.05, 1.6, -2.0], t: [-2.65, 1.55, -2.7] },
  { s: 15.1, p: [-1.05, 1.5, 0.6], t: [-2.65, 1.5, -1.7] },
  { s: 15.35, p: [0.0, 1.55, 1.1], t: [1.2, 1.6, -1.6] },
  { s: 15.6, p: [1.05, 1.6, 0.35], t: [2.65, 1.7, -0.9] },
  { s: 16.4, p: [1.73, 1.75, -1.4], t: [2.13, 2.3, -3.5] },
  { s: 17.0, p: [-0.2, 1.55, -1.0], t: [-0.2, 1.25, -3.1] },
  { s: 19.4, p: [-0.15, 1.52, -0.95], t: [-0.2, 1.3, -3.1] },
  // Portal (virtual coordinates): face the rising bottle, hold while the arch opens, go through.
  { s: 20.3, p: [-0.15, 1.5, -1.0], t: [-0.15, 1.45, -1.9] },
  { s: 21.1, p: [-0.15, 1.48, -1.06], t: [-0.15, 1.45, -1.9] },
  { s: 22.0, p: [-0.15, 1.46, -2.38], t: [-0.15, 1.45, -3.3], ease: "out" },
  { s: 23.1, p: [0.2, 1.5, -2.42], t: [-0.15, 1.45, -2.95] },
  { s: 24.1, p: [-0.47, 1.55, -2.4], t: [-0.15, 1.45, -2.95] },
  { s: 24.9, p: [-0.15, 1.72, -1.72], t: [-0.15, 0.8, -2.95] },
  { s: 26.75, p: [-0.15, 1.74, -1.66], t: [-0.15, 0.8, -2.95], stop: true },
  // Home: the entrance, for the lights out.
  { s: 26.8, p: [0.12, 1.6, 2.9], t: [0, 1.5, -3.6], stop: true },
  { s: 28.0, p: [0.12, 1.58, 3.0], t: [0, 1.5, -3.6] },
  { s: 29.5, p: [0.12, 1.55, 3.15], t: [0, 1.4, -3.6] },
];

const FALL_FROM = KEYS.findIndex((k) => k.s === 2.9);

function ease(t: number, e: Ease = "inOut") {
  if (e === "linear") return t;
  if (e === "in") return t * t;
  if (e === "out") return 1 - (1 - t) * (1 - t);
  return smooth(t);
}

const same = (a: Key, b: Key) => a.p.every((v, i) => v === b.p[i]) && a.t.every((v, i) => v === b.t[i]);

/** Tangent at key i (Catmull-Rom), zero at the ends and next to holds so the camera never loops. */
function tangent(keys: Key[], i: number, f: "p" | "t", c: number) {
  if (i <= 0 || i >= keys.length - 1 || keys[i].stop || same(keys[i], keys[i - 1]) || same(keys[i], keys[i + 1])) return 0;
  const span = (keys[i + 1].s - keys[i - 1].s) / 2;
  return ((keys[i + 1][f][c] - keys[i - 1][f][c]) / (keys[i + 1].s - keys[i - 1].s)) * span;
}

function hermite(a: number, b: number, ma: number, mb: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * ma + (-2 * t3 + 3 * t2) * b + (t3 - t2) * mb;
}

function sample(keys: Key[], s: number, pos: Vector3, tgt: Vector3) {
  let i = 0;
  while (i < keys.length - 2 && s >= keys[i + 1].s) i++;
  const k1 = keys[i];
  const k2 = keys[i + 1];
  const u = ease(clamp01((s - k1.s) / (k2.s - k1.s)), k1.ease);
  // Tangents are per unit of s; scale them to this segment's length.
  const len = k2.s - k1.s;
  const scale = (j: number) => len / ((keys[Math.min(j + 1, keys.length - 1)].s - keys[Math.max(j - 1, 0)].s) / 2 || 1);
  for (const [f, out] of [["p", pos], ["t", tgt]] as const) {
    const v = [0, 1, 2].map((c) => hermite(k1[f][c], k2[f][c], tangent(keys, i, f, c) * scale(i), tangent(keys, i + 1, f, c) * scale(i + 1), u));
    out.set(v[0], v[1], v[2]);
  }
}

/** Height of the drop's centre: it hangs, lets go, and falls in slow motion, accelerating. */
export function dropY(s: number) {
  const hang = STOPPER_TIP - DROP_RADIUS * 1.05;
  if (s < S.letGo) return hang;
  return lerp(hang, DROP_RADIUS * 0.6, easeIn(range(s, S.letGo, S.impact - 0.05)));
}

/** Drop size: swells on the stopper's tip, then holds until it hits the floor. */
export function dropScale(s: number) {
  if (s >= S.impact) return 0;
  return easeOut(range(s, S.swell + 0.1, S.letGo - 0.05));
}

const tmpA = new Vector3();
const tmpB = new Vector3();

export function cameraAt(s: number, pos: Vector3, tgt: Vector3) {
  if (s > KEYS[FALL_FROM].s && s < S.impact) {
    // Fall: the camera drops with the drop, a little behind and above it, easing into the floor shot.
    const y = dropY(s);
    pos.set(0.03, y + 0.035, 1.25 + 0.36);
    tgt.set(0, y - 0.005, 1.25);
    const blendIn = smooth(range(s, KEYS[FALL_FROM].s, KEYS[FALL_FROM].s + 0.15));
    sample(KEYS, KEYS[FALL_FROM].s, tmpA, tmpB);
    pos.lerpVectors(tmpA, pos, blendIn);
    tgt.lerpVectors(tmpB, tgt, blendIn);
    // Land exactly on the impact key so there is no jump at the cut.
    const land = smooth(range(s, S.impact - 0.25, S.impact));
    sample(KEYS, S.impact, tmpA, tmpB);
    pos.lerp(tmpA, land);
    tgt.lerp(tmpB, land);
    return;
  }
  sample(KEYS, s, pos, tgt);
  if (s >= S.portal && s < S.endStart && (s >= S.world || pos.z < PORTAL.archZ)) {
    pos.add(PORTAL.offset);
    tgt.add(PORTAL.offset);
  }
}

/** Virtual to real: past the arch (or once in the world), shift into the world set. */
export function toReal(v: Vector3, s: number, out: Vector3) {
  out.copy(v);
  if (s >= S.portal && s < S.endStart && (s >= S.world || v.z < PORTAL.archZ)) out.add(PORTAL.offset);
  return out;
}

/** Radius of the sphere of light that wakes the room (0 = dark, large = fully lit). */
export function revealRadius(s: number) {
  if (s < S.impact) return 0;
  if (s < S.endStart) return lerp(0.02, 11, Math.pow(range(s, S.impact, S.wakeEnd), 1.6));
  return lerp(11, 0, smooth(range(s, S.dimStart, S.dimEnd)));
}

/** Strength of the gold edge of the light. */
export function rimStrength(s: number) {
  if (s < S.impact) return 0;
  if (s < S.endStart) return 1 - range(s, S.wakeEnd - 1.2, S.wakeEnd);
  return range(s, S.dimStart, S.dimStart + 0.3);
}

/** Top of the prestige stand: a bare stump until it grows in chapter 02. */
export function growY(s: number) {
  if (s < S.growStart) return 0.78;
  if (s >= S.growEnd) return 1000;
  return lerp(0.78, 2.6, smooth(range(s, S.growStart, S.growEnd - 0.05)));
}

/** The beam of light over the drop. */
export function beamStrength(s: number) {
  // Dims while the drop falls, so it falls through darkness with only the wordmark behind it.
  const fall = 1 - 0.85 * smooth(range(s, S.letGo, S.letGo + 0.5)) * (1 - range(s, S.impact - 0.1, S.impact));
  const on = smooth(range(s, 0.15, 0.8)) * fall;
  const off = 1 - smooth(range(s, S.impact + 0.6, S.impact + 2.4));
  return on * off;
}

/** Index of the mood shown (After Dark, Floral, Fresh) and how strongly. */
export function moodAt(s: number): { a: number; b: number; t: number; weight: number } {
  const [m0, m1, m2] = S.moods;
  const weight = smooth(range(s, m0 - 0.2, m0 + 0.3)) * (1 - smooth(range(s, S.choose, S.choose + 0.7)));
  if (s < m1) return { a: 0, b: 0, t: 0, weight };
  if (s < m2) return { a: 0, b: 1, t: smooth(range(s, m1 - 0.25, m1 + 0.25)), weight };
  return { a: 1, b: 2, t: smooth(range(s, m2 - 0.25, m2 + 0.25)), weight };
}

/** Which chapter label shows, or -1 in the prologue and the ending. */
export function chapterAt(s: number) {
  if (s < S.house) return -1;
  if (s < S.standStart) return 0;
  if (s < S.walls) return 1;
  if (s < S.scent) return 2;
  if (s < S.world) return 3;
  if (s >= S.dial && s < S.fade[0]) return 4;
  return -1;
}
