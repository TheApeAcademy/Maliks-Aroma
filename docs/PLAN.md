# Malik's Aroma 3D boutique: plan

## Decisions (locked with Banks)

| Topic | Decision |
|---|---|
| Store | Copy `reference/store-interior.jpg` exactly. Only signage and products change: Malik's Aroma branding, perfumes instead of chocolates |
| Prestige stand | Copy `reference/prestige-stand.jpg` exactly, face-like knots and pale wood included. For the most expensive perfumes only |
| Brand | Malik's Aroma name and sign. Products are an invented demo collection of wood and oud scents (`blender/config/catalogue.json`), on Banks's instruction; bottle shapes and colours come from the reference images |
| Scope | Full build, no pitch cut. Everything interactive |
| Experience | Guided cinematic tour on scroll, with free exploring available at any time (see below). First person, no avatar |
| Machine | Banks's HP on Ubuntu (Blender 5.3.1, Intel HD 520 graphics). Heavy lighting bakes run in the cloud session |

## Pipeline

| Stage | What | Status |
|---|---|---|
| 0. Setup | HP tools installed, repo created and cloned | Done |
| 1. Reference breakdown | Both images measured into `blender/config/*.json` | Done |
| 2. Blockout | Python builds the full store and stand; walkable in the browser. Detail pass re-measured from a level camera | Approved |
| 3. Exact copying | Distinct bottle for every product, textured materials, counter vitrine and vase rebuilt to the reference, floor river ends fixed, curved branches on the stand | Done (notes below) |
| 4. Lighting and bake | Coves, downlights, backlit arch and niches, LED strips, pendants; Cycles bakes lightmaps | Approved (notes below) |
| 5. Export and optimise | Compressed GLBs and KTX2 textures, quality tiers, fast loading | **In review** (notes below) |
| 6. Interaction | The experience below | |
| 7. QA and delivery | Browser tests, independent review, private link, 60 second video for the client | Tests in place |

## The experience (approved)

1. **Arrival.** Opens outside the shopfront at night, warm light through the glass, the sign lit. The first scroll opens the doors and draws the visitor in.
2. **Scroll is walking.** The camera follows the burgundy marble floor rivers through the shop and pauses at stops: left collection wall, feature counter (sign and wave), signature trio, and the prestige stand as the finale. One short line of text per stop.
3. **Picking a bottle.** Click any bottle: it lifts off the shelf and floats to centre while the shop falls into soft bokeh. Drag to turn it. The info builds in layers: name, top, heart and base notes, size and price, and a button to that product on maliksaroma.com.
4. **Prestige stand finale.** The camera circles it against a blurred background. Grab and twist the stand; it turns with weight and settles on each shelf. Same bottle reveal, slower and grander.
5. **Explore freely.** One button leaves the tour: drag to look, click the floor to glide there (Street View style), WASD on desktop; swipe, tap and optional tilt-to-look on phones. One button returns to the tour.
6. **Finish.** Baked lighting, real glass and liquid on bottles, eased motion everywhere, optional sound (off by default), a perfume-mist loader. Must run smoothly on an Intel HD 520 laptop and an average phone; phones get a lighter tier automatically.

## Stage 3 notes

Done in this pass, after Banks' review of the first catalogue bottles:

- **Bottles.** Every product now has its own design in `catalogue.json`: cross-section (round, oval, square, rectangle, hexagon, octagon, ribbed), silhouette (column, flat shoulder, apothecary, sphere, teardrop, decanter, tapers, waisted), glass (clear, frosted, smoke, amber, green, rose, cobalt, black), cap (cork, walnut or pine wood, faceted crystal, gold dome or disc, obelisk, cube, tall cylinder, marble pebble), metal collar and label (printed paper, gold plate, band). The liquid sits over a thick glass base. Prestige stand bottles keep the photo's silhouettes and sizes.
- **Labels.** Paper labels are printed from one atlas (`blender/textures/labels.png`, made by `blender/tools/make_labels.py`): name, "Eau de Parfum" and size in Cinzel, one shared material.
- **Materials.** Tileable textures generated with numpy (`blender/lib/textures.py`): travertine walls and counter, polished travertine floor, rosso marble rivers with white veins, pine grain on the stand, speckled stoneware vase, brushed bronze, burgundy lacquer. UVs are box-projected so stone beds run level and pine grain runs up the trunk.
- **Floor rivers.** Re-measured from the reference pixels. The left river now curves up under the counter's left end; the right river runs under the glass counter into the base of the right wall (the glass counter now runs back to y 2.85, as in the reference). Neither shows a flat end.
- **Counter.** Rebuilt to the reference: a raised podium for the vase that sweeps down in an S-curve, a frameless glass vitrine on the lower top, and inside it four glass riser stands, each a lit box with a glass tray on top.
- **Vase.** Ovoid stoneware urn with a rolled lip and a dense fan of dried rust-leaf branches.

Still to improve (next pass):

- The glass counter's front edge angles toward the right wall in the reference; ours is straight.
- The pine trunk could use a projection of the photo itself for the knots and colour shifts.
- Lighting warmth and contrast (the reference is moodier); that is Stage 4, the bake.
- File size: textures and the denser bottles make the store GLB larger; Stage 5 compresses textures to KTX2 and shares bottle meshes.

## Stage 4 notes

- **Light rig** (`blender/lib/lighting.py`, settings in `store.json` "lighting"): about 300 lights. Every glowing strip in the model (arch, alcove glows, shelf LEDs, counter and glass counter floor washes, vitrine LEDs) becomes a row of small lights 10 cm apart, so what glows is what lights the room. Downlights are 45 degree spots from every ceiling can; the tray and dome coves are rings of lights just inside their edges, so the light grazes out across the ceiling; pendants have a bulb inside each globe; the trio niches and the fluted arch have their own lights. Near-neutral 5000 K downlights, 3000 to 3200 K gold accents (strips, coves, niches, pendants), and a soft 5500 K key light from the open front left so the room has a lit side and a shadow side.
- **Bake:** the store and the stand are baked together (each shadows and lights the other) into two lightmap atlases on a second UV set: 2048 px for the store, 1024 px for the stand. Glass, glowing parts, metal, products and swarms of tiny pieces (leaves, lettering) are not baked; they take their light from the reflection probe.
- **Reflection probe:** a 360 degree HDR rendered inside the store (2048 at 128 samples) lights the bottles, glass and bronze in the browser with the shop's real surroundings. It ships as a 1536 wide half-float EXR (about 1.1 MB).
- **Edge bevels:** hard-edged fixtures get a 4 mm two-segment bevel before baking, so edges catch light like real joinery. Products, glowing strips, foliage and already-rounded smooth pieces are left alone.
- **Web:** no real-time lights any more. Lightmaps on the static surfaces; the probe adds reflections only (its diffuse part is cut in the shader, since the lightmap already holds it), so lacquer, polished stone and bronze shine at full strength; the floor and marble rivers get a live planar mirror with Fresnel; the pendant globes glow brighter at the centre than the rim. Khronos PBR Neutral tone mapping in both Blender and the browser, so the two match.
- **Builds:** `LIGHTMAPS=draft ./scripts/build.sh` bakes in about 5 minutes for iteration; the default (final) takes about 30.
- **Known:** the stand's lighting is baked in its home position, so when the visitor twists it (Stage 6) the soft shading turns with it. At this softness it reads naturally.

### Stage 4 corrections (after Banks's review)

Fixed: colour cast (AgX pushed warm tones to pink and flattened contrast; now neutral base light with gold accents), no direction to the light (added the front-left key), missing gloss (floor mirror, clearcoat lacquer on the wave and flutes, honed travertine, specular-only probe), flat white pendants (warm frosted glow), dense brown foliage (airy two-tone spray), weak counter under-glow, pink niches, and a ceiling that baked its hidden top side (normals now face the room).

Added at Banks's request: MALIK'S AROMA in bold polished silver lettering wrapped around the front of the stand's stump, facing the entrance, so the brand reads first even while the stand covers the wall sign (`stand.json` "brand"; placeholder lettering until the logo arrives).

## Stage 5 notes

- **One mesh per bottle design.** Blender now builds each of the 34 designs once and places linked copies, and bottles use about half the geometry (still crisp in close-up). Total download 9.1 MB to 5.2 MB (store 3.1, stand 1.3, lightmaps 0.4, probe 0.4).
- **Batched drawing.** In the browser all bottle geometry that shares a material is drawn in one call (three.js BatchedMesh, each copy culled on its own). Measured for the whole scene: 2,478 draw calls to 454 (287 on the phone tier), 2.2 million triangles to 1.4 million. The original meshes stay hidden on a pick layer, so hover and click still reach each product with its data.
- **KTX2 textures** (`web/scripts/models.mjs`): UASTC for the label atlas, ETC1S for stone, wood and metal. They stay compressed on the GPU: about 8 MB of texture memory instead of about 50. Lightmaps stay WebP (their soft gradients band in ETC1S). The reflection probe is 512 px (it is blurred anyway).
- **Quality tiers** (`web/src/lib/quality.ts`): high (dedicated GPUs), medium (Intel laptop graphics such as the HD 520: capped resolution, coarser floor mirror), low (phones: no live mirror, bottle glass without refraction). Picked from the GPU automatically; force one with `?tier=high|medium|low`. The resolution also drops by itself if the frame rate falls.
- **`?perf`** shows frame rate, draw calls and triangles on the device being tested. The real check is Banks's HP (HD 520) and a phone: the cloud machine has no GPU, so its frame rate means nothing.
- Stage 4 follow-ups done here: amber pendant glow, paler pine on the stand, the left arch's oval now a cream backlit window.

## How the measurements were taken

The store render was reversed out of its perspective: level camera 1.8 m high, ~80 degree lens, horizon 40 px above centre (lens shift).
That gives a room of 5.3 m x 7.2 m with a 4.0 m ceiling, and every arch, niche, counter and floor river position follows from it.
The stand photo is scaled from the stump (1100 px = 1.15 m).

Anything the images cannot show is marked `inferred` in the configs: the entrance side of the store, the front halves
of the side alcoves, the back of the stand. Those are educated choices, open to change.

## Open items for Banks

1. **Logo.** The sign uses placeholder lettering until the real logo file is supplied.

## The road from here (approved by Banks)

The pitch is now a scroll film, THE DROP, described in `docs/EXPERIENCE_BLUEPRINT.md`.
Visual experience only: invented bottles, no checkout. Each stage ends with Banks's review.

| Stage | Scope | Status |
|---|---|---|
| R. Realism | Camera effects and progressive refinement; glass, liquid and metal; bevels, contact shadows, light pools, reflection probe | **Done** (layered lightmaps and props moved to S3) |
| S1. Intro and scroll story | Loader, sound choice, the drop, the fall, the splash, the ring of light waking the room, stand growth, walls, moods, ending; editorial type, Lenis + GSAP | **First pass done** (all live 3D; the drop is not pre-rendered, see below) |
| S2. Portals and dial | Bottle lift, arch portal, scent world with name and notes, collection dial | **Done** (tap any bottle from the house to the walls to make it the hero) |
| S3. Sound and polish | Licensed sound design with mute, pacing pass, phone framing, real-device speed | **In progress** (first independent review fixed: dial labels, camera cuts, phone scroll range, copy, leaks, reduced motion; real-device speed and recorded sound still to do) |
| S4. Review and showcase | Independent inspector review, walkthrough video, brand config for reuse | Pending |

### What changed from the blueprint in the first pass (for Banks to judge)

- Scenes 1 to 5 (darkness, the drop, the fall, the splash, the room waking) run live in the
  browser instead of a pre-rendered image sequence. Live keeps them sharp at any screen size and
  costs no download; a Blender-rendered sequence can still replace them if the live drop is not
  cinematic enough.
- The room wakes with a ring of light running out from where the drop lands (every surface lights
  as the ring passes, ceiling coves last). The per-light "fuse" (coves, then pendants one by one)
  needs layered lightmaps and is still to do.
- Sound is synthesised in the browser (our own, nothing to license): ambient chord, the tok of the
  drop, chimes as the room wakes, glass tings, air between moods. Recorded sound can replace it in S3.
- The portal opens for one hero bottle (Oud Vault). Tapping any bottle to open its own world is next.
