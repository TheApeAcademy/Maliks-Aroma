# The experience blueprint

Status: **draft for Banks's approval.** This describes the whole site, start to
finish, before any of it is built.

Decisions already made by Banks:
- Keep our invented bottles (more variety, more creative). Ignore Malik's.
- Visual experience only: no checkout, payments or policy pages.
- Sound: yes, with a mute.
- This is also a Zebraish showcase to pitch other perfume houses, so the brand
  (name, logo, colours, catalogue, copy) must be swappable from one config.

## 1. The big answer: scroll, first person, or both?

**Both, in that order.** The story is told on scroll, and the free walk is the
reward at the end.

Why: most visitors never take the controls. If the site opens straight into
first person, half of them wander into a corner, see the store from a bad angle
and leave. A directed scroll means every visitor, on every device, sees the
store from its best angles with perfect timing, the way a film does. Then, once
they are hooked, we hand them the keys: "Step inside", and they walk freely.
Phones benefit most, because scrolling is what thumbs already do.

## 2. Start to finish

### 0. Arrival (0 to 4 seconds)
- Black screen. The brand mark draws itself in gold line by line. Underneath,
  a thin gold line fills as the store downloads (real progress, not fake).
- When it is ready, two choices appear: **Enter with sound** / **Enter in
  silence**. This is how the best sites handle sound: browsers block audio
  until a tap, and asking makes the choice feel deliberate and premium.

### 1. Hero: the drop (first scroll)
- Total darkness. The brand name sits across the bottom of the screen in huge
  serif capitals (the giant wordmark idea from the SOLCO reference).
- First scroll: a single drop of amber oil falls through a beam of light and
  lands on the polished floor. Slow motion, sharp, glowing.
- The ripple spreads outward across the floor, and **as the ripple passes, the
  store lights up behind it**: the stand, then the cove lights, the pendants,
  the alcoves, until the whole room glows. The ripple settles into the brown
  "river" pattern that is already inlaid in the store's floor, so the opening
  shot literally becomes the store.
- This is our answer to the Mercedes "liquid becomes the car" reference: one
  continuous transformation, scrubbed by scroll, but made for perfume and
  impossible to mistake for anyone else's site.
- It needs the lighting baked in separate layers so each group can fade up on
  its own (see section 4).
- **Technique for maximum realism:** this opening is rendered offline in
  Blender (full ray tracing, the quality of a photograph) as an image sequence
  that scroll plays frame by frame, the way Apple's product pages do it. Every
  phone shows a photographic image, not a game engine approximation. At the
  end of the sequence the camera lands exactly where the live 3D scene
  begins, and the switch is invisible.

### 2. The house (scroll chapter)
- The camera glides along the left wall, past the oval shelving, then across
  to the right wall alcoves. Bottles drift past in the foreground, slightly out
  of focus, the far wall sharp.
- Short lines of copy reveal word by word at each stop: the collections, the
  craft, the materials.

### 3. The prestige stand (scroll chapter)
- The camera circles the stand while the scroll turns it. Bottles on each tier
  come into focus one at a time with their names.
- Brand lettering on the stand catches the light as it turns.

### 4. Find your scent (scroll chapter)
- The camera settles at the counter. Six moods appear (for the demo
  collection: for example Woods, Amber, Smoke, Floral, Fresh, Musk).
- Choosing one shifts the whole room: the light colour changes, only that
  mood's bottles stay lit and glowing, the rest fall into shadow, and a matching
  atmosphere drifts in (smoke for Smoke, petals for Floral, a citrus glow for
  Fresh).

### 5. The portal (product screen)
- Tapping any bottle: it lifts off its shelf, turns toward the camera and
  floats forward. The room dims behind it.
- **Discover** opens the portal: an arch, the same shape as the store's arches,
  opens over the screen and the room dissolves through it into that scent's own
  world. The bottle sits at the centre and can be dragged to turn. Its notes
  orbit around it as real 3D objects (wood, resin, flowers, citrus). A wisp of
  smoke rises. Name, story and notes are set in the brand serif.
- Scrolling inside the portal reveals the details. Closing it folds the arch
  back down and the bottle returns to its shelf.
- Sound: glass clink on lift, a soft whoosh into the portal, a distinct
  ambient bed inside each scent world.

### 6. Step inside (first person)
- End of the scroll: **Step inside the boutique.** The interface fades away,
  and the visitor walks freely: drag to look, tap the floor to walk, keys on
  desktop. Every bottle still opens its portal.
- A small "Back to the story" button returns to the scroll.

### 7. The collection: the dial
- After the store, the collection appears on a large engraved dial (in pine
  and brass, echoing the stand), like the watch-face carousel in the perfume
  reference. Scrolling turns the dial: the bottle at the top swings forward,
  large and sharp, the others tilt away around the rim. Theirs uses flat
  photos; ours are real 3D bottles catching real light.
- Mood filters re-arrange the dial. Every bottle opens its portal.

### 8. Close
- A last wide shot of the store with the lights dimming down, the brand mark,
  links (visit, contact, social). For the Zebraish version: "Built by Zebraish.
  Want one for your brand?"

## 2b. Reference study (Banks's five videos) and what we take

**1. Perfume site (@amr.oraby80).** Black, monochrome, very restrained.
- Bottles orbiting a watch dial on scroll: taken, as our collection dial.
- Product page: a huge serif title with the bottle rising *through* the
  letters, some letters behind it and some in front: taken for the portal
  (the 3D bottle sits between two layers of type).
- Small editorial labels at the edges ("Extrait de Parfum", "Haute
  Parfumerie"): taken.
- Notes set as a clean typographic list, lifestyle images in a parallax strip:
  taken, with our own renders.

**2. Mercedes G (@net.pilot).** Black liquid becomes a hand, the emblem,
ferrofluid spikes, an engine, then the full car, all scrubbed by scroll, with
one headline and one button. Lesson: one continuous transformation beats ten
separate effects, and the interface stays almost empty. Taken as the drop hero.
This kind of shot is pre-rendered (a video or image sequence), which confirms
our plan to render the hero offline.

**3. "$15K elements" (@marcelodesignx).** The checklist: 3D animation,
parallax, scroll effects, a visual experience, storytelling. Our blueprint
covers all five. Their glitch and colour split transitions are too techy for
luxury perfume; we use soft blur and light instead.

**4. SOLCO (@gomore.studio), "step inside a website".** The closest to us.
- Giant wordmark over the hero: taken.
- Type pairing of bold capitals with an italic: "FROM NOTHING, *a form.*",
  "THE CITY, *in silence.*": taken in our own voice, serif capitals with
  serif italic: "THE HOUSE, *of oud.*", "EVERY DROP, *a memory.*"
- Paragraphs that sharpen from a blur as they scroll in: taken.
- Numbered chapters with small labels (01 The house, 02 The stand): taken.
- A slow marquee of outlined words: taken for the notes ("OUD · SAFFRON ·
  AMBER · LEATHER ·").
- An index list where hovering a name shows its picture: taken for the
  collection list on desktop.
- A custom round cursor: taken, a thin gold ring that grows over a bottle and
  says "Discover".
- Giant wordmark again in the footer: taken.

**5. GetLayers (@textura.us).** A paid library of prompts, 3D scenes and
gradients that plugs into an AI assistant. Useful for quick generic sites. Our
store, bottles and portals are custom, so it cannot give us the main moments.
I cannot open the site from this session to check it properly; worth a look
later for small background effects only, and only if the licence allows client
work.

**What all five share, and what we must match:** one big idea per screen,
almost no interface, huge confident type, slow easing, and dark restraint.
Our current interface (rows of pill buttons) looks like an app, not a luxury
house. It gets replaced by an editorial header and the scroll chapters.

**Tools:** GSAP ScrollTrigger and SplitText drive the chapters and text
effects, Lenis gives the smooth scroll, React Three Fiber renders the store.

## 3. Phones

The same story, built for thumbs: native scroll drives every chapter, the hero
sequence is pre-rendered so it looks identical to desktop, portals open full
screen, the walk mode uses tap to walk and drag to look. Heavy effects scale
down automatically (the quality tiers we already have).

## 4. Why it does not look real yet, and the fix

I took close-ups of the live build at its highest quality. These are the
specific problems, most important first.

1. **Glass has no sparkle.** Real glass is defined by thin, very bright edge
   highlights and sharp reflections of the lights. Ours reflects a soft, blurry
   picture of the room, so bottles look cloudy and matte. The liquid is painted
   on, not inside the glass.
   *Fix:* a high resolution light environment containing the actual bright
   light strips and downlights, so every bottle carries crisp highlight
   streaks; true refraction with thickness on hero bottles; the liquid as a
   separate coloured volume inside the glass; a touch of rainbow dispersion on
   the hero bottles; labels at four times the resolution; bevelled caps.
2. **Edges are too perfect.** Shelves, niches, the counter and the lettering
   have razor sharp computer edges. Real objects have tiny rounded edges that
   catch a line of light. This is the single most common reason 3D looks fake.
   *Fix:* small bevels on every hard edge, rebaked.
3. **Nothing touches anything.** Bottles have no contact shadow, so they float
   above the shelves.
   *Fix:* bake the bottles' shadows into the shelves.
4. **The light is too even.** Real boutiques have pools of light: downlights
   throw bright scallops down the walls and leave darker areas between. Ours is
   evenly washed, which reads as a render.
   *Fix:* lights with proper falloff and wall scallops, deeper shadows, more
   contrast; lighting baked in layers (also needed for the lights on intro).
5. **Metal reflects mush.** The silver lettering and gold trims look like grey
   and brown paint because they reflect a blurry, low resolution room.
   *Fix:* local reflection probes per area of the store, at higher resolution,
   so metal and lacquer reflect what is actually next to them.
6. **No camera.** Photographs have glow around bright lights, depth of field,
   a little grain, a colour grade. We have none.
   *Fix:* bloom on lights and highlights, depth of field in the hero, the stand
   chapter and the portals, a subtle grain and vignette, a warm luxury grade.
7. **Jagged edges and compression.** Thin lines shimmer, and texture
   compression has softened the labels and stone.
   *Fix:* better antialiasing, and **progressive refinement**: whenever the
   camera stops, the image keeps improving over the next second (it averages
   many slightly shifted frames), so every still moment looks like a
   photograph. Sharper compression for labels and the wall stone.
8. **Props.** The dried flowers are flat cards and the vase is plain.
   *Fix:* real leaf geometry and a textured ceramic vase.

## 5. Sound

- An ambient room bed (warm, quiet, expensive), light chimes on the lights on
  sequence, glass and cap sounds on pick, a whoosh into portals, a different
  ambient in each scent world.
- Mute button always visible; the choice is remembered.
- Sound files must be properly licensed (royalty free libraries or made for
  us). Nothing taken from other sites or songs.

## 6. Stages (each ends with your approval)

| Stage | What | You see |
|---|---|---|
| R. Realism | Everything in section 4: glass, bevels, contact shadows, light pools, reflection probes, camera effects, progressive refinement, props. | Before and after stills, live link |
| S1. Intro and scroll story | Loader, sound choice, pre-rendered darkness to light hero, the house, the stand, find your scent, step inside. | Live link plus screen recording |
| S2. Portals and collection | Bottle lift, arch portal, scent worlds with notes, collection carousel. | Live link plus screen recording |
| S3. Sound and polish | Sound design, timing and easing pass, phone tuning, speed checks on your HP and phone. | Your device numbers |
| S4. Review and showcase | Independent review, walkthrough video, brand config for reuse, Zebraish showcase version. | Ready to show Malik and others |

Realism goes first: every later stage shows off the scene, so the scene must
be right before we film it.
