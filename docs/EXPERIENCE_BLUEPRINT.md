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

**Scroll only** (Banks, agreed). The story is told on scroll; the free walk is
at most a small desktop extra after the ending.

Why: most visitors never take the controls. If the site opens straight into
first person, half of them wander into a corner, see the store from a bad angle
and leave. A directed scroll means every visitor, on every device, sees the
store from its best angles with perfect timing, the way a film does. Then, once
they are hooked, we hand them the keys: "Step inside", and they walk freely.
Phones benefit most, because scrolling is what thumbs already do.

## 2. The storyline: THE DROP (locked)

Scroll only. No WASD walk in the story. The free walk survives only as a small
"Explore the boutique" link after the ending, desktop only.

### Pacing rules
- The whole film takes about **2 minutes at a relaxed scroll** (roughly 20 to
  24 screen heights). Long enough to feel like an experience, short enough
  that nobody checks their phone.
- **Nothing reacts instantly.** Scroll is smoothed (Lenis) and every camera
  move is eased, so a hard flick of the wheel still plays as a glide.
- **Breathing holds.** After each big reveal the scroll pins for about one
  screen: the image stays still, only light and particles move. That is where
  the visitor takes it in.
- **Something always moves**, even when the visitor stops scrolling: dust in
  the beam, flickering cove light, slow camera drift, smoke. A still frame
  never looks frozen.
- **One idea per screen.** At most one line of type at a time.
- Each chapter is labelled (01 The house, 02 The stand...) and a thin progress
  line shows where you are, so the length never feels endless.

### Scenes (approximate share of the scroll)

| # | Scene | Scroll | What happens |
|---|---|---|---|
| 0 | Threshold | loader | Gold brand mark traces itself while the store loads. *Enter with sound* / *Enter in silence*. |
| 1 | Darkness | 1 screen | Black. MALIK'S AROMA huge across the bottom, bleeding off the edges. A beam switches on far above; dust drifts in it. |
| 2 | The drop forms | 1.5 | Camera rises up the beam to a crystal stopper. A drop of amber oil swells on its tip; inside it, upside down, the boutique is reflected. Music drops out. |
| 3 | The fall | 1.5 | It lets go. Camera falls with it in slow motion; the giant wordmark bends through the drop like a lens. One heartbeat. |
| 4 | Impact | 1 | It hits the black polished floor: a deep *tok*, a gold crown splash, a ring of light racing outward. |
| 5 | The room wakes | 3 + hold | Wherever the ring passes the world appears: floor, river inlay drawing itself, the stand lit from below, the coves igniting around the ceiling like a fuse, pendants one two three, alcove shelves row by row. Each light adds a note to one warm chord. The wordmark sinks into the floor as its reflection. |
| 6 | The house | hold | The full boutique, still and glowing. **THE HOUSE,** *of oud.* |
| 7 | The stand grows (02) | 3 + hold | Branches unfold like a time-lapse tree, shelves open like leaves, bottles rise through them one by one with a glass *ting*. Camera spirals up the turning trunk, each tier's star bottle snapping into focus with its name. Top-down view through the branches. **GROWN,** *not made.* |
| 8 | The walls (03) | 3 | Long glide past the oval shelving, near bottles soft, far ones sharp; outlined marquee OUD · SAFFRON · AMBER · LEATHER · ROSE. Whip pan to the right alcoves; the three signature niches glow up in turn. **EVERY DROP,** *a memory.* |
| 9 | Find your scent (04) | 3 | At the counter. Scroll previews three moods: After Dark (deep red amber, smoke across the floor), Floral (pink light, petals falling), Fresh (cool morning light). Then *Choose yours.* |
| 10 | The portal | 2.5 | A bottle lifts and floats to camera; an arch opens and the store dissolves into the scent's world. The name huge behind it, the bottle passing through the letters. Top, heart and base notes assemble around it as objects. Smoke from the cap. |
| 11 | The dial (05) | 2 | Camera rises out of the store onto a pine and brass dial holding the collection; scrolling turns it, the top bottle swinging forward. |
| 12 | The ending | 1.5 | Back to the entrance. Lights go out in reverse, the ripple running back to the centre, the beam shrinking to one point of light, which becomes the full stop of the giant wordmark. Footer. |

Throughout: any bottle can be tapped to open its portal; the story resumes
where it was.

**Pre-rendered or live:** scenes 1 to 5 (the drop, the splash, the waking
room) are rendered in Blender at photographic quality and played as a scroll
scrubbed image sequence, desktop and portrait versions. The last frame matches
the live scene exactly, so scenes 6 onwards are live 3D (interactive bottles,
moods, portals) with no visible switch.

The earlier draft of the journey is replaced by the table above.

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
