/**
 * The films play on their own. Scrolling down (or arriving) plays a film forward at normal speed;
 * scrolling up rewinds it at normal speed, and it holds where the rewind stops.
 * A film off screen pauses. Every frame of each film is a keyframe, so rewinding is smooth.
 */
type Film = { v: HTMLVideoElement; on: boolean; back: number | null };
const films = new Set<Film>();
let armed = false;
let dir: "down" | "up" = "down";
let lastScroll = 0;
let lastY = 0;

function tryPlay(f: Film) {
  if (!f.on || f.v.ended || !f.v.paused || dir === "up") return;
  f.v.play().catch(() => {});
}

function arm() {
  if (armed || typeof window === "undefined") return;
  armed = true;
  lastY = window.scrollY;
  window.addEventListener(
    "scroll",
    () => {
      const y = window.scrollY;
      if (Math.abs(y - lastY) < 1) return;
      dir = y > lastY ? "down" : "up";
      lastY = y;
      lastScroll = performance.now();
    },
    { passive: true },
  );
  // Some phones refuse autoplay (low power mode). A real tap or key counts as permission: retry then.
  const retry = () => films.forEach(tryPlay);
  for (const ev of ["touchend", "click", "keydown", "pointerup"]) window.addEventListener(ev, retry, { passive: true });
}

/** Register a film. Call the returned function every frame with whether its place is on screen. */
export function film(v: HTMLVideoElement) {
  arm();
  v.muted = true;
  v.defaultMuted = true;
  v.setAttribute("muted", "");
  v.setAttribute("playsinline", "");
  v.playsInline = true;
  v.loop = false;
  const f: Film = { v, on: false, back: null };
  films.add(f);
  const onReady = () => tryPlay(f);
  v.addEventListener("loadeddata", onReady);
  v.addEventListener("canplay", onReady);
  let prev = performance.now();

  const tick = (on: boolean) => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (!on) {
      if (f.on) v.pause();
      f.on = false;
      f.back = null;
      return;
    }
    f.on = true;
    const scrolling = now - lastScroll < 180;
    if (scrolling && dir === "up") {
      // Rewind at normal speed while the visitor scrolls up.
      if (!v.paused) v.pause();
      f.back = Math.max(0, (f.back ?? v.currentTime) - dt);
      if (!v.seeking && Math.abs(v.currentTime - f.back) > 0.02) v.currentTime = f.back;
      return;
    }
    if (f.back !== null) {
      // The rewind stopped: hold here until the visitor scrolls down again.
      if (!scrolling) return;
      f.back = null;
    }
    tryPlay(f);
  };
  const dispose = () => {
    films.delete(f);
    v.removeEventListener("loadeddata", onReady);
    v.removeEventListener("canplay", onReady);
  };
  return Object.assign(tick, { dispose });
}

/** Seconds into the film, or its full length once it has ended. */
export function filmTime(v: HTMLVideoElement) {
  return v.ended ? v.duration || 10 : v.currentTime;
}
