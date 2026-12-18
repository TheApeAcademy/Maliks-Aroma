/**
 * The films just play: muted, inline, looping, whenever they are on screen, and pause when they are not.
 * Phones that refuse autoplay start them on the first touch, click or key.
 */
type Film = { v: HTMLVideoElement; on: boolean };
const films = new Set<Film>();
let armed = false;

function tryPlay(f: Film) {
  if (!f.on || !f.v.paused) return;
  f.v.play().catch(() => {});
}
function arm() {
  if (armed || typeof window === "undefined") return;
  armed = true;
  const retry = () => films.forEach(tryPlay);
  for (const ev of ["touchend", "click", "keydown", "pointerup"]) window.addEventListener(ev, retry, { passive: true });
}

export function film(v: HTMLVideoElement) {
  arm();
  v.muted = true;
  v.defaultMuted = true;
  v.setAttribute("muted", "");
  v.setAttribute("playsinline", "");
  v.playsInline = true;
  v.loop = true;
  const f: Film = { v, on: false };
  films.add(f);
  const ready = () => tryPlay(f);
  v.addEventListener("loadeddata", ready);
  v.addEventListener("canplay", ready);
  const tick = (on: boolean) => {
    if (!on) {
      if (f.on) v.pause();
      f.on = false;
      return;
    }
    f.on = true;
    tryPlay(f);
  };
  const dispose = () => {
    films.delete(f);
    v.removeEventListener("loadeddata", ready);
    v.removeEventListener("canplay", ready);
  };
  return Object.assign(tick, { dispose });
}

export function filmTime(v: HTMLVideoElement) {
  return v.currentTime;
}
