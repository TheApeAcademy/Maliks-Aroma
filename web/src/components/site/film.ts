/** The films play on their own, once per page load, and then hold their last frame. A reload plays them again. */
const played = new Set<string>();

export function playOnce(v: HTMLVideoElement, key: string) {
  if (played.has(key)) return;
  played.add(key);
  v.muted = true;
  v.playsInline = true;
  v.loop = false;
  const go = () => v.play().catch(() => {});
  v.play().catch(() => {
    // Autoplay refused (e.g. low power mode): start on the first touch or key instead.
    const once = () => {
      go();
      window.removeEventListener("pointerdown", once);
      window.removeEventListener("keydown", once);
    };
    window.addEventListener("pointerdown", once, { passive: true });
    window.addEventListener("keydown", once);
  });
}

/** Seconds into the film, or its full length once it has ended. */
export function filmTime(v: HTMLVideoElement) {
  return v.ended ? v.duration || 10 : v.currentTime;
}
