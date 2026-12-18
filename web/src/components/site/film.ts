/** Scroll-scrubbed video: every frame is a keyframe, so seeking to any time is instant. */
const FPS = 24;

export function prepFilm(v: HTMLVideoElement) {
  v.muted = true;
  v.playsInline = true;
  // Some mobile browsers only paint seeks after the video has played once: unlock on the first touch.
  const unlock = () => {
    v.play().then(() => v.pause()).catch(() => {});
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("touchstart", unlock);
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("touchstart", unlock, { passive: true });
  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("touchstart", unlock);
  };
}

/** Show the frame at t seconds. Skips while a seek is in flight; the next animation frame catches up. */
export function scrubTo(v: HTMLVideoElement, t: number) {
  if (v.readyState < 1 || v.seeking) return;
  const end = (v.duration || 10) - 0.5 / FPS;
  const target = Math.min(end, Math.max(0, Math.round(t * FPS) / FPS + 0.25 / FPS));
  if (Math.abs(v.currentTime - target) < 0.5 / FPS) return;
  v.currentTime = target;
}
