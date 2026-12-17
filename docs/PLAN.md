# Malik's Aroma 3D boutique: plan

## Decisions (locked with Banks)

| Topic | Decision |
|---|---|
| Store | Copy `reference/store-interior.jpg` exactly. Only signage and products change: Malik's Aroma branding, perfumes instead of chocolates |
| Prestige stand | Copy `reference/prestige-stand.jpg` exactly, face-like knots and pale wood included. For the most expensive perfumes only |
| Brand | Malik's Aroma, real brand and real products, plus extra bottles to fill the room |
| Scope | Full build, no pitch cut. Everything interactive |
| Experience | Guided cinematic tour on scroll, with free exploring available at any time (see below). First person, no avatar |
| Machine | Banks's HP on Ubuntu (Blender 5.3.1, Intel HD 520 graphics). Heavy lighting bakes run in the cloud session |

## Pipeline

| Stage | What | Status |
|---|---|---|
| 0. Setup | HP tools installed, repo created and cloned | Done |
| 1. Reference breakdown | Both images measured into `blender/config/*.json` | Done |
| 2. Blockout | Python builds the full store and stand; walkable in the browser. Detail pass re-measured from a level camera | Approved |
| 3. Exact copying | Trunk detail via camera projection of the photo, store materials (travertine, burgundy marble, fluting, bronze, lacquer, glass), bottles modelled from Malik's real products, curved natural branches on the stand | **In progress** |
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

## How the measurements were taken

The store render was reversed out of its perspective: level camera 1.8 m high, ~80 degree lens, horizon 40 px above centre (lens shift).
That gives a room of 5.3 m x 7.2 m with a 4.0 m ceiling, and every arch, niche, counter and floor river position follows from it.
The stand photo is scaled from the stump (1100 px = 1.15 m).

Anything the images cannot show is marked `inferred` in the configs: the entrance side of the store, the front halves
of the side alcoves, the back of the stand. Those are educated choices, open to change.

## Open items for Banks

1. **Malik's products.** The site could not be reached from the cloud session. Either approve site access from the
   Claude app on a computer, or send screenshots of product pages: names, notes, prices, bottle photos.
2. **Logo.** The sign uses placeholder lettering until the real logo file is supplied.
