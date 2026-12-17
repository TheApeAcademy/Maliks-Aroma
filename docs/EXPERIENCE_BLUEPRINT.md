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

### 1. Hero: darkness to light (first scroll)
- Opens on a macro close-up: one bottle on the prestige stand, in darkness, lit
  by a single beam. Gold catches the light, the glass throws a bright edge.
  The brand name sits over it in large serif type.
- As the visitor scrolls, the camera pulls back slowly. **The store's lights
  come on in sequence**: the beam, then the stand, then the cove lights around
  the ceiling, then the pendants, then the wall alcoves, until the whole room
  glows. With sound, each bank of light has a soft warm hum.
- This "lights on" moment is the jaw drop. It needs the lighting baked in
  separate layers so each group can fade up on its own (see section 4).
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

### 7. The collection
- After the store, a slow 3D carousel of every bottle, filterable by mood,
  each opening its portal.

### 8. Close
- A last wide shot of the store with the lights dimming down, the brand mark,
  links (visit, contact, social). For the Zebraish version: "Built by Zebraish.
  Want one for your brand?"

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
