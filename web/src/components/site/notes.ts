import { FEATURED, PRODUCTS } from "@/components/landing/catalogue";

/**
 * The eight notes and where each ingredient travels in the 1280×720 film (time s, x, y), from the design's
 * V3NotesLive. Counts and oil names come from the catalogue.
 */
type Track = [number, number, number][];
const RAW: { name: string; what: string; re: RegExp; track: Track }[] = [
  { name: "Oud", what: "Charred agarwood, smoke", re: /\boud\b/i, track: [[-0.3, 860, 380], [0, 660, 380], [0.4, 470, 382], [0.83, 240, 390], [1.25, 30, 400]] },
  { name: "Amber", what: "Glowing resin", re: /\bamber\b/i, track: [[0.9, 1120, 390], [1.17, 971, 404], [1.5, 852, 378], [1.83, 646, 378], [2.17, 412, 380], [2.5, 176, 387], [2.75, 20, 380]] },
  { name: "Musk", what: "Ivory silk, softly blooming", re: /\bmusk\b/i, track: [[1.95, 1160, 300], [2.17, 1019, 307], [2.5, 868, 355], [2.83, 744, 347], [3.17, 603, 348], [3.5, 439, 341], [3.83, 200, 330], [4.05, 60, 330]] },
  { name: "Vanilla", what: "Pods and their flowers", re: /\bvanilla\b/i, track: [[3.55, 960, 340], [3.83, 768, 344], [4.0, 657, 335], [4.33, 497, 349], [4.67, 239, 378], [4.83, 113, 395], [5.0, 20, 410]] },
  { name: "Rose", what: "A red rose, petals falling", re: /\brose\b/i, track: [[4.6, 1020, 300], [4.83, 907, 308], [5.0, 836, 309], [5.33, 690, 300], [5.5, 555, 342], [5.83, 309, 357], [6.0, 176, 372], [6.17, 70, 414]] },
  { name: "Saffron", what: "Red-orange threads", re: /\bsaffron\b/i, track: [[5.75, 900, 330], [6.0, 737, 349], [6.17, 665, 340], [6.33, 587, 328], [6.5, 511, 331], [6.67, 396, 341], [6.83, 290, 352], [7.0, 173, 345], [7.17, 80, 369]] },
  { name: "Jasmine", what: "White blossoms", re: /\bjasmine\b/i, track: [[6.7, 1020, 330], [7.0, 900, 358], [7.17, 842, 357], [7.33, 778, 356], [7.5, 705, 357], [7.67, 640, 365], [7.83, 500, 360], [8.0, 350, 360], [8.17, 160, 340], [8.33, 50, 330]] },
  { name: "Sandalwood", what: "Golden shavings, wood haze", re: /\bsandalwood\b/i, track: [[7.75, 1100, 340], [8.0, 964, 346], [8.17, 853, 364], [8.33, 773, 363], [8.5, 750, 361], [8.67, 704, 363], [8.83, 640, 363], [9.0, 569, 366], [9.33, 414, 391], [9.67, 252, 444], [10.0, 170, 480]] },
];

// Signature oils first (in house order), then the rest of the catalogue.
const ORDERED = [...FEATURED, ...PRODUCTS.filter((p) => !FEATURED.includes(p))];

export const NOTES = RAW.map((n) => {
  const oils = ORDERED.filter((p) => n.re.test(p.profile));
  return { ...n, count: oils.length, oils: oils.slice(0, 3).map((p) => p.name) };
});

/** Where a note's ingredient is at film time t (image px), or null when it is off screen. */
export function at(track: Track, t: number): [number, number] | null {
  if (t < track[0][0] || t > track[track.length - 1][0]) return null;
  for (let i = 0; i < track.length - 1; i++) {
    const a = track[i], b = track[i + 1];
    if (t >= a[0] && t <= b[0]) {
      const u = (t - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    }
  }
  return [track[track.length - 1][1], track[track.length - 1][2]];
}
/** The film time when a note sits best in frame (the first point left of 700 px), for the rail. */
export const bestTime = (track: Track) => (track.find((q) => q[1] <= 700) || track[Math.floor(track.length / 2)])[0];
