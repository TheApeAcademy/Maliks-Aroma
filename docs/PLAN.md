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
| 3. Exact copying | Distinct bottle for every product, textured materials, counter vitrine and vase rebuilt to the reference, floor river ends fixed, curved branches on the stand | **In progress** (notes below) |
| 4. Lighting and bake | Coves, downlights, backlit arch and niches, LED strips, pendants; Cycles bakes lightmaps | |
| 5. Export and optimise | Compressed GLBs and KTX2 textures, progressive loading | Pipeline already in place |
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

## How the measurements were taken

The store render was reversed out of its perspective: level camera 1.8 m high, ~80 degree lens, horizon 40 px above centre (lens shift).
That gives a room of 5.3 m x 7.2 m with a 4.0 m ceiling, and every arch, niche, counter and floor river position follows from it.
The stand photo is scaled from the stump (1100 px = 1.15 m).

Anything the images cannot show is marked `inferred` in the configs: the entrance side of the store, the front halves
of the side alcoves, the back of the stand. Those are educated choices, open to change.

## Open items for Banks

1. **Logo.** The sign uses placeholder lettering until the real logo file is supplied.
