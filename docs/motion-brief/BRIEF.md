# Malik's Aroma motion brief: honey gold hero, persistent bottle, black and white

This is the full brief for Claude Code. Everything it needs is already in this repo:

- This file: what to build, exact numbers, rules, and what done means.
- `docs/motion-brief/reference/prototype-reference.html`: the working prototype from the design canvas. Its `<script>` holds the exact scrub mapping, frame blending, keyframes and springs. Port that logic; don't reinvent it.
- `web/public/design/gold/000.webp` to `107.webp` (1440 x 900) and `poster.webp`: the hero gold, ready to use.

Design canvas (frames, live prototype, full motion spec), for humans: https://claude.ai/artifact/JUk9mMxz3Ta2GpC5UrzbrQ

Work on branch `claude/bw-persistent-bottle` (this brief is already committed there). Open a pull request into `main` when done. Do not merge it.

## The gold frames

The hero gold is **scrubbed by scroll** (not played on a clock). It behaves like honey: no surface churn, the only motion is the flow itself.
- 000-047: before any scroll there is one round drop at the left; as the visitor scrolls it slowly flows, with gentle waviness, to the centre, where it stops.
- 048-071: it gathers at the lip, the camera eases down, and a thick rope drops and narrows into the bottle's neck (lands at x about 716, y about 347 in frame pixels).
- 072-107: the rope keeps pouring, thins to a thread, and the thread lets go.
- `poster.webp`: frame 000, for first paint and reduced motion.

Already in the repo and used as is:
- `web/public/design/bottle/dark/00–23.webp`: 24-frame turntable (frame 00 = front).
- `web/public/design/bottle/fill/00–11.webp`: pour, level rising, cap seating. Frame 11 is the same image as `dark/00` with 550 px of extra space on top, so the hand-off is pixel-exact when the fill frame is drawn at the same width with `top: -50%; height: 150%` of the bottle box.
- `web/public/design/crown-wall.webp`, `web/public/brand/mark-alpha.png`.

## Scope: only these four things

Do not change the layout, copy or structure of any other section (house/shop, scent families, less is luxury, story, £30 offer, letters, footer).

1. **Gold first (hero).** Pure black. The hero is pinned for 2.2 viewport heights of scroll; hero progress `hp = scrollY / (2.2 × vh)`, smoothed toward the target each frame (`hp += (target - hp) × (1 - e^(-6·dt))`) so wheel steps feel like viscous flow. Scrolling back runs it in reverse.
   - `hp` 0–0.45: frames 000–047 (the drop flows to the centre). Bottle hidden.
   - 0.45–0.62: frames 048–071. The bottle rises into place (offset `(1 - q)^3 × 0.55 vh`, fading in from q = 0.25) with the fill frames clipped by `clip-path: inset(23.8% 0 0 0)`, so their own stream never shows.
   - 0.62–0.92: frames 072–107. The level rises through `fill/00–08`, cross-blending adjacent fill frames by the fractional position (smooth, never stepped). Clip stays on.
   - 0.92–1.0: remove the clip, fade the gold out, and bring the cap down through `fill/08–11` (ease-in-out, cross-blended). "Forty-four oils, one obsession." rises word by word from hp 0.94.
   - Then the turntable takes over at `dark/00` (pixel-identical to `fill/11`) and the persistent bottle starts.
   - Hero bottle: desktop 40% of viewport height tall, centred at x = 50%, y = 47%. Phone: the gold is drawn at 0.4 scale at (4, 150) so the whole stream fits, and the bottle sits under the lip at x = 290, y = 43.7%, 36% tall. Headline top: 74.5% desktop, 68% phone.
2. **One bottle, always.** One fixed layer above every section (`position: fixed`, `pointer-events: none`), mounted once in the layout, never duplicated. Sections declare a state; the bottle travels between them:
   - Focus: centred or on the side the section names, about 52 vh tall. A continuous slow spin of 18°/s. Cross-blend adjacent turntable frames (lower frame opacity 1, next frame opacity = fraction) so it never ticks.
   - Overlay: big (about 80 vh), tilted −8°, in front of headlines. Text never moves for it.
   - Dock: inside the nav, in the top-left spot the crown mark used to hold (the mark moves to the centre, see below). Desktop: 66 px tall, centred at (62, 40), the nav row's centre. Phone: 50 px tall, centred at (30, 32). It reads clearly as the bottle, much bigger than the old mark. Gentle sway (sin(t × 1.3) × 1.2°). Tapping it scrolls to the top.
   - Rest: on the footer, centred, about 30 vh tall.
   - In flight: position, scale and tilt eased between section anchors (ease-in-out cubic over 0.6 viewport heights), lifted on an arc (sin(πp) × 8 vh), with a full 360° turn per journey so it always lands facing front. Run springs on top: position and scale (stiffness 170, damping 19), tilt (stiffness 120, damping 9), plus tilt driven by scroll velocity (velocity × 0.004, clamped to ±9°). This gives the wobble and the settle on landing.
3. **The crown comes down (into the 3D boutique).** No pour. The nav's crown mark is a second persistent object. Right before the house/shop section, it leaves the nav (the wordmark stays), travels down on a curve, and grows to about 35 vw at centre. Then it hands off to the crown on the boutique wall / the existing 3D boutique entry. Scrolling back sends it home. The bottle waits in Dock throughout.
4. **Strictly black and white.** Remove the light/dark theme toggle and the theme boot script. Each section gets a fixed ground: hero black, story black, less is luxury white, scent families black, crown + house/shop black, £30 offer white (replaces the porcelain #F2EFE9), letters white, footer black. Grounds are exactly #000000 and #FFFFFF; no greys, no gradients, no crossfades between grounds. Text stays the site's own inks: #F4F1EA on black, #121212 on white, with the existing muted values. The nav switches tone by the ground under it (`data-ground` on each section, IntersectionObserver).

## Nav change

- Move the crown mark (`mark-alpha.png`) from the left of the wordmark to the exact centre of the nav, and make it bigger: 52 px wide on desktop (was 30), 38 px on phone (was 24). It stays a link to the top.
- The left slot it leaves becomes the docked bottle's home: a 28 px (phone 20 px) spacer before the wordmark, so the wordmark doesn't shift when the bottle arrives.
- Phone: hide the wordmark text (keep it as the link's accessible name) so the centred crown never collides with it.

## Rules

- Follow the live site's design language exactly: Instrument Serif, Inter Tight, Geist Mono, the existing nav and type scale. Gold appears only in materials (gold, bottle, crown), never in UI text or buttons.
- Phone: `svh` units, the same timings, and the portrait crop of the gold (cover fit keeps the drip centred).
- Reduced motion: open already sealed with the line shown, no gold animation, no springs or spin, and states jump straight to place.
- Performance: draw the gold on one canvas, not 108 <img> tags. Preload the first 20 frames with the page and stream the rest in order. The frames are already WebP (about 900 KB for all 108). Keep the first view under 1.5 MB.
- No em dashes in copy or comments.

## Done means

- It runs locally with `npm run dev` in `web/` and passes the existing Playwright tests (`npx playwright test`). Add a test that the theme toggle is gone and that every section's ground is #000 or #fff.
- Playwright tests at 1440 x 900 and 390 x 844: at scroll 0 the hero shows the drop and no visible bottle; at the end of the hero the bottle is sealed and the headline is visible; exactly one bottle element exists on the page at all times; no theme toggle exists; other sections' DOM is unchanged apart from ground colour.
- `npm run build` and lint pass.
- Commit on `claude/bw-persistent-bottle`, push, and open a pull request into `main` with before/after screenshots at 1440 x 900 and 390 x 844. Do not merge it. If this brief and the prototype disagree, follow the prototype and say so in the PR.

## Decisions already made

- Keep the crown-comes-down beat.
- Delete the theme toggle entirely (component, boot script, stored preference).
- Keep the "Experience by Zebraish" credit.
- Do not ask for confirmation on any of the above; build it.
