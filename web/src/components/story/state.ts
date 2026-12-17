/** Shared between the scroll (DOM) and the 3D rig (render loop) without React re-renders. */
export const storyState = {
  /** Scroll position in screens, as Lenis reports it (already smoothed). */
  target: 0,
  /** What the 3D world shows: follows target with extra easing, so a hard flick still glides. */
  s: 0,
};

/** Mood grade for the post pass: a colour tint and exposure the story can push the picture through. */
export const postState = {
  tint: [1, 1, 1] as [number, number, number],
  exposure: 1,
  /** Moving particles would smear under progressive refinement: the story turns it off while they show. */
  allowRefine: true,
};
