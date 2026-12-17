# Malik's Aroma pitch: audit and full plan

Status: **superseded by `docs/EXPERIENCE_BLUEPRINT.md`** (Banks: keep the invented bottles, visual only). The audit in section 2 still stands.

## 1. Where we honestly are

| Done and live (malikaroma.vercel.app) | Not done yet |
|---|---|
| Store built in Blender to match the reference photo, lit and baked | Picking a bottle (lift off the shelf, reveal) |
| Prestige pine stand, silver MALIK'S AROMA lettering | Twisting the stand |
| Glossy floor mirror, glass, gold, pendants | Cinematic intro and scroll tour |
| Walk around: drag to look, click floor, WASD, six camera spots | Loader / first impression |
| Hover a bottle to see its name | Any animation at all |
| Runs on phones (quality tiers), 5.2 MB download | Real logo, real bottles, real products |
| Public, auto deploys from `main` | Product portals and the collection view |

The animation and interaction work was always Stage 6 in the plan, after
performance. It has not been started. What is live today is a beautiful room you
can walk through, not yet an experience.

## 2. Audit of maliksaroma.com today

**What he has, and it is decent:**
- Dark black and gold look, Cormorant Garamond serif, a proper luxury feel.
- 44 oils, all 12 ml at 30 GBP, free UK delivery, card checkout (Stripe through
  Netlify) and WhatsApp ordering on every product.
- "Shop by mood" (Signature Oud, Sweet & Warm, Dark & Bold, Fresh & Bright,
  Floral & Elegant, Soft & Clean), a scent finder, FAQ, policies.
- Loads in under 3 seconds on desktop.

**Where it is weak, and where the pitch lands:**
1. **Every product uses the same photo.** All 44 oils show the identical image
   (same bottle, same figs and oranges, same smoke). Nothing tells Ghost Oud
   from Princess. This is the strongest single point of the pitch.
2. **It looks like a template.** A visitor cannot tell it apart from a hundred
   other dark gold perfume sites. Nothing is ownable.
3. **One endless page** (about 15,900 px tall). Products open in a side drawer,
   so there are no product pages for Google to index or for him to share.
4. **No story, no place.** No sense of the London atelier, the craft, or the
   person behind it.
5. No reviews or social proof on the page.

**Scope decision (Banks):** we are not rebuilding his shop. No checkout, no
payments, no policy pages. The pitch is the visual experience: the
introduction, the 3D world, the animations and how products are revealed. Any
"buy" button simply links to his existing site, which keeps working as it is.

## 3. Your questions, answered

**Real bottles or invented ones for the pitch?** Real, now. His products all
share one bottle (octagonal glass, gold embossed dome cap, vertical gold label).
That is one model to build, then 44 variations of oil colour and label text. It
costs far less than the 34 invented designs did, and the moment he sees *his*
bottle on *his* shelves is the jaw drop. Invented bottles make him imagine;
real ones make him see his shop.

One check: the label in his photos reads "MALIK'S FRAGRANCE", not "Malik's
Aroma", and the photos look like generated renders. Before we model it, confirm
with Malik (or from a phone photo) that this is the real bottle.

**Logo:** found on his site (gold crown, MALIK'S AROMA, LONDON) and saved in
the repo. It is a flat picture, so I will trace the crown into clean vector
lines, then:
- wall sign: gold crown above the MALIK'S AROMA lettering,
- stand: the crown in polished metal above the silver MALIK'S lettering,
- loader, site header and favicon.

## 4. The experience we pitch

The visitor's journey, start to finish:

1. **Loader.** Black screen, the gold crown draws itself line by line (it is
   pure line work, perfect for this), MALIK'S AROMA LONDON fades in. Progress
   follows the real download.
2. **Arrival.** The camera glides in through the entrance, the pendants warm
   up, the floor mirror catches the light. One line of copy: "Luxury oud oils,
   crafted for presence."
3. **Guided tour on scroll.** Each scroll step moves the camera: the prestige
   stand, the counter, the left wall, the right wall. Short copy at each stop.
   A "walk freely" button switches to the current explore mode at any time.
4. **The stand.** Drag to turn the pine tree; bottles glint as they pass the
   light.
5. **Pick a bottle.** Click any bottle: it lifts off the shelf and floats to
   the camera, the room dims, the bottle turns slowly. Around it, its notes
   appear as small 3D pieces (orange, fig, oud wood, rose, a wisp of smoke).
   Panel: name, mood, profile, notes, 30 GBP, Add to bag, Order on WhatsApp.
6. **Shop by mood, in the room.** Choose "Dark & Bold" and the room's lights
   shift: only those bottles stay lit and glowing, the rest fall into shadow.
   His existing mood idea, made physical.
7. **Add to bag, as a gesture.** The bottle settles into a branded box on the
   counter with a soft glint. Visual only: the button links to the product on
   maliksaroma.com, so nothing about his real shop changes.
8. **Phones.** Swipe through the tour, tap to pick; no keyboard controls shown.

## 5. Portals: how products and sections are shown

Visual only. No cart, checkout, payments or policy pages.

- **Product portal.** From the picked bottle, "Discover" opens a full screen
  portal: the room dissolves through an arch shaped mask (the store's own arch)
  into the oil's world, its own colour, its notes floating around the bottle,
  the smoke wisp, name and story set in the brand serif. Close it and the arch
  folds back into the shelf.
- **Mood portals.** Each of his six moods gets its own atmosphere when chosen:
  light colour, fog, particles (smoke for Dark & Bold, petals for Floral,
  citrus light for Fresh).
- **Collection view.** A gallery of all 44 bottles turning in a slow carousel,
  filterable by mood, each one opening its portal.
- **44 unique product renders** from our real bottle model, each with its own
  colour and ingredients, used in the portals and the gallery. This also fixes
  his "every product has the same photo" problem.
- **Transitions everywhere**: camera moves eased, text that reveals line by
  line, no hard cuts.

## 6. Build stages (each one ends with your approval)

| Stage | What | You see |
|---|---|---|
| P1 Brand and real product | Vector crown; logo on sign, stand, loader. Real bottle model. All 44 oils pulled from his site and placed on shelves and stand. Re-bake. | Live link with his bottle and logo |
| P2 Intro and interactions | Crown loader, arrival, scroll tour, stand twist, pick and reveal with notes, mood lighting, add to bag gesture, phone controls, tidy phone buttons. | Live link plus a screen recording |
| P3 Portals | Product portal, mood atmospheres, collection carousel, 44 renders, transitions, a light fallback for weak phones. | Live link plus a screen recording |
| P4 Polish | Optional ambient sound (off by default), timing and easing pass, real-device speed on your HP and phone. | Speed numbers from your devices |
| P5 QA and pitch pack | Fresh inspector review, Playwright on desktop and phone, a 60 to 90 second walkthrough video, a one page pitch. | Everything ready to send Malik |

## 7. What I need from you

1. Is the gold dome cap octagonal bottle in his photos his real bottle? A phone
   photo of a real one would be ideal.
2. Oil colours: his photos show the same gold liquid for everything. Shall I
   give each oil its own tint (marked as a proposal), or keep them all gold?
3. Sound in the experience: yes or no?
4. Anything about Malik himself (story, atelier, years in business) you want in
   the copy. I will not invent any of it.
